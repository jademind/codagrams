/**
 * Extension runtime wires editor events to the scan-render-decorate pipeline.
 * ```mermaid
 * flowchart LR
 *   E["Open/save/tab event"] --> S["DocumentScanner"]
 *   S --> P["RenderPipeline"]
 *   P --> D["DecorationManager"]
 *   D --> V["Inline diagram/error decoration"]
 * ```
 */

import * as vscode from 'vscode';
import { CacheService, ICacheService } from './services/CacheService';
import { HashService, IHashService } from './services/HashService';
import { DocumentScanner, IDocumentScanner } from './scanner/DocumentScanner';
import { MermaidRenderer, IMermaidRenderer } from './rendering/MermaidRenderer';
import { DecorationManager, DiagramDecoration, IDecorationManager } from './ui/DecorationManager';
import { DebounceController, IDebounceController } from './scheduling/DebounceController';
import { DocumentPipelineState, RenderPipeline } from './pipeline/RenderPipeline';
import { OutputChannelLogger } from './logging/OutputChannelLogger';
import { normalizeRenderFormat, RenderFormat } from './rendering/RenderFormat';

const DEBOUNCE_MS = 500;
const DEFAULT_IMAGE_WIDTH_PX = 700;
const CONFIG_SECTION = 'codagrams';
const DEBUG_LOGS_SETTING = 'debugLogs';
const RENDER_FORMAT_SETTING = 'renderFormat';
const IMAGE_WIDTH_SETTING = 'imageWidth';
const SHOW_DIAGRAMS_SETTING = 'showDiagrams';
const LEGACY_PNG_RENDERING_SETTING = 'pngRendering';
const OPEN_DIAGRAM_IN_SPLIT_COMMAND = 'codagrams.openDiagramInSplit';
const SUPPORTED_URI_SCHEMES = new Set(['file', 'untitled']);

class ExtensionRuntime implements vscode.Disposable {
  private readonly scanner: IDocumentScanner;

  private readonly hashService: IHashService;

  private readonly cacheService: ICacheService;

  private readonly renderer: IMermaidRenderer;

  private readonly decorationManager: IDecorationManager;

  private readonly debounceController: IDebounceController;

  private readonly pipeline: RenderPipeline;

  private readonly logger: OutputChannelLogger;

  private readonly pipelineStateByDocumentUri = new Map<string, DocumentPipelineState>();

  private readonly subscriptions: vscode.Disposable[] = [];

  private activeEditor?: vscode.TextEditor;

  private readonly renderFormat: RenderFormat;

  private readonly imageWidthPx: number;

  private diagramsVisible: boolean;

  private readonly visibilityStatusItem: vscode.StatusBarItem;

  /**
   * Creates and wires the extension runtime.
   *
   * @param context VS Code extension context.
   * @throws {Error} Propagates initialization failures (for example filesystem or renderer setup errors).
   */
  public constructor(private readonly context: vscode.ExtensionContext) {
    this.logger = new OutputChannelLogger(this.readDebugLogsSetting());
    this.logger.info('Codagrams activation started.');
    this.renderFormat = this.readRenderFormatSetting();
    this.imageWidthPx = this.readImageWidthSetting();
    this.diagramsVisible = this.readShowDiagramsSetting();
    this.logger.info(`Render format configured: ${this.renderFormat}`);
    this.logger.info(`Image width configured: ${String(this.imageWidthPx)}px`);
    this.logger.info(`Diagram visibility configured: ${this.diagramsVisible ? 'shown' : 'hidden'}`);

    const extensionStoragePath =
      context.globalStorageUri?.fsPath ?? vscode.Uri.joinPath(context.extensionUri, '.codagrams-storage').fsPath;

    this.logger.debug(`Extension path: ${context.extensionPath}`);
    this.logger.debug(`Storage path: ${extensionStoragePath}`);

    this.scanner = new DocumentScanner(this.logger);
    this.hashService = new HashService(`v1:${this.renderFormat}:${String(this.imageWidthPx)}`, this.logger);
    this.cacheService = new CacheService(extensionStoragePath, this.renderFormat, this.logger);
    this.renderer = new MermaidRenderer(context.extensionPath, this.logger);
    this.decorationManager = new DecorationManager(this.logger);
    this.debounceController = new DebounceController(
      DEBOUNCE_MS,
      (error) => {
        this.logger.error('Debounced pipeline error.', error);
      },
      this.logger
    );
    this.pipeline = new RenderPipeline(
      this.scanner,
      this.hashService,
      this.cacheService,
      this.renderer,
      this.imageWidthPx,
      this.logger,
      this.renderFormat
    );
    this.visibilityStatusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.visibilityStatusItem.command = 'codagrams.toggleDiagrams';
    this.updateVisibilityStatusItem();
    this.visibilityStatusItem.show();

    this.registerCommand();
    this.registerEventHandlers();

    this.activeEditor = vscode.window.activeTextEditor;
    this.logger.debug(
      `Initial active editor: ${this.activeEditor?.document.uri.toString() ?? 'none'}`
    );

    if (this.diagramsVisible && this.activeEditor !== undefined && this.shouldProcessDocument(this.activeEditor.document)) {
      this.scheduleDocumentProcessing(this.activeEditor.document);
    }

    this.logger.info('Codagrams activation completed.');
  }

  /**
   * Shuts down runtime resources and event handlers.
   *
   * @returns {Promise<void>}
   * @throws {Error} Propagates cleanup failures from renderer/file-system operations.
   */
  public async shutdown(): Promise<void> {
    this.logger.info('Codagrams shutdown started.');
    this.debounceController.dispose();
    this.pipelineStateByDocumentUri.clear();
    this.decorationManager.dispose();
    this.visibilityStatusItem.dispose();

    for (const disposable of this.subscriptions) {
      disposable.dispose();
    }

    await this.renderer.cleanupTemporaryFiles();
    this.logger.info('Codagrams shutdown completed.');
    this.logger.dispose();
  }

  /**
   * Disposable bridge for VS Code lifecycle.
   *
   * @returns {void}
   */
  public dispose(): void {
    void this.shutdown();
  }

  /**
   * Registers extension commands.
   *
   * @returns {void}
   */
  private registerCommand(): void {
    const showLogsDisposable = vscode.commands.registerCommand('codagrams.showLogs', () => {
      this.logger.info('Command executed: codagrams.showLogs');
      this.logger.show(false);
    });
    const toggleDiagramsDisposable = vscode.commands.registerCommand('codagrams.toggleDiagrams', async () => {
      const nextVisibility = !this.diagramsVisible;
      await this.updateShowDiagramsSetting(nextVisibility);
      vscode.window.setStatusBarMessage(
        `Codagrams diagrams ${nextVisibility ? 'shown' : 'hidden'}.`,
        3000
      );
    });
    const showDiagramsDisposable = vscode.commands.registerCommand('codagrams.showDiagrams', async () => {
      await this.updateShowDiagramsSetting(true);
      vscode.window.setStatusBarMessage('Codagrams diagrams shown.', 3000);
    });
    const hideDiagramsDisposable = vscode.commands.registerCommand('codagrams.hideDiagrams', async () => {
      await this.updateShowDiagramsSetting(false);
      vscode.window.setStatusBarMessage('Codagrams diagrams hidden.', 3000);
    });
    const openDiagramInSplitDisposable = vscode.commands.registerCommand(
      OPEN_DIAGRAM_IN_SPLIT_COMMAND,
      async (imagePath: string | undefined) => {
        if (typeof imagePath !== 'string' || imagePath.trim() === '') {
          this.logger.warn('Command codagrams.openDiagramInSplit called without image path.');
          return;
        }

        const imageUri = vscode.Uri.file(imagePath);
        this.logger.info(`Command executed: codagrams.openDiagramInSplit -> ${imageUri.fsPath}`);
        await vscode.commands.executeCommand('vscode.open', imageUri, {
          viewColumn: vscode.ViewColumn.Beside,
          preview: false,
          preserveFocus: false
        });
      }
    );

    this.context.subscriptions.push(
      showLogsDisposable,
      toggleDiagramsDisposable,
      showDiagramsDisposable,
      hideDiagramsDisposable,
      openDiagramInSplitDisposable
    );
    this.subscriptions.push(
      showLogsDisposable,
      toggleDiagramsDisposable,
      showDiagramsDisposable,
      hideDiagramsDisposable,
      openDiagramInSplitDisposable
    );
  }

  /**
   * Registers workspace/editor event handlers.
   *
   * @returns {void}
   */
  private registerEventHandlers(): void {
    const activeEditorDisposable = vscode.window.onDidChangeActiveTextEditor((editor) => {
      this.handleActiveEditorChange(editor);
    });

    const documentOpenDisposable = vscode.workspace.onDidOpenTextDocument((document) => {
      this.handleDocumentOpen(document);
    });

    const documentSaveDisposable = vscode.workspace.onDidSaveTextDocument((document) => {
      this.handleDocumentSave(document);
    });

    const documentCloseDisposable = vscode.workspace.onDidCloseTextDocument((document) => {
      this.handleDocumentClose(document);
    });

    const configurationChangeDisposable = vscode.workspace.onDidChangeConfiguration((event) => {
      this.handleConfigurationChange(event);
    });

    this.context.subscriptions.push(
      activeEditorDisposable,
      documentOpenDisposable,
      documentSaveDisposable,
      documentCloseDisposable,
      configurationChangeDisposable
    );

    this.subscriptions.push(
      activeEditorDisposable,
      documentOpenDisposable,
      documentSaveDisposable,
      documentCloseDisposable,
      configurationChangeDisposable
    );
  }

  /**
   * Reacts to configuration changes that affect runtime behavior.
   *
   * @param event VS Code configuration-change event payload.
   * @returns {void}
   */
  private handleConfigurationChange(event: vscode.ConfigurationChangeEvent): void {
    if (event.affectsConfiguration(`${CONFIG_SECTION}.${DEBUG_LOGS_SETTING}`)) {
      const enabled = this.readDebugLogsSetting();
      this.logger.setDebugEnabled(enabled);
      this.logger.info(`Debug logging ${enabled ? 'enabled' : 'disabled'} via configuration.`);
    }

    if (event.affectsConfiguration(`${CONFIG_SECTION}.${RENDER_FORMAT_SETTING}`)) {
      this.logger.warn('Render format setting changed. Reload window to apply the new format.');
    }

    if (event.affectsConfiguration(`${CONFIG_SECTION}.${IMAGE_WIDTH_SETTING}`)) {
      this.logger.warn('Image width setting changed. Reload window to apply the new width.');
    }

    if (event.affectsConfiguration(`${CONFIG_SECTION}.${SHOW_DIAGRAMS_SETTING}`)) {
      const enabled = this.readShowDiagramsSetting();
      this.logger.info(`Diagram visibility changed via configuration: ${enabled ? 'shown' : 'hidden'}`);
      this.applyDiagramVisibility(enabled);
    }
  }

  /**
   * Handles active editor changes and triggers refresh when needed.
   *
   * @param editor New active editor instance.
   * @returns {void}
   */
  private handleActiveEditorChange(editor: vscode.TextEditor | undefined): void {
    const previousEditor = this.activeEditor;
    this.activeEditor = editor;

    this.logger.debug(
      `Event onDidChangeActiveTextEditor: ${editor?.document.uri.toString() ?? 'none'}`
    );

    if (previousEditor !== undefined && previousEditor !== editor) {
      this.logger.debug(`Clearing decorations for previous editor ${previousEditor.document.uri.toString()}`);
      this.decorationManager.clearEditor(previousEditor);
      this.debounceController.cancel(previousEditor.document.uri.toString());
      void this.renderer.cleanupTemporaryFiles();
    }

    if (editor === undefined) {
      return;
    }

    if (!this.shouldProcessDocument(editor.document)) {
      this.logger.debug(`Skip active editor document with scheme=${editor.document.uri.scheme}`);
      return;
    }

    if (!this.diagramsVisible) {
      this.logger.debug(`Skip active editor scan because diagrams are hidden for ${editor.document.uri.toString()}`);
      return;
    }

    this.logger.debug(`Tab change trigger: scanning ${editor.document.uri.toString()}`);
    this.scheduleDocumentProcessing(editor.document);
  }

  /**
   * Handles document-open events.
   *
   * @param document Opened document.
   * @returns {void}
   */
  private handleDocumentOpen(document: vscode.TextDocument): void {
    if (!this.shouldProcessDocument(document)) {
      return;
    }

    if (!this.diagramsVisible) {
      this.logger.debug(`Skip onDidOpen scan because diagrams are hidden for ${document.uri.toString()}`);
      return;
    }

    this.logger.debug(`Event onDidOpenTextDocument: ${document.uri.toString()}`);
    this.scheduleDocumentProcessing(document);
  }

  /**
   * Handles document-save events.
   *
   * @param document Saved document.
   * @returns {void}
   */
  private handleDocumentSave(document: vscode.TextDocument): void {
    if (!this.shouldProcessDocument(document)) {
      return;
    }

    if (!this.diagramsVisible) {
      this.logger.debug(`Skip onDidSave scan because diagrams are hidden for ${document.uri.toString()}`);
      return;
    }

    this.logger.debug(`Event onDidSaveTextDocument: ${document.uri.toString()}`);
    this.scheduleDocumentProcessing(document);
  }

  /**
   * Handles document-close cleanup.
   *
   * @param document Closed document.
   * @returns {void}
   */
  private handleDocumentClose(document: vscode.TextDocument): void {
    if (!this.shouldProcessDocument(document)) {
      return;
    }

    const documentUri = document.uri.toString();
    this.logger.debug(`Event onDidCloseTextDocument: ${documentUri}`);

    this.debounceController.cancel(documentUri);
    this.pipelineStateByDocumentUri.delete(documentUri);

    for (const editor of this.getVisibleEditorsForDocument(document)) {
      this.decorationManager.clearEditor(editor);
    }
  }

  /**
   * Schedules full pipeline processing for a document.
   *
   * @param document Target document.
   * @returns {void}
   */
  private scheduleDocumentProcessing(document: vscode.TextDocument): void {
    if (!this.shouldProcessDocument(document)) {
      return;
    }

    const documentUri = document.uri.toString();
    if (!this.diagramsVisible) {
      this.logger.debug(`Skip schedule because diagrams are hidden for ${documentUri}`);
      return;
    }

    this.logger.debug(`Scheduling pipeline for ${documentUri}`);

    this.debounceController.schedule(documentUri, async (signal) => {
      this.logger.debug(`Pipeline execution started for ${documentUri}`);
      const previousState = this.pipelineStateByDocumentUri.get(documentUri);
      const result = await this.pipeline.processDocument(document, previousState, signal);
      this.pipelineStateByDocumentUri.set(documentUri, result.state);

      const decorations: DiagramDecoration[] = result.decorations.map((decoration) => {
        if (decoration.type === 'error') {
          return {
            type: 'error',
            line: decoration.line,
            message: decoration.message ?? 'Unknown Mermaid rendering error.',
            documentationUrl: decoration.documentationUrl ?? 'https://mermaid.js.org/intro/syntax-reference.html'
          };
        }

        return {
          type: 'diagram',
          line: decoration.line,
          imageUri: vscode.Uri.file(decoration.imagePath ?? ''),
          widthPx: decoration.widthPx ?? this.imageWidthPx,
          heightPx: decoration.heightPx ?? 400,
          openDiagramCommandUri: this.createOpenDiagramCommandUri(decoration.imagePath ?? '')
        };
      });
      for (const decoration of decorations) {
        if (decoration.type === 'diagram') {
          this.logger.debug(
            `Decoration prepared: line=${String(decoration.line)} size=${String(decoration.widthPx)}x${String(decoration.heightPx)} path=${decoration.imageUri.fsPath}`
          );
        } else {
          this.logger.debug(`Error decoration prepared: line=${String(decoration.line)} docs=${decoration.documentationUrl}`);
        }
      }

      const editors = this.getVisibleEditorsForDocument(document);
      this.logger.debug(
        `Applying ${String(decorations.length)} decoration(s) to ${String(editors.length)} editor(s) for ${documentUri}`
      );

      for (const editor of editors) {
        this.decorationManager.apply(editor, decorations);
      }
    });
  }

  /**
   * Returns visible editors displaying the given document.
   *
   * @param document Target document.
   * @returns {vscode.TextEditor[]} Matching visible editors.
   */
  private getVisibleEditorsForDocument(document: vscode.TextDocument): vscode.TextEditor[] {
    const targetUri = document.uri.toString();
    return vscode.window.visibleTextEditors.filter((editor) => editor.document.uri.toString() === targetUri);
  }

  /**
   * Reads debug-logging flag from workspace configuration.
   *
   * @returns {boolean} `true` when debug logs should be emitted.
   */
  private readDebugLogsSetting(): boolean {
    return vscode.workspace.getConfiguration(CONFIG_SECTION).get<boolean>(DEBUG_LOGS_SETTING, false);
  }

  /**
   * Reads and normalizes configured render format.
   *
   * @returns {RenderFormat} Normalized render format.
   */
  private readRenderFormatSetting(): RenderFormat {
    const configuration = vscode.workspace.getConfiguration(CONFIG_SECTION);
    const renderFormat = configuration.get<string>(RENDER_FORMAT_SETTING);
    if (renderFormat !== undefined) {
      return normalizeRenderFormat(renderFormat);
    }

    const legacyPngRendering = configuration.get<boolean>(LEGACY_PNG_RENDERING_SETTING);
    if (legacyPngRendering === true) {
      return 'png';
    }

    return 'svg';
  }

  /**
   * Reads configured inline image width and clamps it to supported bounds.
   *
   * @returns {number} Image width in pixels.
   */
  private readImageWidthSetting(): number {
    const configuredWidth = vscode.workspace
      .getConfiguration(CONFIG_SECTION)
      .get<number>(IMAGE_WIDTH_SETTING, DEFAULT_IMAGE_WIDTH_PX);
    if (!Number.isFinite(configuredWidth)) {
      return DEFAULT_IMAGE_WIDTH_PX;
    }

    return Math.max(200, Math.min(2400, Math.round(configuredWidth)));
  }

  /**
   * Reads diagram-visibility setting.
   *
   * @returns {boolean} `true` when inline diagrams should be shown.
   */
  private readShowDiagramsSetting(): boolean {
    return vscode.workspace.getConfiguration(CONFIG_SECTION).get<boolean>(SHOW_DIAGRAMS_SETTING, true);
  }

  /**
   * Applies visibility state and refreshes/clears decorations accordingly.
   *
   * @param visible Next visibility state.
   * @returns {void}
   */
  private applyDiagramVisibility(visible: boolean): void {
    this.diagramsVisible = visible;
    this.updateVisibilityStatusItem();
    if (!visible) {
      this.logger.debug('Disabling diagrams: clear decorations and cancel queued work.');
      this.debounceController.dispose();
      this.decorationManager.clearAll();
      return;
    }

    this.logger.debug('Enabling diagrams: refresh visible editors.');
    this.refreshVisibleEditors();
  }

  /**
   * Schedules refresh for all currently visible supported documents.
   *
   * @returns {void}
   */
  private refreshVisibleEditors(): void {
    const documentUris = new Set<string>();
    for (const editor of vscode.window.visibleTextEditors) {
      if (!this.shouldProcessDocument(editor.document)) {
        continue;
      }

      const documentUri = editor.document.uri.toString();
      if (documentUris.has(documentUri)) {
        continue;
      }

      documentUris.add(documentUri);
      this.scheduleDocumentProcessing(editor.document);
    }
  }

  /**
   * Persists diagram visibility into workspace configuration.
   *
   * @param showDiagrams Next visibility state.
   * @returns {Promise<void>}
   * @throws {Error} Propagates configuration update failures.
   */
  private async updateShowDiagramsSetting(showDiagrams: boolean): Promise<void> {
    this.logger.info(`Command executed: set showDiagrams=${showDiagrams ? 'true' : 'false'}`);
    this.applyDiagramVisibility(showDiagrams);
    await vscode.workspace.getConfiguration(CONFIG_SECTION).update(SHOW_DIAGRAMS_SETTING, showDiagrams, true);
  }

  /**
   * Builds command URI for opening a rendered diagram in split pane.
   *
   * @param imagePath Absolute rendered image path.
   * @returns {vscode.Uri} Command URI with encoded arguments.
   */
  private createOpenDiagramCommandUri(imagePath: string): vscode.Uri {
    const args = encodeURIComponent(JSON.stringify([imagePath]));
    return vscode.Uri.parse(`command:${OPEN_DIAGRAM_IN_SPLIT_COMMAND}?${args}`);
  }

  /**
   * Updates status-bar indicator for diagram visibility.
   *
   * @returns {void}
   */
  private updateVisibilityStatusItem(): void {
    if (this.diagramsVisible) {
      this.visibilityStatusItem.text = '$(eye) Codagrams';
      this.visibilityStatusItem.tooltip = 'Codagrams diagrams are visible. Click to hide.';
      this.visibilityStatusItem.backgroundColor = undefined;
      return;
    }

    this.visibilityStatusItem.text = '$(eye-closed) Codagrams';
    this.visibilityStatusItem.tooltip = 'Codagrams diagrams are hidden. Click to show.';
    this.visibilityStatusItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
  }

  /**
   * Checks whether the document URI scheme is supported by Codagrams.
   *
   * @param document Candidate document.
   * @returns {boolean} `true` when document should be processed.
   */
  private shouldProcessDocument(document: vscode.TextDocument): boolean {
    return SUPPORTED_URI_SCHEMES.has(document.uri.scheme);
  }
}

let extensionRuntime: ExtensionRuntime | undefined;

/**
 * Activates Codagrams extension runtime.
 *
 * @param context VS Code extension context.
 * @returns {void}
 */
export function activate(context: vscode.ExtensionContext): void {
  extensionRuntime = new ExtensionRuntime(context);
  context.subscriptions.push(extensionRuntime);
}

/**
 * Deactivates Codagrams extension runtime.
 *
 * @returns {Promise<void>}
 * @throws {Error} Propagates shutdown failures.
 */
export async function deactivate(): Promise<void> {
  if (extensionRuntime === undefined) {
    return;
  }

  await extensionRuntime.shutdown();
  extensionRuntime = undefined;
}

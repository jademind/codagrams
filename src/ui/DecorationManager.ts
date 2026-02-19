/**
 * DecorationManager applies inline diagram and error decorations in editors.
 * ```mermaid
 * flowchart LR
 *   P["Pipeline decoration"] --> T["diagram or error"]
 *   T --> I["Image decoration style"]
 *   T --> E["Error callout style"]
 *   I --> A["editor.setDecorations"]
 *   E --> A
 * ```
 */

import * as vscode from 'vscode';
import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { ILogger, NoopLogger } from '../logging/Logger';

export interface DiagramImageDecoration {
  /**
   * Decoration variant identifier.
   */
  type: 'diagram';

  /**
   * Target line (zero-based) where decoration should be attached.
   */
  line: number;

  /**
   * Image URI for rendered asset.
   */
  imageUri: vscode.Uri;

  /**
   * Display width in pixels.
   */
  widthPx: number;

  /**
   * Display height in pixels.
   */
  heightPx: number;

  /**
   * Command URI used to open the full diagram in split editor.
   */
  openDiagramCommandUri: vscode.Uri;
}

export interface DiagramErrorDecoration {
  /**
   * Decoration variant identifier.
   */
  type: 'error';

  /**
   * Target line (zero-based) where decoration should be attached.
   */
  line: number;

  /**
   * User-facing rendering error message.
   */
  message: string;

  /**
   * External documentation URL for syntax help.
   */
  documentationUrl: string;
}

export type DiagramDecoration = DiagramImageDecoration | DiagramErrorDecoration;

export interface IDecorationManager {
  /**
   * Applies diagram/error decorations to the given editor.
   *
   * @param editor Target text editor instance.
   * @param decorations Decorations to apply.
   * @returns {void}
   */
  apply(editor: vscode.TextEditor, decorations: DiagramDecoration[]): void;

  /**
   * Clears decorations for a single editor.
   *
   * @param editor Target text editor instance.
   * @returns {void}
   */
  clearEditor(editor: vscode.TextEditor): void;

  /**
   * Clears decorations for all tracked editors.
   *
   * @returns {void}
   */
  clearAll(): void;

  /**
   * Releases decoration resources.
   *
   * @returns {void}
   */
  dispose(): void;
}

export class DecorationManager implements IDecorationManager {
  private readonly decorationType: vscode.TextEditorDecorationType;

  private readonly editorByKey = new Map<string, vscode.TextEditor>();

  private readonly logger: ILogger;

  /**
   * Creates a decoration manager.
   *
   * @param logger Logger implementation used for diagnostics.
   */
  public constructor(logger: ILogger = new NoopLogger()) {
    this.logger = logger;
    this.decorationType = vscode.window.createTextEditorDecorationType({
      isWholeLine: true,
      rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed
    });
  }

  /**
   * Applies decorations to a text editor.
   *
   * @param editor Target text editor.
   * @param decorations Decorations produced by render pipeline.
   * @returns {void}
   */
  public apply(editor: vscode.TextEditor, decorations: DiagramDecoration[]): void {
    const key = this.getEditorKey(editor);
    this.editorByKey.set(key, editor);
    this.logger.debug(
      `DecorationManager: apply ${String(decorations.length)} decoration(s) on ${editor.document.uri.toString()}`
    );

    const options: vscode.DecorationOptions[] = decorations.map((decoration) => {
      if (decoration.type === 'error') {
        const errorMessage = this.toSingleLine(decoration.message);
        this.logger.debug(`DecorationManager: error decoration line=${String(decoration.line)} message=${errorMessage}`);
        const hoverMarkdown = new vscode.MarkdownString(
          [
            '### Codagrams Mermaid Error',
            '',
            `\`${errorMessage}\``,
            '',
            `[Open Mermaid Syntax Documentation](${decoration.documentationUrl})`
          ].join('\n')
        );
        hoverMarkdown.isTrusted = true;

        return {
          range: editor.document.lineAt(decoration.line).range,
          hoverMessage: hoverMarkdown,
          renderOptions: {
            after: {
              contentText: '⚠ Codagrams: Mermaid render failed. Hover for details and documentation.',
              color: '#8b1a1a',
              width: '700px',
              margin: '8px 0 8px 0',
              textDecoration: [
                'display: block',
                'border: 1px solid rgba(215, 58, 73, 0.4)',
                'border-left: 4px solid #d73a49',
                'background-color: rgba(255, 235, 238, 0.65)',
                'padding: 6px 10px',
                'font-style: italic'
              ].join('; ')
            }
          }
        };
      }

      const fileExists = existsSync(decoration.imageUri.fsPath);
      const imageRenderSource = fileExists ? this.resolveImageRenderSource(decoration.imageUri.fsPath) : undefined;
      this.logger.debug(
        `DecorationManager: decoration path=${decoration.imageUri.fsPath} exists=${fileExists ? 'yes' : 'no'}`
      );
      if (imageRenderSource !== undefined) {
        this.logger.debug(
          `DecorationManager: image source kind=${imageRenderSource.kind} icon=${imageRenderSource.iconUri.toString().slice(0, 24)}...`
        );
      }

      const hoverMarkdown = new vscode.MarkdownString(
        `[Open rendered diagram in split pane](${decoration.openDiagramCommandUri.toString()})`
      );
      hoverMarkdown.isTrusted = true;

      return {
        range: editor.document.lineAt(decoration.line).range,
        hoverMessage: hoverMarkdown,
        renderOptions: {
          after: {
            contentText: fileExists ? '\u00A0' : '[Codagrams missing diagram file] ',
            contentIconPath: fileExists ? imageRenderSource?.iconUri ?? decoration.imageUri : undefined,
            color: '#b03a00',
            width: `${decoration.widthPx}px`,
            height: `${decoration.heightPx}px`,
            margin: '8px 0 8px 0',
            textDecoration: [
              'display: block',
              fileExists ? 'border: 1px solid rgba(42, 91, 158, 0.15)' : 'border: 2px dashed #d9534f',
              fileExists ? 'background-color: #ffffff' : 'background-color: rgba(255, 236, 236, 0.95)',
              imageRenderSource?.backgroundDataUri !== undefined
                ? `background-image: url(\"${imageRenderSource.backgroundDataUri}\")`
                : 'background-image: none',
              'background-repeat: no-repeat',
              'background-size: 100% 100%',
              'background-position: left top'
            ].join('; ')
          }
        }
      };
    });

    editor.setDecorations(this.decorationType, options);
  }

  /**
   * Clears decorations for a single editor.
   *
   * @param editor Target text editor.
   * @returns {void}
   */
  public clearEditor(editor: vscode.TextEditor): void {
    this.logger.debug(`DecorationManager: clear editor ${editor.document.uri.toString()}`);
    editor.setDecorations(this.decorationType, []);
    this.editorByKey.delete(this.getEditorKey(editor));
  }

  /**
   * Clears decorations for all tracked editors.
   *
   * @returns {void}
   */
  public clearAll(): void {
    this.logger.debug(`DecorationManager: clear all editors (${String(this.editorByKey.size)})`);
    for (const editor of this.editorByKey.values()) {
      editor.setDecorations(this.decorationType, []);
    }

    this.editorByKey.clear();
  }

  /**
   * Disposes decoration resources.
   *
   * @returns {void}
   */
  public dispose(): void {
    this.logger.debug('DecorationManager: dispose');
    this.clearAll();
    this.decorationType.dispose();
  }

  /**
   * Builds a stable key for editor tracking.
   *
   * @param editor Target text editor.
   * @returns {string} Composite key of URI and view column.
   */
  private getEditorKey(editor: vscode.TextEditor): string {
    const viewColumn = editor.viewColumn ?? 0;
    return `${editor.document.uri.toString()}::${String(viewColumn)}`;
  }

  /**
   * Converts image files into data-URI render sources.
   *
   * @param filePath Absolute image file path.
   * @returns {{ kind: 'svg' | 'png'; iconUri: vscode.Uri; backgroundDataUri?: string } | undefined}
   * Resolved source descriptor or `undefined` when unsupported or unreadable.
   */
  private resolveImageRenderSource(
    filePath: string
  ): { kind: 'svg' | 'png'; iconUri: vscode.Uri; backgroundDataUri?: string } | undefined {
    try {
      const extension = path.extname(filePath).toLowerCase();

      if (extension === '.svg') {
        const svgContent = readFileSync(filePath);
        const svgDataUri = `data:image/svg+xml;base64,${svgContent.toString('base64')}`;
        return {
          kind: 'svg',
          iconUri: vscode.Uri.parse(svgDataUri),
          backgroundDataUri: svgDataUri
        };
      }

      if (extension === '.png') {
        const fileContent = readFileSync(filePath);
        const pngDataUri = `data:image/png;base64,${fileContent.toString('base64')}`;
        return {
          kind: 'png',
          iconUri: vscode.Uri.parse(pngDataUri),
          backgroundDataUri: pngDataUri
        };
      }

      this.logger.warn(`DecorationManager: unsupported image extension ${extension}`);
      return undefined;
    } catch (error) {
      this.logger.error(`DecorationManager: failed to read image file ${filePath}`, error);
      return undefined;
    }
  }

  /**
   * Converts multiline text into a compact one-line snippet.
   *
   * @param value Input text.
   * @returns {string} Trimmed single-line snippet.
   */
  private toSingleLine(value: string): string {
    return value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .join(' ')
      .slice(0, 300);
  }
}

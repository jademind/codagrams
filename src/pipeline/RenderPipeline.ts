/**
 * RenderPipeline orchestrates scanning, cache reuse, rendering, and decoration output.
 * ```mermaid
 * flowchart LR
 *   S["Scan Mermaid blocks"] --> H["Create hash"]
 *   H --> C["Cache hit?"]
 *   C -->|yes| D["Create diagram decoration"]
 *   C -->|no| R["Render + measure"]
 *   R --> D
 *   R -->|error| E["Create error decoration"]
 * ```
 */

import * as vscode from 'vscode';
import { IDocumentScanner } from '../scanner/DocumentScanner';
import { IHashService } from '../services/HashService';
import { ICacheService } from '../services/CacheService';
import { IMermaidRenderer } from '../rendering/MermaidRenderer';
import { calculateSvgDimensions } from '../rendering/SvgDimensions';
import { ILogger, NoopLogger } from '../logging/Logger';
import { calculatePngDimensions } from '../rendering/PngDimensions';
import { RenderFormat } from '../rendering/RenderFormat';

export interface DiagramAsset {
  /**
   * Hash key derived from Mermaid content.
   */
  hash: string;

  /**
   * Absolute image path.
   */
  imagePath: string;

  /**
   * Display width in pixels.
   */
  widthPx: number;

  /**
   * Display height in pixels.
   */
  heightPx: number;
}

export interface PipelineDecoration {
  /**
   * Target line (zero-based) where decoration should be attached.
   */
  line: number;

  /**
   * Decoration kind produced by the pipeline.
   */
  type: 'diagram' | 'error';

  /**
   * Absolute image path for diagram decorations.
   */
  imagePath?: string;

  /**
   * Display width for diagram decorations.
   */
  widthPx?: number;

  /**
   * Display height for diagram decorations.
   */
  heightPx?: number;

  /**
   * User-facing error message for failed rendering.
   */
  message?: string;

  /**
   * Documentation URL for rendering errors.
   */
  documentationUrl?: string;
}

export interface DocumentPipelineState {
  /**
   * Known assets for the current document keyed by content hash.
   */
  assetsByHash: Map<string, DiagramAsset>;
}

export interface RenderPipelineResult {
  /**
   * Decorations derived for the current document snapshot.
   */
  decorations: PipelineDecoration[];

  /**
   * Updated pipeline state to reuse in subsequent runs.
   */
  state: DocumentPipelineState;
}

export class RenderPipeline {
  private static readonly mermaidDocumentationUrl = 'https://mermaid.js.org/intro/syntax-reference.html';

  private readonly scanner: IDocumentScanner;

  private readonly hashService: IHashService;

  private readonly cacheService: ICacheService;

  private readonly renderer: IMermaidRenderer;

  private readonly targetWidthPx: number;

  private readonly logger: ILogger;

  private readonly renderFormat: RenderFormat;

  /**
   * Creates a render pipeline.
   *
   * @param scanner Mermaid block scanner.
   * @param hashService Hash generator for Mermaid content.
   * @param cacheService Cache abstraction for rendered assets.
   * @param renderer Mermaid renderer implementation.
   * @param targetWidthPx Target display width in pixels.
   * @param logger Logger implementation used for diagnostics.
   * @param renderFormat Active render format.
   */
  public constructor(
    scanner: IDocumentScanner,
    hashService: IHashService,
    cacheService: ICacheService,
    renderer: IMermaidRenderer,
    targetWidthPx = 700,
    logger: ILogger = new NoopLogger(),
    renderFormat: RenderFormat = 'svg'
  ) {
    this.scanner = scanner;
    this.hashService = hashService;
    this.cacheService = cacheService;
    this.renderer = renderer;
    this.targetWidthPx = targetWidthPx;
    this.logger = logger;
    this.renderFormat = renderFormat;
  }

  /**
   * Processes a document and produces inline decorations.
   *
   * @param document Document to process.
   * @param previousState Previous pipeline state for hash-based reuse.
   * @param signal Cancellation signal.
   * @returns {Promise<RenderPipelineResult>} Decorations and updated pipeline state.
   * @throws {Error} When processing is aborted.
   */
  public async processDocument(
    document: vscode.TextDocument,
    previousState: DocumentPipelineState | undefined,
    signal: AbortSignal
  ): Promise<RenderPipelineResult> {
    this.logger.debug(`Pipeline: start document ${document.uri.toString()}`);
    const blocks = this.scanner.scanDocument(document);
    this.logger.debug(`Pipeline: ${String(blocks.length)} block(s) to process`);
    const nextAssets = new Map<string, DiagramAsset>();
    const decorations: PipelineDecoration[] = [];

    for (const block of blocks) {
      this.assertNotAborted(signal);

      const hash = this.hashService.createHash(block.content);
      this.logger.debug(
        `Pipeline: block ${String(block.startLine)}-${String(block.endLine)} hash=${hash.slice(0, 12)}...`
      );
      try {
        let asset = nextAssets.get(hash) ?? previousState?.assetsByHash.get(hash);

        if (asset === undefined) {
          this.logger.debug(`Pipeline: resolve new asset for hash=${hash.slice(0, 12)}...`);
          asset = await this.resolveAsset(hash, block.content, signal);
        } else {
          this.logger.debug(`Pipeline: reuse in-memory asset for hash=${hash.slice(0, 12)}...`);
          this.logger.info(`Pipeline: reusing in-memory ${this.renderFormat.toUpperCase()} path: ${asset.imagePath}`);
        }

        nextAssets.set(hash, asset);
        decorations.push({
          line: block.endLine,
          type: 'diagram',
          imagePath: asset.imagePath,
          widthPx: asset.widthPx,
          heightPx: asset.heightPx
        });
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          throw error;
        }

        this.logger.warn(
          `Pipeline: skipping block ${String(block.startLine)}-${String(block.endLine)} due to render error.`
        );
        this.logger.error('Pipeline: block render failure details.', error);
        decorations.push({
          line: block.endLine,
          type: 'error',
          message: this.formatErrorMessage(error),
          documentationUrl: RenderPipeline.mermaidDocumentationUrl
        });
      }
    }

    return {
      decorations,
      state: {
        assetsByHash: nextAssets
      }
    };
  }

  /**
   * Resolves a diagram asset by cache lookup or rendering.
   *
   * @param hash Content hash.
   * @param content Mermaid source content.
   * @param signal Cancellation signal.
   * @returns {Promise<DiagramAsset>} Resolved diagram asset.
   * @throws {Error} When rendering is aborted or renderer fails.
   */
  private async resolveAsset(hash: string, content: string, signal: AbortSignal): Promise<DiagramAsset> {
    const cachedContent = await this.cacheService.read(hash);
    if (cachedContent !== undefined) {
      this.logger.debug(`Pipeline: cache hit for hash=${hash.slice(0, 12)}...`);
      const cachedImagePath = this.cacheService.getPath(hash);
      this.logger.info(`Pipeline: using cached ${this.renderFormat.toUpperCase()} path: ${cachedImagePath}`);
      const dimensions =
        this.renderFormat === 'svg'
          ? calculateSvgDimensions(cachedContent.toString('utf8'), this.targetWidthPx)
          : calculatePngDimensions(cachedContent, this.targetWidthPx);
      return {
        hash,
        imagePath: cachedImagePath,
        widthPx: dimensions.widthPx,
        heightPx: dimensions.heightPx
      };
    }

    this.logger.debug(`Pipeline: cache miss for hash=${hash.slice(0, 12)}..., invoking renderer`);
    this.assertNotAborted(signal);
    const renderResult = await this.renderer.render({
      content,
      outputPath: this.cacheService.getPath(hash),
      targetWidthPx: this.targetWidthPx,
      format: this.renderFormat,
      signal
    });
    this.logger.info(`Pipeline: generated ${this.renderFormat.toUpperCase()} path: ${renderResult.outputPath}`);

    return {
      hash,
      imagePath: renderResult.outputPath,
      widthPx: renderResult.widthPx,
      heightPx: renderResult.heightPx
    };
  }

  /**
   * Throws `AbortError` when cancellation is requested.
   *
   * @param signal Cancellation signal.
   * @returns {void}
   * @throws {Error} Abort error when signal is aborted.
   */
  private assertNotAborted(signal: AbortSignal): void {
    if (signal.aborted) {
      this.logger.debug('Pipeline: aborted');
      const error = new Error('Pipeline execution aborted.');
      error.name = 'AbortError';
      throw error;
    }
  }

  /**
   * Converts unknown errors into user-facing pipeline messages.
   *
   * @param error Unknown error payload.
   * @returns {string} User-facing error message.
   */
  private formatErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Unknown Mermaid rendering error.';
  }
}

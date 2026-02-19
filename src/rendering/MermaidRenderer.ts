/**
 * MermaidRenderer calls Mermaid CLI and returns rendered artifact metadata.
 * ```mermaid
 * flowchart LR
 *   M["Mermaid source"] --> W["Write temp .mmd"]
 *   W --> C["Execute mmdc"]
 *   C --> O[".svg/.png output"]
 *   O --> D["Measure dimensions"]
 * ```
 */

import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawn } from 'node:child_process';
import { calculateSvgDimensions, SvgDimensions } from './SvgDimensions';
import { ILogger, NoopLogger } from '../logging/Logger';
import { RenderFormat } from './RenderFormat';
import { calculatePngDimensions } from './PngDimensions';

export interface RenderRequest {
  /**
   * Mermaid source code to render.
   */
  content: string;

  /**
   * Absolute output file path for rendered artifact.
   */
  outputPath: string;

  /**
   * Requested render format.
   */
  format: RenderFormat;

  /**
   * Optional target width in pixels.
   */
  targetWidthPx?: number;

  /**
   * Optional cancellation signal.
   */
  signal?: AbortSignal;
}

export interface RenderResult extends SvgDimensions {
  /**
   * Absolute path to rendered artifact.
   */
  outputPath: string;
}

export interface IMermaidRenderer {
  /**
   * Renders Mermaid source to an output file and returns display dimensions.
   *
   * @param request Render request payload.
   * @returns {Promise<RenderResult>} Rendered asset metadata.
   * @throws {Error} When rendering fails or gets cancelled.
   */
  render(request: RenderRequest): Promise<RenderResult>;

  /**
   * Removes temporary rendering files.
   *
   * @returns {Promise<void>}
   * @throws {Error} Propagates file-system cleanup errors.
   */
  cleanupTemporaryFiles(): Promise<void>;
}

export class MermaidRenderer implements IMermaidRenderer {
  private readonly extensionRootPath: string;

  private mmdcCliPath?: string;

  private readonly tempDirectoryPath: string;

  private readonly logger: ILogger;

  /**
   * Creates a Mermaid renderer.
   *
   * @param extensionRootPath Extension root path used to resolve bundled Mermaid CLI.
   * @param logger Logger implementation used for diagnostics.
   */
  public constructor(extensionRootPath: string, logger: ILogger = new NoopLogger()) {
    this.extensionRootPath = extensionRootPath;
    this.tempDirectoryPath = path.join(os.tmpdir(), 'codagrams');
    this.logger = logger;
  }

  /**
   * Renders Mermaid source code via Mermaid CLI.
   *
   * @param request Render request payload.
   * @returns {Promise<RenderResult>} Rendered output path with calculated dimensions.
   * @throws {Error} When rendering fails or when operation is aborted.
   */
  public async render(request: RenderRequest): Promise<RenderResult> {
    if (request.signal?.aborted === true) {
      this.logger.debug('MermaidRenderer: render aborted before start');
      throw MermaidRenderer.createAbortError();
    }

    const tempInputPath = path.join(this.tempDirectoryPath, `${randomUUID()}.mmd`);
    this.logger.debug(`MermaidRenderer: render start -> ${request.outputPath}`);
    await fs.mkdir(this.tempDirectoryPath, { recursive: true });
    await fs.mkdir(path.dirname(request.outputPath), { recursive: true });
    await fs.writeFile(tempInputPath, request.content, 'utf8');

    try {
      const targetWidthPx = request.targetWidthPx ?? 700;
      await this.runMermaidCli(tempInputPath, request.outputPath, request.format, targetWidthPx, request.signal);
      const renderedFile = await fs.readFile(request.outputPath);
      const dimensions =
        request.format === 'svg'
          ? calculateSvgDimensions(renderedFile.toString('utf8'), targetWidthPx)
          : calculatePngDimensions(renderedFile, targetWidthPx);
      this.logger.debug(
        `MermaidRenderer: render success (${String(dimensions.widthPx)}x${String(dimensions.heightPx)}) -> ${request.outputPath}`
      );
      return {
        outputPath: request.outputPath,
        ...dimensions
      };
    } finally {
      await fs.rm(tempInputPath, { force: true });
      this.logger.debug(`MermaidRenderer: cleaned temp input ${tempInputPath}`);
    }
  }

  /**
   * Removes temporary renderer input files.
   *
   * @returns {Promise<void>}
   * @throws {Error} Propagates file-system cleanup errors.
   */
  public async cleanupTemporaryFiles(): Promise<void> {
    await fs.rm(this.tempDirectoryPath, { recursive: true, force: true });
    this.logger.debug(`MermaidRenderer: cleaned temp directory ${this.tempDirectoryPath}`);
  }

  /**
   * Executes Mermaid CLI with cancellation support.
   *
   * @param inputPath Path to temporary Mermaid input file.
   * @param outputPath Path where output file should be written.
   * @param format Render format.
   * @param widthPx Requested output width in pixels.
   * @param signal Optional cancellation signal.
   * @returns {Promise<void>}
   * @throws {Error} When CLI execution fails or is aborted.
   */
  private async runMermaidCli(
    inputPath: string,
    outputPath: string,
    format: RenderFormat,
    widthPx: number,
    signal?: AbortSignal
  ): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let stdout = '';
      let stderr = '';
      const child = spawn(
        process.execPath,
        [this.resolveMmdcCliPath(), '-i', inputPath, '-o', outputPath, '-e', format, '-w', String(widthPx), '-b', 'white'],
        {
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true
        }
      );
      this.logger.debug(`MermaidRenderer: spawned mmdc pid=${String(child.pid ?? 0)} input=${inputPath} output=${outputPath}`);

      const onAbort = (): void => {
        child.kill();
        this.logger.debug('MermaidRenderer: kill child process due to abort');
        if (!settled) {
          settled = true;
          reject(MermaidRenderer.createAbortError());
        }
      };

      if (signal !== undefined) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
      });

      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });

      child.once('error', (error) => {
        if (signal !== undefined) {
          signal.removeEventListener('abort', onAbort);
        }

        if (!settled) {
          settled = true;
          this.logger.error('MermaidRenderer: spawn error', error);
          reject(new Error(`Failed to start Mermaid CLI: ${error.message}`));
        }
      });

      child.once('close', (code, closeSignal) => {
        if (signal !== undefined) {
          signal.removeEventListener('abort', onAbort);
        }

        if (settled) {
          return;
        }

        if (code === 0) {
          settled = true;
          this.logger.debug('MermaidRenderer: child process exited with code 0');
          resolve();
          return;
        }

        settled = true;
        const output = stderr.trim() === '' ? stdout.trim() : stderr.trim();
        this.logger.error(
          `MermaidRenderer: child process failed code=${String(code)} signal=${String(closeSignal)} output=${output}`
        );
        reject(
          new Error(
            `Mermaid CLI exited with code ${String(code)} signal ${String(closeSignal)}${output === '' ? '' : `: ${output}`}`
          )
        );
      });
    });
  }

  /**
   * Resolves bundled Mermaid CLI entry path.
   *
   * @returns {string} Absolute path to Mermaid CLI script.
   * @throws {Error} When bundled CLI cannot be found.
   */
  private resolveMmdcCliPath(): string {
    if (this.mmdcCliPath !== undefined) {
      return this.mmdcCliPath;
    }

    const cliPath = path.join(this.extensionRootPath, 'node_modules', '@mermaid-js', 'mermaid-cli', 'src', 'cli.js');

    if (!existsSync(cliPath)) {
      this.logger.error(`MermaidRenderer: missing mmdc cli at ${cliPath}`);
      throw new Error('Unable to resolve Mermaid CLI executable at @mermaid-js/mermaid-cli/src/cli.js.');
    }

    this.mmdcCliPath = cliPath;
    this.logger.debug(`MermaidRenderer: resolved mmdc path ${cliPath}`);
    return this.mmdcCliPath;
  }

  /**
   * Creates a standardized abort error.
   *
   * @returns {Error} Error instance with name `AbortError`.
   */
  private static createAbortError(): Error {
    const error = new Error('Mermaid render aborted.');
    error.name = 'AbortError';
    return error;
  }
}

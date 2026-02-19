/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import { describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { RenderPipeline } from '../../src/pipeline/RenderPipeline';
import { DocumentScanner } from '../../src/scanner/DocumentScanner';
import { ICacheService } from '../../src/services/CacheService';
import { IHashService } from '../../src/services/HashService';
import { IMermaidRenderer } from '../../src/rendering/MermaidRenderer';

class InMemoryCacheService implements ICacheService {
  private readonly contentByHash = new Map<string, Buffer>();

  public async has(hash: string): Promise<boolean> {
    return this.contentByHash.has(hash);
  }

  public getPath(hash: string): string {
    return `/cache/${hash}.png`;
  }

  public async read(hash: string): Promise<Buffer | undefined> {
    return this.contentByHash.get(hash);
  }

  public async write(hash: string, content: Buffer | string): Promise<string> {
    this.contentByHash.set(hash, Buffer.isBuffer(content) ? content : Buffer.from(content));
    return this.getPath(hash);
  }

  public seed(hash: string, content: Buffer | string): void {
    this.contentByHash.set(hash, Buffer.isBuffer(content) ? content : Buffer.from(content));
  }
}

function createDocument(text: string, uri = 'file:///tmp/doc.md'): vscode.TextDocument {
  return {
    getText: () => text,
    uri: {
      toString: () => uri
    }
  } as unknown as vscode.TextDocument;
}

describe('RenderPipeline', () => {
  it('renders uncached blocks and returns matching decorations', async () => {
    const scanner = new DocumentScanner();
    const hashService: IHashService = {
      createHash: (content: string) => `hash:${content}`
    };
    const cacheService = new InMemoryCacheService();
    const renderer: IMermaidRenderer = {
      render: vi.fn(async (request) => ({
        outputPath: request.outputPath,
        widthPx: 700,
        heightPx: 350
      })),
      cleanupTemporaryFiles: vi.fn(async () => undefined)
    };

    const pipeline = new RenderPipeline(scanner, hashService, cacheService, renderer, 700, undefined, 'png');
    const document = createDocument('```mermaid\ngraph TD;\n```');

    const result = await pipeline.processDocument(document, undefined, new AbortController().signal);

    expect(renderer.render).toHaveBeenCalledTimes(1);
    expect(result.decorations).toHaveLength(1);
    expect(result.decorations[0]?.line).toBe(2);
    expect(result.decorations[0]?.heightPx).toBe(350);
  });

  it('uses cached svg content and skips rendering', async () => {
    const scanner = new DocumentScanner();
    const hashService: IHashService = {
      createHash: (content: string) => `hash:${content}`
    };
    const cacheService = new InMemoryCacheService();
    cacheService.seed('hash:graph TD;', '<svg viewBox="0 0 200 100"></svg>');
    const renderer: IMermaidRenderer = {
      render: vi.fn(async (request) => ({
        outputPath: request.outputPath,
        widthPx: 700,
        heightPx: 350
      })),
      cleanupTemporaryFiles: vi.fn(async () => undefined)
    };

    const pipeline = new RenderPipeline(scanner, hashService, cacheService, renderer, 800, undefined, 'svg');
    const document = createDocument('```mermaid\ngraph TD;\n```');

    const result = await pipeline.processDocument(document, undefined, new AbortController().signal);

    expect(renderer.render).not.toHaveBeenCalled();
    expect(result.decorations[0]?.widthPx).toBe(800);
    expect(result.decorations[0]?.heightPx).toBe(400);
  });

  it('reuses prior state and avoids rerendering unchanged blocks', async () => {
    const scanner = new DocumentScanner();
    const hashService: IHashService = {
      createHash: (content: string) => `hash:${content}`
    };
    const cacheService = new InMemoryCacheService();
    const renderer: IMermaidRenderer = {
      render: vi.fn(async (request) => ({
        outputPath: request.outputPath,
        widthPx: 700,
        heightPx: 350
      })),
      cleanupTemporaryFiles: vi.fn(async () => undefined)
    };

    const pipeline = new RenderPipeline(scanner, hashService, cacheService, renderer, 700, undefined, 'png');
    const document = createDocument('```mermaid\ngraph TD;\n```');

    const firstRun = await pipeline.processDocument(document, undefined, new AbortController().signal);
    await pipeline.processDocument(document, firstRun.state, new AbortController().signal);

    expect(renderer.render).toHaveBeenCalledTimes(1);
  });

  it('processes multiple mermaid blocks in one document (regression)', async () => {
    const scanner = new DocumentScanner();
    const hashService: IHashService = {
      createHash: (content: string) => `hash:${content}`
    };
    const cacheService = new InMemoryCacheService();
    const renderer: IMermaidRenderer = {
      render: vi.fn(async (request) => ({
        outputPath: request.outputPath,
        widthPx: 700,
        heightPx: 350
      })),
      cleanupTemporaryFiles: vi.fn(async () => undefined)
    };

    const pipeline = new RenderPipeline(scanner, hashService, cacheService, renderer, 700, undefined, 'png');
    const document = createDocument(
      ['```mermaid', 'graph TD;', '```', '', '```mermaid', 'sequenceDiagram', '```'].join('\n')
    );

    const result = await pipeline.processDocument(document, undefined, new AbortController().signal);

    expect(result.decorations).toHaveLength(2);
    expect(result.decorations[0]?.line).toBe(2);
    expect(result.decorations[1]?.line).toBe(6);
    expect(renderer.render).toHaveBeenCalledTimes(2);
  });

  it('skips invalid mermaid blocks and continues with valid blocks', async () => {
    const scanner = new DocumentScanner();
    const hashService: IHashService = {
      createHash: (content: string) => `hash:${content}`
    };
    const cacheService = new InMemoryCacheService();
    const renderer: IMermaidRenderer = {
      render: vi.fn(async (request) => {
        if (request.content.includes('<mermaid code>')) {
          throw new Error('UnknownDiagramError');
        }

        return {
          outputPath: request.outputPath,
          widthPx: 700,
          heightPx: 350
        };
      }),
      cleanupTemporaryFiles: vi.fn(async () => undefined)
    };

    const pipeline = new RenderPipeline(scanner, hashService, cacheService, renderer, 700, undefined, 'png');
    const document = createDocument(
      ['```mermaid', '<mermaid code>', '```', '', '```mermaid', 'graph TD; A-->B', '```'].join('\n')
    );

    const result = await pipeline.processDocument(document, undefined, new AbortController().signal);

    expect(result.decorations).toHaveLength(2);
    expect(result.decorations[0]?.type).toBe('error');
    expect(result.decorations[0]?.line).toBe(2);
    expect(result.decorations[0]?.documentationUrl).toBe('https://mermaid.js.org/intro/syntax-reference.html');
    expect(result.decorations[1]?.type).toBe('diagram');
    expect(result.decorations[1]?.line).toBe(6);
    expect(renderer.render).toHaveBeenCalledTimes(2);
  });
});

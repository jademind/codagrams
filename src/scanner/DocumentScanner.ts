/**
 * DocumentScanner detects Mermaid fenced blocks in plain text and commented code.
 * ```mermaid
 * flowchart LR
 *   T["Input lines"] --> N["Normalize comment wrappers"]
 *   N --> F["Detect mermaid fences"]
 *   F --> C["Collect normalized block content"]
 *   C --> B["MermaidBlock[]"]
 * ```
 */

import * as vscode from 'vscode';
import { MermaidBlock } from '../models/MermaidBlock';
import { ILogger, NoopLogger } from '../logging/Logger';

type CommentStyle = 'plain' | 'blockStar' | 'lineSlash' | 'lineHash' | 'lineDash' | 'html';

export interface IDocumentScanner {
  /**
   * Scans a VS Code document for Mermaid code fences.
   *
   * @param document Text document to scan.
   * @returns {MermaidBlock[]} Extracted Mermaid blocks.
   */
  scanDocument(document: vscode.TextDocument): MermaidBlock[];

  /**
   * Scans plain text for Mermaid code fences.
   *
   * @param text Raw text payload.
   * @returns {MermaidBlock[]} Extracted Mermaid blocks.
   */
  scanText(text: string): MermaidBlock[];
}

export class DocumentScanner implements IDocumentScanner {
  private static readonly blockStartPattern = /^```mermaid(?:\s+.*)?$/i;

  private static readonly blockEndPattern = /^```$/;

  private readonly logger: ILogger;

  /**
   * Creates a document scanner.
   *
   * @param logger Logger implementation used for diagnostics.
   */
  public constructor(logger: ILogger = new NoopLogger()) {
    this.logger = logger;
  }

  /**
   * Scans a VS Code document for Mermaid blocks.
   *
   * @param document Text document to scan.
   * @returns {MermaidBlock[]} Extracted Mermaid blocks.
   */
  public scanDocument(document: vscode.TextDocument): MermaidBlock[] {
    this.logger.debug(`Scanner: scanning document ${document.uri.toString()}`);
    return this.scanText(document.getText());
  }

  /**
   * Scans plain text for Mermaid blocks, including comment-wrapped fences.
   *
   * @param text Raw text payload.
   * @returns {MermaidBlock[]} Extracted Mermaid blocks.
   */
  public scanText(text: string): MermaidBlock[] {
    const lines = text.split(/\r?\n/);
    const blocks: MermaidBlock[] = [];
    let inBlock = false;
    let startLine = -1;
    let contentLines: string[] = [];
    let commentStyle: CommentStyle = 'plain';

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const rawLine = lines[lineIndex];
      const normalizedFenceLine = this.normalizeFenceLine(rawLine);

      if (!inBlock) {
        if (DocumentScanner.blockStartPattern.test(normalizedFenceLine)) {
          this.logger.debug(`Scanner: block start at line ${String(lineIndex)}`);
          inBlock = true;
          startLine = lineIndex;
          contentLines = [];
          commentStyle = this.detectCommentStyle(rawLine);
        }

        continue;
      }

      if (DocumentScanner.blockEndPattern.test(normalizedFenceLine)) {
        this.logger.debug(`Scanner: block end at line ${String(lineIndex)}`);
        blocks.push({
          startLine,
          endLine: lineIndex,
          content: contentLines.join('\n')
        });
        inBlock = false;
        startLine = -1;
        contentLines = [];
        commentStyle = 'plain';
        continue;
      }

      contentLines.push(this.normalizeContentLine(rawLine, commentStyle));
    }

    this.logger.debug(`Scanner: found ${String(blocks.length)} mermaid block(s)`);
    return blocks;
  }

  /**
   * Normalizes a potential fence line by stripping known comment wrappers.
   *
   * @param rawLine Raw input line.
   * @returns {string} Normalized line used for fence detection.
   */
  private normalizeFenceLine(rawLine: string): string {
    let normalized = rawLine.trim();

    normalized = this.stripLeadingCommentWrappers(normalized);
    normalized = this.stripTrailingCommentWrappers(normalized);
    normalized = this.stripLeadingCommentWrappers(normalized);
    normalized = this.stripTrailingCommentWrappers(normalized);

    return normalized.trim();
  }

  /**
   * Removes recognized leading comment wrapper fragments from a line.
   *
   * @param line Input line.
   * @returns {string} Line without recognized leading wrappers.
   */
  private stripLeadingCommentWrappers(line: string): string {
    let normalized = line;
    let changed = true;

    while (changed) {
      changed = false;

      if (normalized.startsWith('/**')) {
        normalized = normalized.slice(3).trimStart();
        changed = true;
      } else if (normalized.startsWith('/*')) {
        normalized = normalized.slice(2).trimStart();
        changed = true;
      } else if (normalized.startsWith('<!--')) {
        normalized = normalized.slice(4).trimStart();
        changed = true;
      } else if (normalized.startsWith('//')) {
        normalized = normalized.replace(/^\/{2,}\s*/, '');
        changed = true;
      } else if (normalized.startsWith('#')) {
        normalized = normalized.replace(/^#+\s*/, '');
        changed = true;
      } else if (normalized.startsWith('--')) {
        normalized = normalized.replace(/^--+\s*/, '');
        changed = true;
      } else if (normalized.startsWith('*')) {
        normalized = normalized.slice(1).trimStart();
        changed = true;
      }
    }

    return normalized;
  }

  /**
   * Removes recognized trailing comment wrapper fragments from a line.
   *
   * @param line Input line.
   * @returns {string} Line without recognized trailing wrappers.
   */
  private stripTrailingCommentWrappers(line: string): string {
    let normalized = line;
    let changed = true;

    while (changed) {
      changed = false;

      if (normalized.endsWith('-->')) {
        normalized = normalized.slice(0, -3).trimEnd();
        changed = true;
      }

      if (normalized.endsWith('*/')) {
        normalized = normalized.slice(0, -2).trimEnd();
        changed = true;
      }
    }

    return normalized;
  }

  /**
   * Detects the comment style used by a Mermaid fence line.
   *
   * @param rawLine Raw fence line.
   * @returns {CommentStyle} Detected comment style.
   */
  private detectCommentStyle(rawLine: string): CommentStyle {
    const trimmedLine = rawLine.trimStart();

    if (trimmedLine.startsWith('/**') || trimmedLine.startsWith('/*') || trimmedLine.startsWith('*')) {
      return 'blockStar';
    }

    if (trimmedLine.startsWith('//')) {
      return 'lineSlash';
    }

    if (trimmedLine.startsWith('#')) {
      return 'lineHash';
    }

    if (trimmedLine.startsWith('--')) {
      return 'lineDash';
    }

    if (trimmedLine.startsWith('<!--')) {
      return 'html';
    }

    return 'plain';
  }

  /**
   * Normalizes a Mermaid content line by stripping comment syntax while preserving Mermaid indentation.
   *
   * @param rawLine Raw content line.
   * @param commentStyle Active comment style for the current Mermaid block.
   * @returns {string} Normalized Mermaid content line.
   */
  private normalizeContentLine(rawLine: string, commentStyle: CommentStyle): string {
    switch (commentStyle) {
      case 'blockStar':
        return rawLine.replace(/^\s*\*\s?/, '').replace(/\s*\*\/\s*$/, '');
      case 'lineSlash':
        return rawLine.replace(/^\s*\/{2,}\s?/, '');
      case 'lineHash':
        return rawLine.replace(/^\s*#+\s?/, '');
      case 'lineDash':
        return rawLine.replace(/^\s*--+\s?/, '');
      case 'html':
        return rawLine.replace(/^\s*<!--\s?/, '').replace(/\s*-->\s*$/, '');
      case 'plain':
      default:
        return rawLine;
    }
  }
}

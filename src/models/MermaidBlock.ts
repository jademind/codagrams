/**
 * MermaidBlock represents one fenced Mermaid section in a document.
 * ```mermaid
 * classDiagram
 *   class MermaidBlock {
 *     +number startLine
 *     +number endLine
 *     +string content
 *   }
 * ```
 */

export interface MermaidBlock {
  /**
   * Zero-based line index where the opening Mermaid fence starts.
   */
  startLine: number;

  /**
   * Zero-based line index where the closing Mermaid fence ends.
   */
  endLine: number;

  /**
   * Mermaid block body without fence lines.
   */
  content: string;
}

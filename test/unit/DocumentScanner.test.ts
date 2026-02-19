/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import { describe, expect, it } from 'vitest';
import { DocumentScanner } from '../../src/scanner/DocumentScanner';

describe('DocumentScanner', () => {
  it('extracts a single mermaid block with start/end line and content', () => {
    const scanner = new DocumentScanner();
    const text = ['intro', '```mermaid', 'graph TD;', 'A-->B', '```', 'outro'].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 1,
        endLine: 4,
        content: 'graph TD;\nA-->B'
      }
    ]);
  });

  it('supports whitespace around block fences', () => {
    const scanner = new DocumentScanner();
    const text = ['  ```mermaid  ', 'graph LR;', '  ```  '].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 0,
        endLine: 2,
        content: 'graph LR;'
      }
    ]);
  });

  it('ignores unclosed mermaid blocks', () => {
    const scanner = new DocumentScanner();
    const text = ['```mermaid', 'graph TD;', 'A-->B'].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([]);
  });

  it('handles multiple mermaid blocks in one file (regression)', () => {
    const scanner = new DocumentScanner();
    const text = [
      '# title',
      '```mermaid',
      'graph TD;',
      'A-->B',
      '```',
      'between',
      '```mermaid',
      'sequenceDiagram',
      'Alice->>Bob: hi',
      '```'
    ].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 1,
        endLine: 4,
        content: 'graph TD;\nA-->B'
      },
      {
        startLine: 6,
        endLine: 9,
        content: 'sequenceDiagram\nAlice->>Bob: hi'
      }
    ]);
  });

  it('extracts mermaid blocks from jsdoc block comments and strips comment prefixes', () => {
    const scanner = new DocumentScanner();
    const text = [
      '/**',
      ' * Cache docs.',
      ' * ```mermaid',
      ' * graph TD',
      ' *   A[Open file] --> B[Scan Mermaid block]',
      ' *   B --> C[Render or load from cache]',
      ' *   C --> D[Show diagram inline]',
      ' * ```',
      ' */'
    ].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 2,
        endLine: 7,
        content: [
          'graph TD',
          '  A[Open file] --> B[Scan Mermaid block]',
          '  B --> C[Render or load from cache]',
          '  C --> D[Show diagram inline]'
        ].join('\n')
      }
    ]);
  });

  it('extracts mermaid blocks from // line comments', () => {
    const scanner = new DocumentScanner();
    const text = ['// ```mermaid', '// graph TD', '//   A-->B', '// ```'].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 0,
        endLine: 3,
        content: 'graph TD\n  A-->B'
      }
    ]);
  });

  it('extracts mermaid blocks from # comments', () => {
    const scanner = new DocumentScanner();
    const text = ['# ```mermaid', '# graph LR', '#   A-->B', '# ```'].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 0,
        endLine: 3,
        content: 'graph LR\n  A-->B'
      }
    ]);
  });

  it('extracts mermaid blocks from -- comments', () => {
    const scanner = new DocumentScanner();
    const text = ['-- ```mermaid', '-- graph TD', '--   A-->B', '-- ```'].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 0,
        endLine: 3,
        content: 'graph TD\n  A-->B'
      }
    ]);
  });

  it('supports comment wrappers on same fence line', () => {
    const scanner = new DocumentScanner();
    const text = ['/* ```mermaid', ' * graph TD', ' *   A-->B', ' * ``` */'].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 0,
        endLine: 3,
        content: 'graph TD\n  A-->B'
      }
    ]);
  });

  it('extracts mermaid blocks from html comments', () => {
    const scanner = new DocumentScanner();
    const text = ['<!-- ```mermaid -->', '<!-- graph TD -->', '<!--   A-->B -->', '<!-- ``` -->'].join('\n');

    const blocks = scanner.scanText(text);

    expect(blocks).toEqual([
      {
        startLine: 0,
        endLine: 3,
        content: 'graph TD\n  A-->B'
      }
    ]);
  });
});

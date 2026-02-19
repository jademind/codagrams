/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import { describe, expect, it } from 'vitest';
import { normalizeRenderFormat } from '../../src/rendering/RenderFormat';

describe('normalizeRenderFormat', () => {
  it('keeps png when explicitly configured', () => {
    expect(normalizeRenderFormat('png')).toBe('png');
  });

  it('defaults to svg for unknown values', () => {
    expect(normalizeRenderFormat('foo')).toBe('svg');
  });

  it('defaults to svg when unset', () => {
    expect(normalizeRenderFormat(undefined)).toBe('svg');
  });
});

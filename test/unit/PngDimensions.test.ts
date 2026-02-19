/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import { describe, expect, it } from 'vitest';
import { calculatePngDimensions } from '../../src/rendering/PngDimensions';

function createPngHeader(width: number, height: number): Buffer {
  const buffer = Buffer.alloc(24);
  buffer.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

describe('calculatePngDimensions', () => {
  it('returns scaled dimensions from png width/height', () => {
    const png = createPngHeader(1400, 700);

    const result = calculatePngDimensions(png, 700);

    expect(result.widthPx).toBe(700);
    expect(result.heightPx).toBe(350);
  });

  it('returns fallback dimensions for invalid png data', () => {
    const result = calculatePngDimensions(Buffer.from('not-a-png'), 640);

    expect(result.widthPx).toBe(640);
    expect(result.heightPx).toBe(400);
  });
});

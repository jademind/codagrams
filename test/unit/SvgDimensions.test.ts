/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import { describe, expect, it } from 'vitest';
import { calculateSvgDimensions } from '../../src/rendering/SvgDimensions';

describe('calculateSvgDimensions', () => {
  it('derives height from viewBox ratio', () => {
    const svg = '<svg viewBox="0 0 100 50"></svg>';

    const dimensions = calculateSvgDimensions(svg, 600);

    expect(dimensions.widthPx).toBe(600);
    expect(dimensions.heightPx).toBe(300);
  });

  it('falls back to width/height attributes when viewBox is missing', () => {
    const svg = '<svg width="200" height="80"></svg>';

    const dimensions = calculateSvgDimensions(svg, 500);

    expect(dimensions.widthPx).toBe(500);
    expect(dimensions.heightPx).toBe(200);
  });

  it('uses default fallback height when no dimensions are available', () => {
    const svg = '<svg></svg>';

    const dimensions = calculateSvgDimensions(svg, 700);

    expect(dimensions.widthPx).toBe(700);
    expect(dimensions.heightPx).toBe(400);
  });
});

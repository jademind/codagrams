/**
 * SVG dimension helper derives display size from viewBox or explicit dimensions.
 * ```mermaid
 * flowchart LR
 *   S["SVG text"] --> V["Parse viewBox"]
 *   V -->|missing| A["Parse width/height attrs"]
 *   V --> D["Scaled dimensions"]
 *   A --> D
 * ```
 */

export interface SvgDimensions {
  /**
   * Display width in pixels.
   */
  widthPx: number;

  /**
   * Display height in pixels.
   */
  heightPx: number;
}

const VIEWBOX_PATTERN = /viewBox\s*=\s*["']([^"']+)["']/i;
const WIDTH_PATTERN = /width\s*=\s*["']([0-9.]+)(?:px)?["']/i;
const HEIGHT_PATTERN = /height\s*=\s*["']([0-9.]+)(?:px)?["']/i;

/**
 * Calculates display dimensions for SVG markup based on target width.
 *
 * @param svgContent SVG XML string.
 * @param targetWidthPx Requested display width in pixels.
 * @returns {SvgDimensions} Scaled width and height used for inline rendering.
 */
export function calculateSvgDimensions(svgContent: string, targetWidthPx = 700): SvgDimensions {
  const widthPx = Math.max(1, Math.round(targetWidthPx));
  const viewBoxMatch = svgContent.match(VIEWBOX_PATTERN);

  if (viewBoxMatch?.[1] !== undefined) {
    const parts = viewBoxMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map((value) => Number.parseFloat(value));

    if (parts.length === 4 && Number.isFinite(parts[2]) && Number.isFinite(parts[3]) && parts[2] > 0 && parts[3] > 0) {
      const ratio = parts[3] / parts[2];
      return {
        widthPx,
        heightPx: Math.max(1, Math.round(widthPx * ratio))
      };
    }
  }

  const widthMatch = svgContent.match(WIDTH_PATTERN);
  const heightMatch = svgContent.match(HEIGHT_PATTERN);

  if (widthMatch?.[1] !== undefined && heightMatch?.[1] !== undefined) {
    const originalWidth = Number.parseFloat(widthMatch[1]);
    const originalHeight = Number.parseFloat(heightMatch[1]);
    if (Number.isFinite(originalWidth) && Number.isFinite(originalHeight) && originalWidth > 0 && originalHeight > 0) {
      const ratio = originalHeight / originalWidth;
      return {
        widthPx,
        heightPx: Math.max(1, Math.round(widthPx * ratio))
      };
    }
  }

  return {
    widthPx,
    heightPx: 400
  };
}

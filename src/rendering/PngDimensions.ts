/**
 * PNG dimension helper reads the image header and scales by target width.
 * ```mermaid
 * flowchart LR
 *   P["PNG bytes"] --> H["Validate signature"]
 *   H --> R["Read width/height"]
 *   R --> S["Scale to target width"]
 *   S --> D["Display dimensions"]
 * ```
 */

import { SvgDimensions } from './SvgDimensions';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Calculates display dimensions for PNG content based on target width.
 *
 * @param pngData Raw PNG bytes.
 * @param targetWidthPx Requested display width in pixels.
 * @returns {SvgDimensions} Scaled width and height used for inline rendering.
 */
export function calculatePngDimensions(pngData: Buffer, targetWidthPx = 700): SvgDimensions {
  const widthPx = Math.max(1, Math.round(targetWidthPx));

  if (pngData.length < 24 || !pngData.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return {
      widthPx,
      heightPx: 400
    };
  }

  const originalWidth = pngData.readUInt32BE(16);
  const originalHeight = pngData.readUInt32BE(20);

  if (originalWidth <= 0 || originalHeight <= 0) {
    return {
      widthPx,
      heightPx: 400
    };
  }

  const ratio = originalHeight / originalWidth;
  return {
    widthPx,
    heightPx: Math.max(1, Math.round(widthPx * ratio))
  };
}

/**
 * RenderFormat normalizes user configuration to either SVG or PNG output.
 * ```mermaid
 * flowchart LR
 *   S["Setting value"] --> N["normalizeRenderFormat"]
 *   N --> P["png"]
 *   N --> V["svg"]
 * ```
 */

export type RenderFormat = 'svg' | 'png';

/**
 * Normalizes configuration input to a supported render format.
 *
 * @param value Raw configuration value.
 * @returns {RenderFormat} `'png'` for explicit png, otherwise `'svg'`.
 */
export function normalizeRenderFormat(value: string | undefined): RenderFormat {
  return value === 'png' ? 'png' : 'svg';
}

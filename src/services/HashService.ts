/**
 * HashService creates deterministic cache keys from config version and Mermaid content.
 * ```mermaid
 * flowchart LR
 *   V["Render config version"] --> X["sha256"]
 *   C["Mermaid content"] --> X
 *   X --> K["Stable cache key"]
 * ```
 */

import { createHash } from 'node:crypto';
import { ILogger, NoopLogger } from '../logging/Logger';

export interface IHashService {
  /**
   * Creates a deterministic hash for Mermaid content.
   *
   * @param content Mermaid block content.
   * @returns {string} SHA-256 hash string.
   */
  createHash(content: string): string;
}
export class HashService implements IHashService {
  private readonly renderConfigVersion: string;

  private readonly logger: ILogger;

  /**
   * Creates a hash service for cache-key generation.
   *
   * @param renderConfigVersion Version marker used for deterministic cache invalidation.
   * @param logger Logger implementation used for diagnostics.
   */
  public constructor(renderConfigVersion = 'v1', logger: ILogger = new NoopLogger()) {
    this.renderConfigVersion = renderConfigVersion;
    this.logger = logger;
  }

  /**
   * Creates a deterministic SHA-256 hash from config version and Mermaid content.
   *
   * @param content Mermaid block content.
   * @returns {string} SHA-256 hash string.
   */
  /// ```mermaid
  /// flowchart LR
  ///   V["Render versixxon"] --> X["sha256"]
  ///   C["Mermaid content"] --> X
  ///   X --> K["Stable  key"]
  /// ```
   public createHash(content: string): string {
    const hash = createHash('sha256')
      .update(this.renderConfigVersion)
      .update('\n')
      .update(content)
      .digest('hex');
    this.logger.debug(`HashService: created hash ${hash.slice(0, 12)}...`);
    return hash;
  }
}

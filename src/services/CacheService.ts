/**
 * CacheService stores and retrieves rendered Mermaid assets on disk.
 * ```mermaid
 * flowchart LR
 *   H["Hash"] --> P["Cache path (.svg/.png)"]
 *   P --> IO["Read/write file"]
 *   IO --> R["Reuse rendered diagram"]
 * ```
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { ILogger, NoopLogger } from '../logging/Logger';
import { RenderFormat } from '../rendering/RenderFormat';

export interface ICacheService {
  /**
   * Checks whether a cached artifact exists for the given hash.
   *
   * @param hash Cache key.
   * @returns {Promise<boolean>} `true` when the file exists, otherwise `false`.
   */
  has(hash: string): Promise<boolean>;

  /**
   * Resolves the absolute cache file path for a hash.
   *
   * @param hash Cache key.
   * @returns {string} Absolute cache file path.
   */
  getPath(hash: string): string;

  /**
   * Reads cached artifact bytes for a hash.
   *
   * @param hash Cache key.
   * @returns {Promise<Buffer | undefined>} Cached bytes or `undefined` when missing.
   */
  read(hash: string): Promise<Buffer | undefined>;

  /**
   * Writes cache content for a hash.
   *
   * @param hash Cache key.
   * @param content Serialized diagram content.
   * @returns {Promise<string>} Absolute path of the written cache file.
   */
  write(hash: string, content: Buffer | string): Promise<string>;
}

export class CacheService implements ICacheService {
  private readonly cacheDirectoryPath: string;

  private cacheDirectoryReady?: Promise<void>;

  private readonly fileExtension: RenderFormat;

  private readonly logger: ILogger;

  /**
   * Creates a file-system-backed cache service.
   *
   * @param extensionStoragePath Root extension storage path.
   * @param fileExtension Cache file extension derived from active render format.
   * @param logger Logger implementation used for diagnostics.
   */
  public constructor(extensionStoragePath: string, fileExtension: RenderFormat, logger: ILogger = new NoopLogger()) {
    this.cacheDirectoryPath = path.join(extensionStoragePath, 'cache');
    this.fileExtension = fileExtension;
    this.logger = logger;
  }

  /**
   * Checks whether a cache file exists for the provided hash.
   *
   * @param hash Cache key.
   * @returns {Promise<boolean>} `true` when present, otherwise `false`.
   */
  public async has(hash: string): Promise<boolean> {
    try {
      await fs.access(this.getPath(hash));
      this.logger.debug(`CacheService: cache hit (has) for ${hash.slice(0, 12)}...`);
      return true;
    } catch {
      this.logger.debug(`CacheService: cache miss (has) for ${hash.slice(0, 12)}...`);
      return false;
    }
  }

  /**
   * Resolves the cache path for a hash.
   *
   * @param hash Cache key.
   * @returns {string} Absolute cache file path.
   */
  public getPath(hash: string): string {
    return path.join(this.cacheDirectoryPath, `${hash}.${this.fileExtension}`);
  }

  /**
   * Reads cache content for a hash.
   *
   * @param hash Cache key.
   * @returns {Promise<Buffer | undefined>} File bytes or `undefined` when absent.
   */
  public async read(hash: string): Promise<Buffer | undefined> {
    try {
      const content = await fs.readFile(this.getPath(hash));
      this.logger.debug(`CacheService: read cache hit for ${hash.slice(0, 12)}...`);
      return content;
    } catch {
      this.logger.debug(`CacheService: read cache miss for ${hash.slice(0, 12)}...`);
      return undefined;
    }
  }

  /**
   * Writes cache content and returns the target path.
   *
   * @param hash Cache key.
   * @param content Serialized diagram content.
   * @returns {Promise<string>} Absolute path of the written cache file.
   * @throws {Error} Propagates file-system write errors.
   */
  public async write(hash: string, content: Buffer | string): Promise<string> {
    await this.ensureCacheDirectory();
    const targetPath = this.getPath(hash);
    await fs.writeFile(targetPath, content);
    this.logger.debug(`CacheService: wrote ${targetPath}`);
    return targetPath;
  }

  /**
   * Lazily creates the cache directory once per service instance.
   *
   * @returns {Promise<void>}
   * @throws {Error} Propagates directory-creation errors.
   */
  private async ensureCacheDirectory(): Promise<void> {
    if (this.cacheDirectoryReady === undefined) {
      this.logger.debug(`CacheService: ensure cache directory ${this.cacheDirectoryPath}`);
      this.cacheDirectoryReady = fs.mkdir(this.cacheDirectoryPath, { recursive: true }).then(() => undefined);
    }

    await this.cacheDirectoryReady;
  }
}

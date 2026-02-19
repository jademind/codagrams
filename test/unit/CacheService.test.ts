/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CacheService } from '../../src/services/CacheService';

describe('CacheService', () => {
  let rootPath = '';

  beforeEach(async () => {
    rootPath = await fs.mkdtemp(path.join(os.tmpdir(), 'codagrams-cache-test-'));
  });

  afterEach(async () => {
    if (rootPath !== '') {
      await fs.rm(rootPath, { recursive: true, force: true });
    }
  });

  it('uses <extensionStoragePath>/cache/<hash>.svg as target path', () => {
    const service = new CacheService(rootPath, 'svg');

    const targetPath = service.getPath('abc123');

    expect(targetPath).toBe(path.join(rootPath, 'cache', 'abc123.svg'));
  });

  it('writes and reads svg content by hash', async () => {
    const service = new CacheService(rootPath, 'svg');

    await service.write('hashA', '<svg viewBox="0 0 100 50"></svg>');

    const hasFile = await service.has('hashA');
    const content = await service.read('hashA');

    expect(hasFile).toBe(true);
    expect(content?.toString('utf8')).toBe('<svg viewBox="0 0 100 50"></svg>');
  });

  it('returns undefined for missing cache files', async () => {
    const service = new CacheService(rootPath, 'svg');

    const hasFile = await service.has('missing');
    const content = await service.read('missing');

    expect(hasFile).toBe(false);
    expect(content).toBeUndefined();
  });

  it('uses png extension when configured for png output', () => {
    const service = new CacheService(rootPath, 'png');

    const targetPath = service.getPath('abc123');

    expect(targetPath).toBe(path.join(rootPath, 'cache', 'abc123.png'));
  });
});

/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import { describe, expect, it } from 'vitest';
import { HashService } from '../../src/services/HashService';

describe('HashService', () => {
  it('creates deterministic hashes for equal input', () => {
    const service = new HashService('v1');
    const content = 'graph TD; A-->B';

    const first = service.createHash(content);
    const second = service.createHash(content);

    expect(first).toBe(second);
  });

  it('changes hash when content changes', () => {
    const service = new HashService('v1');

    const first = service.createHash('graph TD; A-->B');
    const second = service.createHash('graph TD; A-->C');

    expect(first).not.toBe(second);
  });

  it('changes hash when render config version changes', () => {
    const firstService = new HashService('v1');
    const secondService = new HashService('v2');

    const first = firstService.createHash('graph TD; A-->B');
    const second = secondService.createHash('graph TD; A-->B');

    expect(first).not.toBe(second);
  });
});

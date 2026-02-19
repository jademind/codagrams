/**
 * Vitest config scopes and executes the unit-test suite.
 * ```mermaid
 * flowchart LR
 *   C["Vitest config"] --> I["Include unit test files"]
 *   I --> R["Run test cases"]
 *   R --> O["Report pass/fail"]
 * ```
 */

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      enabled: false
    }
  }
});

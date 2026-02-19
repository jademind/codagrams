/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import * as path from 'node:path';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
  const extensionDevelopmentPath = path.resolve(__dirname, '../../..');
  const extensionTestsPath = path.resolve(__dirname, './suite/index.js');

  await runTests({
    extensionDevelopmentPath,
    extensionTestsPath,
    launchArgs: ['--disable-extensions']
  });
}

main().catch((error: unknown) => {
  console.error('Failed to run extension tests', error);
  process.exit(1);
});

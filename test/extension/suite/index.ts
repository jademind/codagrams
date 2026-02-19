/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import * as path from 'node:path';
import Mocha from 'mocha';

export function run(): Promise<void> {
  const mocha = new Mocha({
    ui: 'tdd',
    color: true,
    timeout: 10000
  });

  mocha.addFile(path.resolve(__dirname, 'smoke.test.js'));

  return new Promise((resolve, reject) => {
    mocha.run((failures) => {
      if (failures > 0) {
        reject(new Error(`${failures} extension test(s) failed.`));
        return;
      }

      resolve();
    });
  });
}

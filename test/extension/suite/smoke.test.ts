/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import * as assert from 'node:assert';
import * as vscode from 'vscode';

suite('Extension Smoke', () => {
  test('extension can activate', async () => {
    const extension =
      vscode.extensions.getExtension('codagrams.codagrams') ??
      vscode.extensions.all.find((candidate) => {
        const packageJson = candidate.packageJSON as { name?: string };
        return packageJson.name === 'codagrams';
      });

    assert.ok(extension, 'Extension not found in test host.');
    await extension?.activate();
    assert.equal(extension?.isActive, true);
  });

  test('diagram visibility commands execute', async () => {
    await vscode.commands.executeCommand('codagrams.showDiagrams');
    await vscode.commands.executeCommand('codagrams.hideDiagrams');
    await vscode.commands.executeCommand('codagrams.toggleDiagrams');
    await vscode.commands.executeCommand('codagrams.openDiagramInSplit');
  });
});

/**
 * OutputChannelLogger writes extension diagnostics into the Codagrams output channel.
 * ```mermaid
 * flowchart LR
 *   M["Runtime log call"] --> L["Format level + timestamp"]
 *   L --> O["VSCode output channel"]
 *   O --> U["User debugging view"]
 * ```
 */

import * as vscode from 'vscode';
import { ILogger } from './Logger';

export class OutputChannelLogger implements ILogger, vscode.Disposable {
  private readonly channel: vscode.OutputChannel;

  private debugEnabled: boolean;

  /**
   * Creates an output-channel logger.
   *
   * @param debugEnabled Whether debug logging should initially be enabled.
   */
  public constructor(debugEnabled: boolean) {
    this.channel = vscode.window.createOutputChannel('Codagrams');
    this.debugEnabled = debugEnabled;
  }

  /**
   * Enables or disables debug-level logging.
   *
   * @param enabled `true` to emit debug logs, otherwise `false`.
   * @returns {void}
   */
  public setDebugEnabled(enabled: boolean): void {
    this.debugEnabled = enabled;
    this.info(`Debug logging ${enabled ? 'enabled' : 'disabled'}.`);
  }

  /**
   * Brings the output channel to front.
   *
   * @param preserveFocus Whether editor focus should be preserved.
   * @returns {void}
   */
  public show(preserveFocus = true): void {
    this.channel.show(preserveFocus);
  }

  /**
   * Writes a debug-level log message when debug logging is enabled.
   *
   * @param message Human-readable diagnostic message.
   * @returns {void}
   */
  public debug(message: string): void {
    if (this.debugEnabled) {
      this.write('DEBUG', message);
    }
  }

  /**
   * Writes an info-level log message.
   *
   * @param message Human-readable status message.
   * @returns {void}
   */
  public info(message: string): void {
    this.write('INFO', message);
  }

  /**
   * Writes a warning-level log message.
   *
   * @param message Human-readable warning message.
   * @returns {void}
   */
  public warn(message: string): void {
    this.write('WARN', message);
  }

  /**
   * Writes an error-level log message.
   *
   * @param message Human-readable error message.
   * @param error Optional error object whose details are appended.
   * @returns {void}
   */
  public error(message: string, error?: unknown): void {
    const errorDetails = error instanceof Error ? ` (${error.name}: ${error.message})` : '';
    this.write('ERROR', `${message}${errorDetails}`);
  }

  /**
   * Releases the underlying VS Code output channel.
   *
   * @returns {void}
   */
  public dispose(): void {
    this.channel.dispose();
  }

  /**
   * Appends a formatted line to the output channel.
   *
   * @param level Log severity.
   * @param message Log message payload.
   * @returns {void}
   */
  private write(level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR', message: string): void {
    this.channel.appendLine(`[${new Date().toISOString()}] [${level}] ${message}`);
  }
}

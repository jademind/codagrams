/**
 * Logger contracts define structured runtime logging hooks.
 * ```mermaid
 * flowchart LR
 *   A["Caller"] --> B["ILogger"]
 *   B --> C["debug/info/warn/error"]
 *   C --> D["Concrete logger implementation"]
 * ```
 */

export interface ILogger {
  /**
   * Writes a debug-level log message.
   *
   * @param message Human-readable diagnostic message.
   * @returns {void}
   */
  debug(message: string): void;

  /**
   * Writes an info-level log message.
   *
   * @param message Human-readable status message.
   * @returns {void}
   */
  info(message: string): void;

  /**
   * Writes a warning-level log message.
   *
   * @param message Human-readable warning message.
   * @returns {void}
   */
  warn(message: string): void;

  /**
   * Writes an error-level log message.
   *
   * @param message Human-readable error message.
   * @param error Optional error object associated with the message.
   * @returns {void}
   */
  error(message: string, error?: unknown): void;
}

export class NoopLogger implements ILogger {
  /**
   * Ignores debug-level log messages.
   *
   * @param _message Ignored.
   * @returns {void}
   */
  public debug(_message: string): void {}

  /**
   * Ignores info-level log messages.
   *
   * @param _message Ignored.
   * @returns {void}
   */
  public info(_message: string): void {}

  /**
   * Ignores warning-level log messages.
   *
   * @param _message Ignored.
   * @returns {void}
   */
  public warn(_message: string): void {}

  /**
   * Ignores error-level log messages.
   *
   * @param _message Ignored.
   * @param _error Ignored.
   * @returns {void}
   */
  public error(_message: string, _error?: unknown): void {}
}

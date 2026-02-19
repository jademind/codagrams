/**
 * DebounceController keeps only the latest task per document key.
 * ```mermaid
 * flowchart LR
 *   Q["schedule(key)"] --> T["Reset timer"]
 *   T --> A["Abort running task"]
 *   A --> R["Run latest task only"]
 * ```
 */

import { ILogger, NoopLogger } from '../logging/Logger';

export type DebouncedTask = (signal: AbortSignal) => Promise<void> | void;

export interface IDebounceController {
  /**
   * Schedules a debounced task for a key.
   *
   * @param key Logical grouping key (for example a document URI).
   * @param task Task callback that can observe cancellation via abort signal.
   * @returns {void}
   */
  schedule(key: string, task: DebouncedTask): void;

  /**
   * Cancels pending or running work for a key.
   *
   * @param key Logical grouping key.
   * @returns {void}
   */
  cancel(key: string): void;

  /**
   * Cancels and clears all managed debounce jobs.
   *
   * @returns {void}
   */
  dispose(): void;
}

interface DebounceJobState {
  timer?: NodeJS.Timeout;
  runningController?: AbortController;
  latestTask?: DebouncedTask;
}

export class DebounceController implements IDebounceController {
  private readonly states = new Map<string, DebounceJobState>();

  private readonly debounceMs: number;

  private readonly onError?: (error: unknown) => void;

  private readonly logger: ILogger;

  /**
   * Creates a debounce controller.
   *
   * @param debounceMs Debounce delay in milliseconds.
   * @param onError Optional callback invoked for non-abort task errors.
   * @param logger Logger implementation used for diagnostics.
   */
  public constructor(debounceMs = 500, onError?: (error: unknown) => void, logger: ILogger = new NoopLogger()) {
    this.debounceMs = debounceMs;
    this.onError = onError;
    this.logger = logger;
  }

  /**
   * Schedules a task and keeps only the latest task per key.
   *
   * @param key Logical grouping key.
   * @param task Task callback.
   * @returns {void}
   */
  public schedule(key: string, task: DebouncedTask): void {
    this.logger.debug(`Debounce: schedule key=${key}`);
    const state = this.states.get(key) ?? {};
    state.latestTask = task;

    if (state.timer !== undefined) {
      clearTimeout(state.timer);
      state.timer = undefined;
      this.logger.debug(`Debounce: reset pending timer key=${key}`);
    }

    if (state.runningController !== undefined) {
      state.runningController.abort();
      state.runningController = undefined;
      this.logger.debug(`Debounce: aborted running task key=${key}`);
    }

    state.timer = setTimeout(() => {
      void this.executeLatestTask(key);
    }, this.debounceMs);

    this.states.set(key, state);
  }

  /**
   * Cancels pending timer and running task for a key.
   *
   * @param key Logical grouping key.
   * @returns {void}
   */
  public cancel(key: string): void {
    this.logger.debug(`Debounce: cancel key=${key}`);
    const state = this.states.get(key);
    if (state === undefined) {
      return;
    }

    if (state.timer !== undefined) {
      clearTimeout(state.timer);
    }

    if (state.runningController !== undefined) {
      state.runningController.abort();
    }

    this.states.delete(key);
  }

  /**
   * Cancels all pending and running jobs.
   *
   * @returns {void}
   */
  public dispose(): void {
    for (const key of this.states.keys()) {
      this.cancel(key);
    }
  }

  /**
   * Executes the latest queued task for the key.
   *
   * @param key Logical grouping key.
   * @returns {Promise<void>}
   */
  private async executeLatestTask(key: string): Promise<void> {
    this.logger.debug(`Debounce: execute key=${key}`);
    const state = this.states.get(key);
    if (state === undefined) {
      return;
    }

    state.timer = undefined;
    const task = state.latestTask;
    state.latestTask = undefined;

    if (task === undefined) {
      this.logger.debug(`Debounce: no task to execute key=${key}`);
      this.cleanupStateIfIdle(key, state);
      return;
    }

    const controller = new AbortController();
    state.runningController = controller;

    try {
      await Promise.resolve(task(controller.signal));
      this.logger.debug(`Debounce: task completed key=${key}`);
    } catch (error) {
      if (!this.isAbortError(error)) {
        this.logger.error(`Debounce: task failed key=${key}`, error);
        this.onError?.(error);
      } else {
        this.logger.debug(`Debounce: task aborted key=${key}`);
      }
    } finally {
      if (state.runningController === controller) {
        state.runningController = undefined;
      }
      this.cleanupStateIfIdle(key, state);
    }
  }

  /**
   * Removes idle state entries that no longer have work attached.
   *
   * @param key Logical grouping key.
   * @param state Mutable state bucket for the key.
   * @returns {void}
   */
  private cleanupStateIfIdle(key: string, state: DebounceJobState): void {
    if (state.timer === undefined && state.runningController === undefined && state.latestTask === undefined) {
      this.states.delete(key);
    }
  }

  /**
   * Checks whether an error represents an abort/cancellation.
   *
   * @param error Unknown error payload.
   * @returns {boolean} `true` for abort errors, otherwise `false`.
   */
  private isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === 'AbortError';
  }
}

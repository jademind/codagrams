/**
 * Test file validating behavior with arrange-act-assert flow.
 * ```mermaid
 * flowchart LR
 *   A["Arrange"] --> B["Act"]
 *   B --> C["Assert"]
 * ```
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { DebounceController } from '../../src/scheduling/DebounceController';

describe('DebounceController', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('executes only the latest scheduled task for a key', async () => {
    vi.useFakeTimers();
    const controller = new DebounceController(100);
    const calls: string[] = [];

    controller.schedule('doc', () => {
      calls.push('first');
    });

    controller.schedule('doc', () => {
      calls.push('second');
    });

    await vi.advanceTimersByTimeAsync(100);

    expect(calls).toEqual(['second']);

    controller.dispose();
  });

  it('aborts a running task when a newer task is scheduled', async () => {
    vi.useFakeTimers();
    const controller = new DebounceController(50);
    let aborted = false;
    const secondTask = vi.fn();

    controller.schedule('doc', async (signal) => {
      await new Promise<void>((resolve) => {
        signal.addEventListener('abort', () => {
          aborted = true;
          resolve();
        });
      });
    });

    await vi.advanceTimersByTimeAsync(50);

    controller.schedule('doc', () => {
      secondTask();
    });

    await vi.advanceTimersByTimeAsync(50);

    expect(aborted).toBe(true);
    expect(secondTask).toHaveBeenCalledTimes(1);

    controller.dispose();
  });

  it('prevents execution after cancel', async () => {
    vi.useFakeTimers();
    const controller = new DebounceController(50);
    const task = vi.fn();

    controller.schedule('doc', task);
    controller.cancel('doc');

    await vi.advanceTimersByTimeAsync(50);

    expect(task).not.toHaveBeenCalled();

    controller.dispose();
  });
});

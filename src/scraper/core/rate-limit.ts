import { sleep, withJitter } from "./context.js";

/**
 * Simple concurrency semaphore + delay/jitter between acquires.
 */
export class RateLimiter {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(
    private readonly maxConcurrency: number,
    private readonly delayMs: number,
    private readonly jitterMs: number,
  ) {}

  async schedule<T>(fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    await this.acquire(signal);
    try {
      return await fn();
    } finally {
      this.release();
    }
  }

  private acquire(signal?: AbortSignal): Promise<void> {
    if (this.active < this.maxConcurrency) {
      this.active += 1;
      return this.waitDelay(signal);
    }

    return new Promise((resolve, reject) => {
      const tryStart = () => {
        if (signal?.aborted) {
          reject(new Error("Aborted"));
          return;
        }
        this.active += 1;
        void this.waitDelay(signal).then(resolve).catch(reject);
      };

      this.queue.push(tryStart);

      if (signal) {
        signal.addEventListener(
          "abort",
          () => {
            const idx = this.queue.indexOf(tryStart);
            if (idx >= 0) this.queue.splice(idx, 1);
            reject(new Error("Aborted"));
          },
          { once: true },
        );
      }
    });
  }

  private release(): void {
    this.active = Math.max(0, this.active - 1);
    const next = this.queue.shift();
    if (next) next();
  }

  private async waitDelay(signal?: AbortSignal): Promise<void> {
    const ms = withJitter(this.delayMs, this.jitterMs);
    await sleep(ms, signal);
  }
}

/** Pure helper for tests: clamp concurrency and compute delay bounds. */
export function computeDelayBounds(delayMs: number, jitterMs: number): { min: number; max: number } {
  return {
    min: delayMs,
    max: delayMs + Math.max(0, jitterMs),
  };
}

export function clampConcurrency(value: number, min = 1, max = 10): number {
  return Math.min(max, Math.max(min, Math.floor(value)));
}

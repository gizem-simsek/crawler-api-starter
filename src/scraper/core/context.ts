import type { Logger } from "pino";

export interface ScrapeContext {
  userAgent: string;
  delayMs: number;
  jitterMs: number;
  maxConcurrency: number;
  timeoutMs: number;
  maxRetries: number;
  logger: Logger;
  /** When true, adapters may use network; fixtures remain the default. */
  live?: boolean;
  signal?: AbortSignal;
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("Aborted"));
    };

    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        reject(new Error("Aborted"));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

export function withJitter(baseMs: number, jitterMs: number): number {
  if (jitterMs <= 0) return baseMs;
  return baseMs + Math.floor(Math.random() * (jitterMs + 1));
}

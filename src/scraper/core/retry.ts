import { RateLimitError, ScrapeError } from "./errors.js";
import { sleep } from "./context.js";

export interface RetryOptions {
  maxRetries: number;
  signal?: AbortSignal;
  baseDelayMs?: number;
}

function isRetryable(error: unknown): boolean {
  if (error instanceof RateLimitError) return true;
  if (error instanceof ScrapeError) return error.retryable;
  return false;
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const baseDelayMs = options.baseDelayMs ?? 500;
  let lastError: unknown;

  for (let attempt = 0; attempt <= options.maxRetries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= options.maxRetries || !isRetryable(error)) {
        throw error;
      }

      let waitMs = baseDelayMs * 2 ** attempt;
      if (error instanceof RateLimitError && error.retryAfterMs) {
        waitMs = Math.max(waitMs, error.retryAfterMs);
      }

      await sleep(waitMs, options.signal);
    }
  }

  throw lastError;
}

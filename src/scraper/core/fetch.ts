import { request } from "undici";
import type { ScrapeContext } from "./context.js";
import { RateLimitError, ScrapeError } from "./errors.js";
import { withRetry } from "./retry.js";

export interface FetchHtmlOptions {
  url: string;
  ctx: ScrapeContext;
  headers?: Record<string, string>;
}

function parseRetryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const asInt = Number(header);
  if (!Number.isNaN(asInt)) return asInt * 1000;
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  return undefined;
}

export async function fetchHtml({ url, ctx, headers }: FetchHtmlOptions): Promise<string> {
  return withRetry(
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), ctx.timeoutMs);

      const onAbort = () => controller.abort();
      ctx.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await request(url, {
          method: "GET",
          headers: {
            "user-agent": ctx.userAgent,
            accept: "text/html,application/xhtml+xml",
            ...headers,
          },
          signal: controller.signal,
          // Follow redirects (undici Dispatcher option via opaque cast for version drift)
          ...({ maxRedirections: 5 } as Record<string, unknown>),
        });

        const statusCode = response.statusCode;
        const bodyText = await response.body.text();

        if (statusCode === 429) {
          const retryAfter = parseRetryAfterMs(
            typeof response.headers["retry-after"] === "string"
              ? response.headers["retry-after"]
              : null,
          );
          throw new RateLimitError(`Rate limited fetching ${url}`, {
            url,
            statusCode,
            retryAfterMs: retryAfter,
          });
        }

        if (statusCode >= 500) {
          throw new ScrapeError(`Server error ${statusCode} fetching ${url}`, {
            url,
            statusCode,
            retryable: true,
          });
        }

        if (statusCode >= 400) {
          throw new ScrapeError(`HTTP ${statusCode} fetching ${url}`, {
            url,
            statusCode,
            retryable: false,
          });
        }

        return bodyText;
      } catch (error) {
        if (error instanceof ScrapeError || error instanceof RateLimitError) {
          throw error;
        }

        const message = error instanceof Error ? error.message : String(error);
        const aborted = message.toLowerCase().includes("abort");
        throw new ScrapeError(`Network error fetching ${url}: ${message}`, {
          url,
          retryable: !aborted,
          cause: error,
        });
      } finally {
        clearTimeout(timeout);
        ctx.signal?.removeEventListener("abort", onAbort);
      }
    },
    { maxRetries: ctx.maxRetries, signal: ctx.signal },
  );
}

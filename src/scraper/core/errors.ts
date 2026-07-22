export class ScrapeError extends Error {
  readonly statusCode?: number;
  readonly url?: string;
  readonly retryable: boolean;

  constructor(
    message: string,
    options?: { statusCode?: number; url?: string; retryable?: boolean; cause?: unknown },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "ScrapeError";
    this.statusCode = options?.statusCode;
    this.url = options?.url;
    this.retryable = options?.retryable ?? false;
  }
}

export class ParseError extends Error {
  readonly url?: string;

  constructor(message: string, options?: { url?: string; cause?: unknown }) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "ParseError";
    this.url = options?.url;
  }
}

export class RateLimitError extends ScrapeError {
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    options?: { statusCode?: number; url?: string; retryAfterMs?: number; cause?: unknown },
  ) {
    super(message, {
      statusCode: options?.statusCode ?? 429,
      url: options?.url,
      retryable: true,
      cause: options?.cause,
    });
    this.name = "RateLimitError";
    this.retryAfterMs = options?.retryAfterMs;
  }
}

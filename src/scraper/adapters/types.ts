import type { ScrapeContext } from "../core/context.js";

export interface ListRef {
  /** Stable natural key used for upserts (external_key). */
  externalKey: string;
  /** Locator the adapter needs to fetch detail (URL, path, or fixture id). */
  href: string;
}

export interface ListResult {
  refs: ListRef[];
  /** Optional pagination / crawl diagnostics. */
  meta?: Record<string, unknown>;
}

/**
 * Site-specific scraper adapter.
 * Implement list → detail → normalize; register in adapters/registry.ts.
 */
export interface SiteAdapter<TRaw, TNormalized> {
  id: string;
  list(ctx: ScrapeContext): Promise<ListResult>;
  detail(ctx: ScrapeContext, ref: ListRef): Promise<TRaw>;
  normalize(raw: TRaw): TNormalized;
}

export interface NormalizedItem {
  externalKey: string;
  title: string;
  status: string;
  summary?: string;
  payload: Record<string, unknown>;
  sourceUrl?: string;
  rawHash?: string;
  scrapeMeta?: Record<string, unknown>;
}

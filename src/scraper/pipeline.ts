import type { Prisma } from "@prisma/client";
import { prisma } from "../db/client.js";
import { logger } from "../lib/logger.js";
import { env } from "../config/env.js";
import type { ScrapeContext } from "./core/context.js";
import { RateLimiter } from "./core/rate-limit.js";
import { getAdapter } from "./adapters/registry.js";
import type { NormalizedItem } from "./adapters/types.js";

export interface PipelineCounts {
  listed: number;
  upserted: number;
  failed: number;
}

export interface PipelineResult {
  counts: PipelineCounts;
  errorSummary?: string;
}

function buildScrapeContext(signal?: AbortSignal): ScrapeContext {
  return {
    userAgent: env.CRAWL_USER_AGENT,
    delayMs: env.CRAWL_DELAY_MS,
    jitterMs: env.CRAWL_JITTER_MS,
    maxConcurrency: env.CRAWL_MAX_CONCURRENCY,
    timeoutMs: env.CRAWL_TIMEOUT_MS,
    maxRetries: env.CRAWL_MAX_RETRIES,
    logger,
    live: env.DEMO_LIVE,
    signal,
  };
}

async function upsertNormalized(adapterId: string, item: NormalizedItem): Promise<void> {
  const now = new Date();
  await prisma.item.upsert({
    where: { externalKey: item.externalKey },
    create: {
      externalKey: item.externalKey,
      title: item.title,
      status: item.status,
      summary: item.summary ?? null,
      payload: item.payload as Prisma.InputJsonValue,
      collectedAt: now,
      sourceUrl: item.sourceUrl ?? null,
      rawHash: item.rawHash ?? null,
      adapterId,
      scrapeMeta: (item.scrapeMeta ?? undefined) as Prisma.InputJsonValue | undefined,
    },
    update: {
      title: item.title,
      status: item.status,
      summary: item.summary ?? null,
      payload: item.payload as Prisma.InputJsonValue,
      collectedAt: now,
      sourceUrl: item.sourceUrl ?? null,
      rawHash: item.rawHash ?? null,
      adapterId,
      scrapeMeta: (item.scrapeMeta ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}

/**
 * list → detail (rate-limited) → normalize → upsert by externalKey.
 */
export async function runCrawlPipeline(
  adapterId: string,
  signal?: AbortSignal,
): Promise<PipelineResult> {
  const adapter = getAdapter(adapterId);
  const ctx = buildScrapeContext(signal);
  const limiter = new RateLimiter(ctx.maxConcurrency, ctx.delayMs, ctx.jitterMs);

  const counts: PipelineCounts = { listed: 0, upserted: 0, failed: 0 };
  const errors: string[] = [];

  ctx.logger.info({ adapterId }, "pipeline started");

  const listResult = await adapter.list(ctx);
  counts.listed = listResult.refs.length;

  await Promise.all(
    listResult.refs.map((ref) =>
      limiter.schedule(async () => {
        try {
          const raw = await adapter.detail(ctx, ref);
          const normalized = adapter.normalize(raw);
          await upsertNormalized(adapterId, normalized);
          counts.upserted += 1;
        } catch (error) {
          counts.failed += 1;
          const message = error instanceof Error ? error.message : String(error);
          errors.push(`${ref.externalKey}: ${message}`);
          ctx.logger.warn({ err: error, ref }, "detail/upsert failed");
        }
      }, signal),
    ),
  );

  const errorSummary = errors.length > 0 ? errors.slice(0, 20).join("; ") : undefined;
  ctx.logger.info({ adapterId, counts }, "pipeline finished");

  return { counts, errorSummary };
}

import type { CrawlJob, Item } from "@prisma/client";
import type { PublicItemDto } from "../contracts/item.dto.js";
import type { PublicJobDto } from "../contracts/job.dto.js";

type ItemRecord = Item;

/**
 * Maps an internal Item row to the public API DTO.
 * Strips sourceUrl, rawHash, adapterId, scrapeMeta.
 */
export function toPublicItem(item: ItemRecord): PublicItemDto {
  return {
    id: item.id,
    externalKey: item.externalKey,
    title: item.title,
    status: item.status,
    summary: item.summary,
    payload:
      item.payload && typeof item.payload === "object" && !Array.isArray(item.payload)
        ? (item.payload as Record<string, unknown>)
        : {},
    collectedAt: item.collectedAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export function toPublicJob(job: CrawlJob): PublicJobDto {
  const counts =
    job.counts && typeof job.counts === "object" && !Array.isArray(job.counts)
      ? (job.counts as { listed?: number; upserted?: number; failed?: number })
      : null;

  return {
    id: job.id,
    adapterId: job.adapterId,
    status: job.status as PublicJobDto["status"],
    startedAt: job.startedAt?.toISOString() ?? null,
    finishedAt: job.finishedAt?.toISOString() ?? null,
    counts,
    errorSummary: job.errorSummary,
    createdAt: job.createdAt.toISOString(),
  };
}

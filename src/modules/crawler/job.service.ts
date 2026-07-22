import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/client.js";
import { NotFoundError } from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";
import { getAdapter } from "../../scraper/adapters/registry.js";
import { runCrawlPipeline } from "../../scraper/pipeline.js";
import { toPublicJob } from "../../services/scrub-or-map.js";

const inFlight = new Map<string, Promise<void>>();

export function getInFlightJobCount(): number {
  return inFlight.size;
}

export async function createAndStartJob(adapterId: string) {
  getAdapter(adapterId);

  const job = await prisma.crawlJob.create({
    data: {
      adapterId,
      status: "pending",
    },
  });

  const run = executeJob(job.id, adapterId).finally(() => {
    inFlight.delete(job.id);
  });
  inFlight.set(job.id, run);

  return toPublicJob(job);
}

async function executeJob(jobId: string, adapterId: string): Promise<void> {
  await prisma.crawlJob.update({
    where: { id: jobId },
    data: {
      status: "running",
      startedAt: new Date(),
    },
  });

  try {
    const result = await runCrawlPipeline(adapterId);
    await prisma.crawlJob.update({
      where: { id: jobId },
      data: {
        status: result.counts.failed > 0 && result.counts.upserted === 0 ? "failed" : "completed",
        finishedAt: new Date(),
        counts: result.counts as unknown as Prisma.InputJsonValue,
        errorSummary: result.errorSummary ?? null,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error({ err: error, jobId, adapterId }, "crawl job failed");
    await prisma.crawlJob.update({
      where: { id: jobId },
      data: {
        status: "failed",
        finishedAt: new Date(),
        errorSummary: message,
      },
    });
  }
}

export async function getJobById(jobId: string) {
  const job = await prisma.crawlJob.findUnique({ where: { id: jobId } });
  if (!job) throw new NotFoundError(`Job not found: ${jobId}`);
  return toPublicJob(job);
}

export async function waitForInFlightJobs(timeoutMs: number): Promise<void> {
  if (inFlight.size === 0) return;

  const pending = Promise.allSettled([...inFlight.values()]);
  await Promise.race([
    pending,
    new Promise<void>((resolve) => {
      setTimeout(resolve, timeoutMs);
    }),
  ]);
}

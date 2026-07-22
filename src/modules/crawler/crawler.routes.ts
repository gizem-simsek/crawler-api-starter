import type { FastifyPluginAsync, FastifyRequest } from "fastify";
import { syncBodySchema } from "../../contracts/job.dto.js";
import { env } from "../../config/env.js";
import { UnauthorizedError } from "../../lib/errors.js";
import { createAndStartJob, getJobById } from "./job.service.js";

function extractCrawlSecret(request: FastifyRequest): string | undefined {
  const header = request.headers["x-crawl-secret"];
  if (typeof header === "string" && header.length > 0) return header;

  const auth = request.headers.authorization;
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }

  return undefined;
}

function assertCrawlSecret(request: FastifyRequest): void {
  const secret = extractCrawlSecret(request);
  if (!secret || secret !== env.CRAWL_SECRET) {
    throw new UnauthorizedError("Invalid or missing crawl secret");
  }
}

export const crawlerRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { jobId: string } }>("/api/v1/jobs/:jobId", async (request) =>
    getJobById(request.params.jobId),
  );

  app.post("/api/v1/crawler/sync", async (request, reply) => {
    assertCrawlSecret(request);
    const body = syncBodySchema.parse(request.body ?? {});
    const job = await createAndStartJob(body.adapterId);
    return reply.code(202).send({
      jobId: job.id,
      status: job.status,
      adapterId: job.adapterId,
      message: "Crawl started asynchronously. Poll GET /api/v1/jobs/:jobId for status.",
    });
  });
};

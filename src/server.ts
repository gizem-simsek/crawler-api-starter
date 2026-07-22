import { buildApp } from "./app.js";
import { env } from "./config/env.js";
import { disconnectDb } from "./db/client.js";
import { startCron, stopCron } from "./jobs/cron.js";
import { logger } from "./lib/logger.js";
import { getInFlightJobCount, waitForInFlightJobs } from "./modules/crawler/job.service.js";

async function main(): Promise<void> {
  const app = await buildApp();

  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "shutting down");

    stopCron();

    const inFlight = getInFlightJobCount();
    if (inFlight > 0) {
      logger.info({ inFlight }, "waiting for in-flight crawl jobs");
      await waitForInFlightJobs(30_000);
    }

    try {
      await app.close();
    } catch (error) {
      logger.error({ err: error }, "error closing http server");
    }

    await disconnectDb();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  await app.listen({ port: env.PORT, host: "0.0.0.0" });
  startCron();
  logger.info({ port: env.PORT }, "server listening");
}

main().catch((error: unknown) => {
  logger.fatal({ err: error }, "failed to start");
  process.exit(1);
});

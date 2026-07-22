import cron, { type ScheduledTask } from "node-cron";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { createAndStartJob } from "../modules/crawler/job.service.js";

let task: ScheduledTask | null = null;

export function startCron(): void {
  if (!env.CRON_ENABLED || env.CRAWL_INTERVAL_HOURS <= 0) {
    logger.info("cron disabled");
    return;
  }

  const hours = Math.max(1, Math.floor(env.CRAWL_INTERVAL_HOURS));
  const expression = `0 */${hours} * * *`;

  task = cron.schedule(expression, () => {
    logger.info({ hours }, "cron triggering crawl");
    void createAndStartJob("demo").catch((error: unknown) => {
      logger.error({ err: error }, "cron crawl failed to start");
    });
  });

  logger.info({ expression }, "cron scheduled");
}

export function stopCron(): void {
  if (task) {
    void task.stop();
    task = null;
    logger.info("cron stopped");
  }
}

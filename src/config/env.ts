import { config as loadDotenv } from "dotenv";
import { z } from "zod";

loadDotenv();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1),
  CRAWL_SECRET: z.string().min(8),
  CRON_ENABLED: z
    .string()
    .optional()
    .transform((v) => v !== "false" && v !== "0"),
  CRAWL_INTERVAL_HOURS: z.coerce.number().nonnegative().default(6),
  CRAWL_DELAY_MS: z.coerce.number().int().nonnegative().default(1000),
  CRAWL_JITTER_MS: z.coerce.number().int().nonnegative().default(250),
  CRAWL_MAX_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),
  CRAWL_USER_AGENT: z
    .string()
    .default("crawler-api-starter/0.1 (+http://localhost)"),
  CRAWL_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  CRAWL_MAX_RETRIES: z.coerce.number().int().nonnegative().default(3),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  DEMO_LIVE: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
});

export type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${details}`);
  }
  return result.data;
}

export const env = parseEnv();

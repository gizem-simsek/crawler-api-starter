import { z } from "zod";

export const jobStatusSchema = z.enum(["pending", "running", "completed", "failed"]);

export const publicJobSchema = z.object({
  id: z.string(),
  adapterId: z.string(),
  status: jobStatusSchema,
  startedAt: z.string().datetime().nullable(),
  finishedAt: z.string().datetime().nullable(),
  counts: z
    .object({
      listed: z.number().optional(),
      upserted: z.number().optional(),
      failed: z.number().optional(),
    })
    .nullable()
    .optional(),
  errorSummary: z.string().nullable().optional(),
  createdAt: z.string().datetime(),
});

export type PublicJobDto = z.infer<typeof publicJobSchema>;

export const syncBodySchema = z.object({
  adapterId: z.string().min(1).default("demo"),
});

export type SyncBody = z.infer<typeof syncBodySchema>;

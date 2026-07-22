import { z } from "zod";

export const publicItemSchema = z.object({
  id: z.string(),
  externalKey: z.string(),
  title: z.string(),
  status: z.string(),
  summary: z.string().nullable().optional(),
  payload: z.record(z.unknown()),
  collectedAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type PublicItemDto = z.infer<typeof publicItemSchema>;

export const itemListQuerySchema = z.object({
  status: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(["collectedAt", "updatedAt", "title", "externalKey"]).default("collectedAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type ItemListQuery = z.infer<typeof itemListQuerySchema>;

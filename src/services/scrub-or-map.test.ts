import { describe, expect, it } from "vitest";
import type { Item } from "@prisma/client";
import { toPublicItem } from "./scrub-or-map.js";

function makeItem(overrides: Partial<Item> = {}): Item {
  const now = new Date("2026-01-15T12:00:00.000Z");
  return {
    id: "clx123",
    externalKey: "demo-alpha",
    title: "Alpha Widget",
    status: "active",
    summary: "A sample",
    payload: { sku: "ALPHA-001", category: "widgets" },
    collectedAt: now,
    updatedAt: now,
    sourceUrl: "fixture://demo/detail-1.html",
    rawHash: "abc123",
    adapterId: "demo",
    scrapeMeta: { htmlBytes: 100 },
    ...overrides,
  };
}

describe("toPublicItem", () => {
  it("maps public fields and strips internal scrape fields", () => {
    const dto = toPublicItem(makeItem());

    expect(dto).toEqual({
      id: "clx123",
      externalKey: "demo-alpha",
      title: "Alpha Widget",
      status: "active",
      summary: "A sample",
      payload: { sku: "ALPHA-001", category: "widgets" },
      collectedAt: "2026-01-15T12:00:00.000Z",
      updatedAt: "2026-01-15T12:00:00.000Z",
    });

    expect(dto).not.toHaveProperty("sourceUrl");
    expect(dto).not.toHaveProperty("rawHash");
    expect(dto).not.toHaveProperty("adapterId");
    expect(dto).not.toHaveProperty("scrapeMeta");
  });
});

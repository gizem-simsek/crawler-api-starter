import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  demoAdapter,
  parseDemoDetailHtml,
  parseDemoListHtml,
} from "../adapters/demo.adapter.js";
import type { ScrapeContext } from "./context.js";
import { logger } from "../../lib/logger.js";

const fixturesDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../fixtures/demo",
);

describe("demo adapter fixtures", () => {
  it("parses list HTML into refs", async () => {
    const html = await readFile(path.join(fixturesDir, "list.html"), "utf8");
    const refs = parseDemoListHtml(html);
    expect(refs).toEqual([
      { externalKey: "demo-alpha", href: "detail-1.html" },
      { externalKey: "demo-beta", href: "detail-2.html" },
    ]);
  });

  it("parses detail HTML and normalizes", async () => {
    const html = await readFile(path.join(fixturesDir, "detail-1.html"), "utf8");
    const raw = parseDemoDetailHtml(html);
    const normalized = demoAdapter.normalize(raw);

    expect(normalized.externalKey).toBe("demo-alpha");
    expect(normalized.title).toBe("Alpha Widget");
    expect(normalized.status).toBe("active");
    expect(normalized.payload).toEqual({ sku: "ALPHA-001", category: "widgets" });
    expect(normalized.rawHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("list → detail → normalize via adapter with fixtures", async () => {
    const ctx: ScrapeContext = {
      userAgent: "test",
      delayMs: 0,
      jitterMs: 0,
      maxConcurrency: 1,
      timeoutMs: 5000,
      maxRetries: 0,
      logger,
      live: false,
    };

    const list = await demoAdapter.list(ctx);
    expect(list.refs).toHaveLength(2);

    const raw = await demoAdapter.detail(ctx, list.refs[0]!);
    const item = demoAdapter.normalize(raw);
    expect(item.externalKey).toBe("demo-alpha");
  });
});

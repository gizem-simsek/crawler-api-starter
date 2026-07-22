import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import type { ScrapeContext } from "../core/context.js";
import { ParseError } from "../core/errors.js";
import { fetchHtml } from "../core/fetch.js";
import type { ListRef, ListResult, NormalizedItem, SiteAdapter } from "./types.js";

const FIXTURES_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../fixtures/demo",
);

export interface DemoRawDetail {
  externalKey: string;
  title: string;
  status: string;
  summary: string;
  sku: string;
  category: string;
  sourceUrl: string;
  html: string;
}

async function loadHtml(ctx: ScrapeContext, href: string): Promise<{ html: string; sourceUrl: string }> {
  if (ctx.live) {
    const sourceUrl = href.startsWith("http") ? href : `https://example.com/${href}`;
    const html = await fetchHtml({ url: sourceUrl, ctx });
    return { html, sourceUrl };
  }

  const fileName = href.replace(/^\.\//, "").split("/").pop() ?? href;
  const filePath = path.join(FIXTURES_DIR, fileName);
  try {
    const html = await readFile(filePath, "utf8");
    return { html, sourceUrl: `fixture://demo/${fileName}` };
  } catch (error) {
    throw new ParseError(`Failed to read fixture ${fileName}`, {
      url: filePath,
      cause: error,
    });
  }
}

function parseList(html: string, sourceUrl: string): ListRef[] {
  const $ = cheerio.load(html);
  const refs: ListRef[] = [];

  $(".item-link").each((_, el) => {
    const href = $(el).attr("href");
    const externalKey = $(el).attr("data-key") ?? $(el).text().trim().toLowerCase().replace(/\s+/g, "-");
    if (!href || !externalKey) return;
    refs.push({ externalKey, href });
  });

  if (refs.length === 0) {
    throw new ParseError("No item links found in list HTML", { url: sourceUrl });
  }

  return refs;
}

function parseDetail(html: string, sourceUrl: string, fallbackKey?: string): DemoRawDetail {
  const $ = cheerio.load(html);
  const root = $(".item-detail").first();
  if (root.length === 0) {
    throw new ParseError("Missing .item-detail in detail HTML", { url: sourceUrl });
  }

  const externalKey = root.attr("data-key") ?? fallbackKey;
  const title = root.find(".title").first().text().trim();
  const status = root.attr("data-status") ?? "unknown";
  const summary = root.find(".summary").first().text().trim();
  const sku = root.find(".sku").first().text().trim();
  const category = root.find(".category").first().text().trim();

  if (!externalKey || !title) {
    throw new ParseError("Detail HTML missing required fields", { url: sourceUrl });
  }

  return {
    externalKey,
    title,
    status,
    summary,
    sku,
    category,
    sourceUrl,
    html,
  };
}

export const demoAdapter: SiteAdapter<DemoRawDetail, NormalizedItem> = {
  id: "demo",

  async list(ctx: ScrapeContext): Promise<ListResult> {
    const { html, sourceUrl } = await loadHtml(ctx, "list.html");
    const refs = parseList(html, sourceUrl);
    return { refs, meta: { sourceUrl, fixture: !ctx.live } };
  },

  async detail(ctx: ScrapeContext, ref: ListRef): Promise<DemoRawDetail> {
    const { html, sourceUrl } = await loadHtml(ctx, ref.href);
    return parseDetail(html, sourceUrl, ref.externalKey);
  },

  normalize(raw: DemoRawDetail): NormalizedItem {
    const rawHash = createHash("sha256").update(raw.html).digest("hex");
    return {
      externalKey: raw.externalKey,
      title: raw.title,
      status: raw.status,
      summary: raw.summary || undefined,
      payload: {
        sku: raw.sku,
        category: raw.category,
      },
      sourceUrl: raw.sourceUrl,
      rawHash,
      scrapeMeta: {
        adapter: "demo",
        htmlBytes: Buffer.byteLength(raw.html, "utf8"),
      },
    };
  },
};

/** Exported for unit tests without network/fs indirection. */
export function parseDemoListHtml(html: string): ListRef[] {
  return parseList(html, "test://list");
}

export function parseDemoDetailHtml(html: string): DemoRawDetail {
  return parseDetail(html, "test://detail");
}

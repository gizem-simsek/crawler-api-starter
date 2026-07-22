# AGENTS.md — architecture rules for this starter

This repo is a **reusable crawler API boilerplate**, not a product and not a Next.js app.

## Hard rules

1. **No frontend / React / Next.js** in this package.
2. **No barrel `index.ts` / `index.tsx` files.** Import modules by direct path (e.g. `../services/scrub-or-map.js`).
3. **No site-specific commercial scrapers** in the template. Keep the demo adapter fixture-backed. Product work (e.g. a real target site) belongs in a **copy** of this starter, not in the template itself.
4. **Public DTO boundary is mandatory.** List/detail HTTP responses must go through `src/services/scrub-or-map.ts`. Never leak `sourceUrl`, `rawHash`, `adapterId`, or `scrapeMeta` on public GET by default.
5. **Do not frame “stripping attribution” as legal protection.** The mapper is an API hygiene layer (internal vs public fields), not a compliance claim.
6. **Auth is a shared crawl secret only** — no users, OAuth, or sessions.
7. **Crawl sync is async:** `POST /api/v1/crawler/sync` returns `202` + `jobId`; do not block the HTTP request on long crawls.

## Fetching strategy (cheerio vs Playwright)

This starter’s supported path is **HTTP fetch + cheerio**. Playwright is **not** part of v1.

### Use undici + cheerio (default)

Use this when the data you need is available as HTML (or HTML fragments) over HTTP:

- Server-rendered pages where “View Source” already contains the items
- “Load more” / pagination that loads via XHR and returns HTML or JSON (common on WordPress: `admin-ajax.php`)
- Detail pages that are normal HTML documents

In those cases, implement `list()` / `detail()` with `fetchHtml` (or a direct undici call to the AJAX URL) and parse with cheerio. Prefer calling the same AJAX endpoint the browser uses instead of automating clicks.

### Do not use Playwright in this template (v1)

Playwright runs a real browser. It is slower, heavier on RAM, and harder to operate in production. **Do not add Playwright to this boilerplate** for v1.

Only consider Playwright later (in a **product** fork, as an optional adapter) if:

- The page shell is empty until client-side JavaScript runs, **and**
- There is no usable XHR/API you can call directly, **and**
- Cheerio on the first HTML response consistently returns nothing useful

If DevTools → Network already shows the list/detail payload as an HTTP request, stick with undici + cheerio. That is the intended model for this starter.

## Where to change things

| Goal | Place |
|------|--------|
| New site scrape logic | `src/scraper/adapters/<name>.adapter.ts` + register in `registry.ts` |
| Fetch/retry/rate-limit | `src/scraper/core/` |
| Upsert / job orchestration | `src/scraper/pipeline.ts`, `src/modules/crawler/job.service.ts` |
| Public JSON shape | `src/contracts/*.dto.ts` + `src/services/scrub-or-map.ts` |
| REST routes | `src/modules/**/**.routes.ts` |
| Env / config | `src/config/env.ts`, `.env.example` |
| Schema | `prisma/schema.prisma` |

## Adapter contract

```ts
interface SiteAdapter<TRaw, TNormalized> {
  id: string;
  list(ctx: ScrapeContext): Promise<ListResult>;
  detail(ctx: ScrapeContext, ref: ListRef): Promise<TRaw>;
  normalize(raw: TRaw): TNormalized;
}
```

- `externalKey` must be a **stable natural key** for idempotent upserts.
- Prefer fixtures under `fixtures/` for tests and for the default demo path.
- Live network for the demo adapter only behind `DEMO_LIVE=true` (default off).
- For AJAX-backed lists: `list()` may page an XHR/API endpoint and cheerio-parse HTML fragments; `detail()` still fetches each item’s detail URL (or API) as needed.

## Database

- Local/dev: **SQLite** via Prisma (`DATABASE_URL=file:./dev.db`).
- Prod (Railway / Render / Fly): **Postgres** — change Prisma `provider` to `postgresql` and set `DATABASE_URL`.
- Do not use SQLite on ephemeral/multi-instance hosts.

## Quality bar before merge

- `pnpm test`, `pnpm lint`, `pnpm build` green
- No secrets committed (`.env` is gitignored; ship `.env.example` only)
- New adapters include at least one fixture-based unit test when feasible

## Out of scope (v1)

These are fine to add later in a product fork without rewriting the core pipeline:

- Playwright / browser automation adapters
- OpenAPI export
- A separate published `@you/contracts` package
- BullMQ / Redis job queues

# Crawler API Starter

Reusable **Node.js / TypeScript** backend boilerplate for data-collection APIs.

Clone → plug in a site-specific scraper adapter → get a working **crawl → store → REST** pipeline with production-minded defaults.

This is **not** a product, monorepo, or Next.js app. There is no user auth product — only a shared secret for crawl triggers.

## Stack

- Node **22.x**, TypeScript (strict), **pnpm**
- **Fastify** HTTP API
- **Zod** for env, query params, and public DTOs
- **Prisma** + **SQLite** (local) / **Postgres** (Railway, Render, etc.)
- **undici** + **cheerio** for fetch/parse
- **node-cron** in-process jobs + manual sync endpoint
- **pino** structured logs
- **Vitest** unit tests

## Quick start

```bash
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev
```

Server listens on `http://localhost:3001` (or `PORT`).

### Smoke the demo pipeline

```bash
# Trigger async crawl (fixture-backed demo adapter)
curl -s -X POST http://localhost:3001/api/v1/crawler/sync \
  -H "Authorization: Bearer dev-crawl-secret-change-me" \
  -H "Content-Type: application/json" \
  -d '{"adapterId":"demo"}'

# Poll job (use jobId from response)
curl -s http://localhost:3001/api/v1/jobs/<jobId>

# List public items (internal scrape fields stripped)
curl -s http://localhost:3001/api/v1/items
```

Also: `pnpm test`, `pnpm lint`, `pnpm build`.

## API

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | — | Liveness |
| `GET` | `/api/v1/items` | — | List items (`status`, `page`, `pageSize`, `sort`, `order`) |
| `GET` | `/api/v1/items/:externalKey` | — | Item detail (public DTO) |
| `GET` | `/api/v1/jobs/:jobId` | — | Crawl job status |
| `POST` | `/api/v1/crawler/sync` | Bearer `CRAWL_SECRET` or `x-crawl-secret` | Start crawl → **202** + `jobId` |

Sync is **async**: the HTTP handler creates a job and returns immediately. Poll `/api/v1/jobs/:jobId`. Long crawls never block the request thread.

Public item JSON never includes `sourceUrl`, `rawHash`, `adapterId`, or `scrapeMeta` by default. Mapping lives in `src/services/scrub-or-map.ts`.

## Scrape model (v1)

**Supported path: undici + cheerio.** Playwright is not included and should not be added to this template for v1.

| What the site does | What the adapter should do |
|--------------------|----------------------------|
| Items present in the first HTML response | `fetchHtml` + cheerio selectors |
| “Load more” / pagination via XHR (HTML or JSON) | Call that endpoint in a loop (e.g. WordPress `admin-ajax.php`), parse with cheerio |
| Empty shell until heavy client JS, with no usable API in Network | Out of scope here — optional Playwright adapter only in a product fork later |

If DevTools → Network already shows the same data as an HTTP request, call that request. Do not automate a browser to click “load more.”

## Add a new site

1. **Copy this repo** into a product project (keep the starter free of commercial site scrapers).
2. **Implement an adapter** under `src/scraper/adapters/` implementing `SiteAdapter`:
   - `list(ctx)` → refs with stable `externalKey` (may page AJAX)
   - `detail(ctx, ref)` → raw parsed shape
   - `normalize(raw)` → `NormalizedItem`
3. **Register** it in `src/scraper/adapters/registry.ts`.
4. **Trigger** with `POST /api/v1/crawler/sync` and `{ "adapterId": "your-id" }`.

Use fixture HTML under `fixtures/` for tests so CI never depends on a live third-party site. Optional live mode for the demo adapter is behind `DEMO_LIVE=true` (default off).

## Configuration

See [`.env.example`](.env.example) for every variable. Important ones:

| Variable | Notes |
|----------|--------|
| `DATABASE_URL` | SQLite `file:./dev.db` locally; Postgres URL in prod |
| `CRAWL_SECRET` | Required for sync; min 8 chars |
| `CRON_ENABLED` / `CRAWL_INTERVAL_HOURS` | Set hours to `0` or `CRON_ENABLED=false` to disable |
| `CRAWL_DELAY_MS` / `CRAWL_JITTER_MS` / `CRAWL_MAX_CONCURRENCY` | Politeness controls |

## Deploy

**Prefer a long-lived process + Postgres** (Railway, Render, Fly). Avoid serverless for crawl workers — cold starts and short timeouts break multi-minute jobs.

### Postgres on Railway / Render

1. Provision managed Postgres on [Railway](https://railway.com/pricing) or [Render](https://render.com/pricing).
2. Set `DATABASE_URL` to the platform connection string.
3. In `prisma/schema.prisma`, change:

   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```

4. Run `pnpm db:migrate:deploy` on deploy (or as a release command).
5. Set `CRAWL_SECRET`, `NODE_ENV=production`, and cron vars as needed.

### Docker

```bash
docker build -t crawler-api-starter .
docker run --rm -p 3001:3001 --env-file .env crawler-api-starter
```

For SQLite in Docker you need a mounted volume for the DB file; Postgres is recommended in containers.

## Project layout

See [`AGENTS.md`](AGENTS.md) for architecture rules aimed at future agents and contributors.

## License

MIT — use as a starter for your own collectors. Do not bake commercial/site-specific scrapers into this template.

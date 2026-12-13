# Market Discovery Engine (isolated implementation)

## What this branch adds
- A new, isolated `POST /api/discovery` endpoint.
- India-focused search-query generation across company discovery, public ATS listings, careers pages and company-growth announcements.
- Tavily search adapter using only server-side credentials.
- URL validation, deduplication, bounded excerpts, source classification, query provenance and an explicit unverified evidence status.
- Unit tests for query generation, normalization, classification and fail-closed access.

## What it deliberately does not change
- `/api/jobs`, existing ATS adapters, current Job Feed, Research BD, filters, exports, browser storage or production configuration.
- No existing endpoint or client route is modified.
- No arbitrary URL fetching is performed by this endpoint, avoiding a new SSRF surface.

## Security and activation
The endpoint is disabled by default. It requires:
- `DISCOVERY_ENABLED=true`
- `DISCOVERY_API_TOKEN` (high-entropy server-side secret)
- `TAVILY_API_KEY` (server-side search credential)

It also requires an Authorization Bearer token. The token must be supplied only by a trusted server-side worker. It must never be embedded in `index.html`, browser storage or a public environment variable.

Origin validation is an additional browser boundary, not authentication. The bearer token is the invocation gate.

## Current capability boundary
This is an on-demand search discovery adapter, not yet a continuously scheduled crawler. Search results are leads, not verified job postings, confirmed staffing demand or confirmed decision-makers. The endpoint returns source URLs and timestamps so a later verification/crawl stage can inspect permitted public pages.

## Required infrastructure before continuous operation
1. Provision a persistent database (Postgres recommended) and migrations for Company, JobSource, JobPosting, SignalEvent, CrawlRun and Opportunity.
2. Provision a durable queue/scheduler (for example a managed queue plus scheduled worker) with retries, concurrency limits, per-domain budgets and dead-letter handling.
3. Implement a server-side worker that owns the discovery token and calls this endpoint; do not place secrets in the browser.
4. Add verified company identity resolution, job extraction and source freshness checks.
5. Add retention controls, source-policy checks, robots/terms compliance, monitoring and spend limits.
6. Complete authentication/authorization and durable abuse controls before enabling browser-facing discovery.

## API contract
Request:
```json
{ "industry": "technology", "focus": "AI, software engineering and data" }
```

Response includes `mode`, `region`, `queriesRun`, `total`, `results[]` and a warning. Each result includes title, URL, excerpt, publication date when supplied, source type, India relevance, originating query, discovery timestamp and `evidenceStatus: unverified`.

## Test
`node --test tests/discovery.test.cjs`

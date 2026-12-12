# TalentGrid API Reference

## POST /api/jobs
Primary serverless job-fetch endpoint.

### Request
- `boards`: array of board configurations, bounded to 30.
- `query`: optional provider search query.
- `region`: optional provider region.

### Response
- `jobs`: normalized and URL-deduplicated jobs.
- `results`: per-board status and counts.
- `providerDiagnostics`: configured provider diagnostics.
- `fetchedAt`, `total`.

Supported ATS adapters: Greenhouse, Lever, Ashby, SmartRecruiters, Recruitee and Workday. Arbitrary custom URL connectors remain disabled until SSRF-safe egress is implemented.

## POST /api/research
YouHired India startup account intelligence and staffing sales-prospecting research. The endpoint performs two Tavily web searches and passes their source excerpts to Cloudflare Workers AI for structured analysis.

### Server-side configuration
- `CLOUDFLARE_ACCOUNT_ID` (required; Vercel server-side environment variable)
- `CLOUDFLARE_API_TOKEN` (required; Workers AI token, never expose to browser)
- `CLOUDFLARE_MODEL` (optional; defaults to `@cf/openai/gpt-oss-20b`)
- `TAVILY_API_KEY` (required; server-side web-search key)
- `ALLOWED_ORIGIN` (optional; defaults to `https://talentgrid-five.vercel.app`; requests without an `Origin` header are rejected, and approved Vercel preview origins are allowed)

### Request
```json
{
  "company": "Company name",
  "jobs": [
    { "title": "Senior Data Engineer", "location": "India", "postedAt": "2026-12-01", "url": "https://..." }
  ]
}
```
Jobs are bounded to 15, fields are length-limited, and the total request body is capped at 24 KB. Provider work is aborted after 25 seconds so the function can return a controlled timeout response within its configured runtime.

### Response
- Company profile: `officialWebsite`, `headquarters`, `indiaLocations`, `sector`, `productSummary`, `foundedYear`, `incorporationDate`, `vintageBasis`, `backing`, `employeeEstimate`.
- `hiringSignals[]` with current/stale/unclear status, publication date, checked date and source.
- `opportunitySummary`, `staffingDemandEvidence[]`, `potentialRoles[]`, `potentialPeople[]`.
- `score`, `tier` (A/B/C), `scoreBreakdown[]` using the six YouHired 100-point pilot criteria, `riskFlags[]`, `unknowns[]`, `conflicts[]`, `recommendedNextStep`.
- `outreachDraft` is a draft only and is never sent.
- `groundingSources[]`, `researchAsOf`, `fetchedAt`.

Tavily results are search leads, not proof that every claim is independently verified. The model is instructed to use only supplied source URLs, preserve uncertainty and avoid inventing facts. Output is bounded and source URLs are restricted to returned search results. Treat results as research leads requiring human review. No private contact details are requested or returned.

## Security and limits
- `/api/research` currently has an origin allowlist but no user authentication or durable rate limiting. CORS/origin checks are not authentication.
- Do not expose the prototype as a public multi-user service or submit sensitive data.
- Public deployment requires authentication, durable rate limiting and abuse controls before broad access.
- Do not use this endpoint for mass scraping or automated outreach.
- `/api/vault` is legacy-disabled and returns HTTP 410.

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
Gemini-grounded YouHired India startup account intelligence and staffing sales-prospecting research.

### Server-side configuration
- `GEMINI_API_KEY` (required; Vercel server-side environment variable, never expose to browser)
- `GEMINI_MODEL` (optional; defaults to `gemini-2.5-flash`)
- `ALLOWED_ORIGIN` (optional; defaults to production TalentGrid origin)

### Request
```json
{
  "company": "Company name",
  "jobs": [
    { "title": "Senior Data Engineer", "location": "India", "postedAt": "2026-12-01", "url": "https://..." }
  ]
}
```
Jobs are bounded to 15 and fields are length-limited.

### Response
- Company profile: `officialWebsite`, `headquarters`, `indiaLocations`, `sector`, `productSummary`, `foundedYear`, `incorporationDate`, `vintageBasis`, `backing`, `employeeEstimate`.
- `hiringSignals[]` with current/stale/unclear status, publication date, checked date and source.
- `opportunitySummary`
- `staffingDemandEvidence[]`: source title/URL, date, evidence type (verified/inferred), signal and detail.
- `potentialRoles[]`
- `potentialPeople[]`: name, designation, company association, opportunity relevance, reason, public source URL and confidence.
- `score`, `tier` (A/B/C), `scoreBreakdown[]` using the six YouHired 100-point pilot criteria, `riskFlags[]`, `unknowns[]`, `conflicts[]`, `recommendedNextStep`.
- `outreachDraft` with human-review readiness, subject/body, personalisation fact, inference and blockers. It is a draft only and is never sent.
- `groundingSources[]`, `researchAsOf`, `fetchedAt`

The endpoint uses Gemini Google Search grounding and server-side API credentials. Its prompt follows `docs/YOUHIRED_PROSPECTING_AGENT.md` and the source knowledge pack's India startup ICP, role families, evidence labels, 100-point scoring model and outreach policy. It validates and bounds returned fields but model output is not independently verified by TalentGrid. The UI must treat results as research leads requiring human review. People without a public HTTPS evidence URL are discarded. No private contact details are requested or returned.

## Security and limits
- `/api/research` is unauthenticated at this development stage. CORS/origin checks are not authentication.
- Do not expose the prototype as a public multi-user service or submit sensitive data.
- No durable rate limiting is implemented on the current Vercel plan.
- Do not use this endpoint for mass scraping or automated outreach.
- `/api/vault` is legacy-disabled and returns HTTP 410.

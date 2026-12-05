# TalentGrid Operations and Security

## Current operational model
The current application is a single-operator browser workspace. Boards and job/saved-job data use browser-local storage, so the data is not shared across devices and is not protected by a server-side backup. Export and manual backup procedures are important.

## Current security posture
The current deployment must be treated as a restricted prototype/single-operator workspace, not a public multi-user service.

- The `POST /api/jobs` endpoint is unauthenticated.
- The API now allows browser requests only from `ALLOWED_ORIGIN`, defaulting to `https://talentgrid-five.vercel.app`; foreign browser origins are rejected. This is not authentication and does not stop direct HTTP clients.
- No application-level authentication, authorization or durable rate limiting is implemented.
- Custom JSON URL connectors are temporarily disabled because the previous URL validation was not SSRF-safe. Re-enable only after DNS/IP validation, redirect restrictions and safe outbound networking are implemented and tested.
- Vercel Firewall is enabled. Current active generic/RCE/SQLi/XSS managed rules are in `log` mode; enforcement could not be enabled because Vercel requires the OWASP Core Ruleset, which is unavailable on this plan. IP-keyed rate limiting was also rejected with HTTP 402 because that rate-limit key is unavailable on this plan.
- The legacy token vault endpoint is disabled (HTTP 410).
- Browser-local data can be lost when site data is cleared or the browser profile is lost.
- Security headers currently configured in `vercel.json`: nosniff, strict-origin-when-cross-origin referrer policy, frame denial and restricted camera/microphone/geolocation permissions.

## Production access warning
Do not expose this deployment as an unrestricted public service or treat the endpoint as protected. CORS is not authentication, and an origin check alone cannot prevent direct HTTP clients from calling an endpoint. Do not put provider API keys in browser code or local storage.

## Required work before broader release
1. Add real authentication and authorization.
2. Enforce an explicit origin policy and remove wildcard CORS.
3. Add durable edge/API rate limiting and abuse monitoring.
4. Restrict custom outbound requests using a strict allowlist and DNS/IP/redirect-safe egress controls.
5. Configure and verify Vercel Firewall protections.
6. Add security regression tests and rerun production browser/API QA.
7. Decide and implement a backed-up persistence/recovery model before multi-user use.

## Data and sourcing principles
- Preserve original source links and retrieval context.
- Public postings are signals, not confirmation of a staffing-vendor requirement.
- Avoid unsupported claims about hiring difficulty or company intent.
- Contact data must be appropriately sourced and minimally retained.
- LinkedIn scraping and automated mass outreach are not part of the locked plan.
- Respect platform terms, privacy laws and applicable retention requirements.

## Operator checklist
- Review provider errors and source changes.
- Export/backup browser-local data periodically.
- Keep credentials server-side and rotate if exposed.
- Review Vercel access protection and domains.
- QA before production changes.
- Record release and rollback information.

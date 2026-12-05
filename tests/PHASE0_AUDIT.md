# Phase 0 Audit and Security Gate

**Assessment date:** 2026-12-05  
**Reviewed production commit:** `64903ac83b220c90717ea9fba197d10abd6cb878`  
**Production alias:** https://talentgrid-five.vercel.app  
**Deployment:** `dpl_BA7NhLS5Q4SYh5WBQEEw8R5vmMPj` — READY  
**Disposition:** **NO-GO for Phase 0 sign-off. Phase 1 remains locked.**

## Executive result

Core workflow regression coverage is substantially complete and was previously run against both the local build and the production alias. The production deployment is READY. The security review of the actual checked-in API code, however, found release-blocking gaps: unauthenticated API access, wildcard CORS by default, no rate limiting, and an incomplete custom-URL SSRF defence. The Vercel project currently has no custom firewall configuration. These are not documentation-only concerns.

This report intentionally does not call the product secure or declare Phase 0 closed. A production deployment being READY proves deployment health, not security acceptance.

## Verified functional QA evidence

The recorded Playwright production regression run covered:
1. Startup and five-section navigation.
2. Legacy starter-board migration and duplicate filter-option checks.
3. Board create/edit/delete and persistence after reload.
4. Search and combined source/region/industry/type filters.
5. Main CSV export, saved-job persistence and CSV content.
6. In Focus shortlist persistence and CSV export.
7. Company exclusion, feed/Intelligence filtering, restore and persistence.
8. Refresh failure visibility, retained feed and per-board diagnostics.
9. Mobile viewport sanity.
10. Empty-feed state and empty-export feedback.
11. No browser JavaScript/page console errors.

Recorded API suite result: **7/7 passed**. Production live refresh previously returned HTTP 200, 20/20 configured boards with status `ok`, 1,896 normalized API jobs and 835 jobs visible under the browser's active filters. No board errors were reported in that run.

Optional provider diagnostics in that run were quota-limited: JobVetta HTTP 429 and JOA HTTP 402. These are external provider quota responses, not evidence of an application defect; their current quota state must be rechecked before relying on them.

The above results are historical evidence from the latest recorded QA cycle, not a claim that a new browser suite was rerun on 2026-12-05. The previous Vercel QA desktop could not be resumed because its snapshot is unavailable.

## Production deployment and observability

- Latest deployment inspected: `dpl_BA7NhLS5Q4SYh5WBQEEw8R5vmMPj`.
- Target: production.
- State: READY.
- Commit: `64903ac83b220c90717ea9fba197d10abd6cb878`.
- Production alias: `https://talentgrid-five.vercel.app`.
- Latest 30-minute production runtime-log query on 2026-12-05 returned no matching error/fatal records.
- A 24-hour runtime-log query could not be completed: the Vercel Hobby plan does not retain runtime logs for that requested window. “No logs found” for the 30-minute query is not proof that no errors occurred outside that window.

## Security baseline findings from source inspection

### Release blockers

| Control | Actual finding | Status |
|---|---|---|
| Authentication | `POST /api/jobs` has no authentication or session check. | **Fail** |
| Authorization | No user/tenant identity or authorization model exists. | **Fail** |
| CORS | Handler defaults `Access-Control-Allow-Origin` to `*`; `ALLOWED_ORIGIN` is optional. | **Fail** |
| Rate limiting / abuse control | No application-level request or per-IP quota enforcement exists. | **Fail** |
| Custom endpoint SSRF | Basic URL/host filtering exists, but DNS resolution is not pinned/validated and redirects are not disabled. This is not a complete SSRF defence; DNS rebinding and redirect-based bypasses remain concerns. | **Fail** |
| Network egress policy | Custom adapter can fetch caller-supplied public HTTPS URLs without a strict domain allowlist. | **Fail** |
| WAF configuration | Vercel reports `configured: false`; default firewall only. | **Gap** |
| Persistence / recovery | Boards and job data are browser-local; no server-side backup or recovery. | **Known limitation** |

### Controls present

- `Cache-Control: no-store, private, max-age=0` on the jobs endpoint.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and a restrictive `Permissions-Policy` are configured in `vercel.json`.
- API request board count and per-board result limits are bounded.
- Upstream requests have a timeout.
- The legacy vault endpoint is disabled (HTTP 410).
- Provider credentials are read from server-side environment variables rather than the browser response.
- Custom URL validation rejects a number of obvious local/private host patterns, but the current check is insufficient to claim SSRF protection.

## Required remediation before sign-off

1. Implement a real authentication boundary for the application and API. Do not treat CORS or an obscured URL as authentication.
2. Add authorization for the single-operator deployment and ensure no client can access another user's data if multi-user functionality is introduced.
3. Replace wildcard CORS with an explicit production-origin policy and reject untrusted browser origins. Document local-development origins separately.
4. Add durable rate limiting and request quotas at the edge/API boundary. In-memory serverless counters are not sufficient.
5. Disable arbitrary custom URLs by default or replace them with a strict hostname allowlist and an egress implementation that validates resolved IPv4/IPv6 addresses, blocks private/link-local/reserved destinations, pins validated addresses for the connection, and rejects redirects (or validates every redirect hop).
6. Configure and verify appropriate Vercel Firewall/managed protections without breaking the application.
7. Add security regression tests for unauthenticated access, origin policy, request limits, URL parsing edge cases, IPv4/IPv6 private ranges, redirect attempts and DNS rebinding assumptions.
8. Re-run API and browser regression tests against the resulting production deployment; record exact commit and results.
9. Reconcile provider quota status and document the operational fallback.
10. Keep browser-local persistence explicitly classified as single-browser storage until a backed-up server-side store exists.

## Formal Phase 0 sign-off

**Not approved.** Functional QA is green in the recorded test run, but the security acceptance criteria are not met. Phase 0 stays open and Phase 1 must not begin. Sign-off can be reconsidered only after the release blockers above are remediated and tested on the exact production commit.

# Phase 0 Audit and Security Gate

**Assessment date:** 2026-12-05  
**Reviewed source commits:** `167e989ee5e5e100a997d16ccd0df0792f74039b`, `3b42dc3d2a249efd754bd31f6b938fad37ab0bf8`, `2b60b5e50a2606aee66c486e4196ce4e4f4eb69a`  
**Production alias:** https://talentgrid-five.vercel.app  
**Deployment:** `dpl_BA7NhLS5Q4SYh5WBQEEw8R5vmMPj` — READY  
**Disposition:** **NO-GO for Phase 0 sign-off. Phase 1 remains locked.**

## Executive result

Core workflow regression coverage is substantially complete and was previously run against both the local build and the production alias. The production deployment is READY. The security review of the actual checked-in API code, however, found release-blocking gaps: no authentication (intentionally deferred until launch), no durable rate limiting, and an incomplete custom-URL SSRF defence. The API-origin policy has since been tightened and arbitrary custom URL fetching has been disabled. The Vercel project currently has no custom firewall configuration. These are not documentation-only concerns.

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
| Custom endpoint SSRF | Custom URL connector is now disabled pending safe DNS/IP/redirect validation. | **Fail** |
| Network egress policy | Custom adapter can fetch caller-supplied public HTTPS URLs without a strict domain allowlist. | **Fail** |
| WAF configuration | Vercel reports `configured: false`; default firewall only. IP-keyed rate-limit rule attempt was rejected with HTTP 402 because the key is unavailable on the current plan. | **Gap** |
| Persistence / recovery | Boards and job data are browser-local; no server-side backup or recovery. | **Known limitation** |

### Controls present

- `Cache-Control: no-store, private, max-age=0` on the jobs endpoint.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and a restrictive `Permissions-Policy` are configured in `vercel.json`.
- API request board count and per-board result limits are bounded.
- Upstream requests have a timeout.
- The legacy vault endpoint is disabled (HTTP 410).
- Provider credentials are read from server-side environment variables rather than the browser response.
- Custom URL validation rejects a number of obvious local/private host patterns, but the current check is insufficient to claim SSRF protection.

## Remaining critical work before development-readiness sign-off

1. Add durable rate limiting and abuse monitoring through a plan-supported edge/API service. The Vercel IP-keyed rate-limit configuration was attempted and rejected with HTTP 402 on the current plan; no rate limit is active.
2. Choose a supported firewall/managed-protection configuration and verify it without breaking normal requests.
3. Keep custom URL connectors disabled until a strict hostname allowlist or secure egress layer validates DNS A/AAAA answers, blocks private/link-local/reserved IPv4/IPv6 ranges, pins validated destinations and rejects/revalidates redirects.
4. Confirm API secrets remain server-side and review environment-variable exposure findings; do not print or export secret values.
5. Run the focused API security tests added for origin policy and disabled custom connector, then verify the deployed production commit and smoke-test the API.
6. Record exact commit/deployment evidence and update the final sign-off.

## Deliberately deferred until public production launch

- Login/registration UI, authentication, sessions and authorization are intentionally not being implemented during development, per the product owner's release sequencing decision.
- This deferral does not make the current unauthenticated API private. Until launch auth exists, treat the endpoint as publicly callable and do not place sensitive data behind it.
- Multi-user server-side persistence, backup and recovery remain a separate launch/scale decision; current browser-local data remains single-browser storage.

## Formal Phase 0 sign-off

**Not approved yet.** The recorded functional QA remains accepted and is not being repeated absent a critical regression. The immediate remaining development blockers are durable abuse control, firewall decision/verification, and focused security-test/deployment verification. Authentication is a public-launch gate, not a development login-screen task. Phase 1 remains locked until development-readiness sign-off.

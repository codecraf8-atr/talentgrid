# TalentGrid QA Plan

QA is an acceptance gate, not an optional ceremony.

## Core smoke tests
- Application loads and navigation renders.
- Boards configuration can be added, edited and removed.
- Fetch/refresh works and provides a visible progress/failure state.
- Provider errors are understandable and don't silently erase prior results.
- Job results have title, company, source and valid external link.
- External links open safely.
- Saved jobs persist as expected.
- Search and filters combine correctly.
- Blacklist/exclusion behavior is consistent.
- Export produces a usable file and correct data.
- Browser reload preserves expected local data.
- No duplicated controls or obvious layout regressions.
- Empty/loading/error states are tested.

## Adapter QA
For each configured adapter: valid identifier, successful response, empty response, malformed payload, unavailable endpoint, timeout, normalization and duplicate handling.

## Regression QA
- Existing board configurations remain.
- Existing saved data is not unintentionally cleared.
- Refresh does not duplicate results.
- Error handling does not replace a usable prior state with a misleading empty state.
- Mobile/desktop layout sanity.

## Security acceptance gate
A release cannot pass Phase 0 while any of these are unresolved:
- Authentication on every non-public application/API operation.
- Explicit authorization policy.
- Exact-origin CORS policy; wildcard CORS is not accepted for a private workspace.
- Durable edge/API rate limiting and abuse controls.
- SSRF-safe outbound fetch policy for custom connectors (including DNS resolution, IPv4/IPv6 private/reserved ranges and redirects), or keep the arbitrary custom URL connector disabled.
- Security headers and a reviewed WAF/firewall configuration.
- No secret leakage in client assets, API responses or logs.
- Security regression tests for the controls above.
- Documented data storage, backup and recovery limitations.

CORS is not authentication. A browser-origin check alone does not stop direct non-browser HTTP clients. A process-local counter is not durable rate limiting in a serverless deployment.

## Target-module acceptance tests
Each roadmap phase has separate acceptance criteria in [Roadmap](ROADMAP.md). Do not claim target CRM, scoring, identity resolution or brief functionality is implemented until it is built and tested.

## Release evidence
Record tested commit, environment, steps, outcomes, failures, fixes, retest and deployment URL. Screenshots/logs should avoid exposing secrets or unnecessary personal data.

## Current Phase 0 disposition (2026-12-05)
The recorded functional regression suite passed against local and production environments; API suite result was 7/7. Production deployment `64903ac83b220c90717ea9fba197d10abd6cb878` is READY. See [Phase 0 Audit Report](../tests/PHASE0_AUDIT.md) for exact scope and evidence.

**Phase 0 is not signed off.** Source review found unauthenticated API access, wildcard CORS by default, no rate limiting and incomplete SSRF protection for custom endpoints. Vercel reports no custom firewall configuration. The previous QA desktop snapshot is unavailable, so a new browser rerun was not performed during this audit. Do not start Phase 1 until the audit's remediation list is completed and production regression/security tests pass.

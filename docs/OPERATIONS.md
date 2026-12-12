# TalentGrid Operations and Security

## Current operational model
TalentGrid remains a single-operator browser workspace. Boards, jobs, saved jobs, exclusions and cached research are stored in browser-local storage. They are not shared across devices and are not protected by server-side backup. Export/manual backup remains important.

## Current security posture
- `POST /api/jobs` and `POST /api/research` are unauthenticated. Treat the deployment as a restricted prototype.
- Browser-origin checks are not authentication and do not stop direct HTTP clients.
- Cloudflare Workers AI and Tavily credentials are configured as server-side Vercel environment variables. Never add them to `index.html`, local storage, Git, or client-visible configuration.
- Research uses Tavily public web search and Cloudflare Workers AI. Search excerpts are leads, not independently verified staffing demand. It is a bounded research agent, not a permission to crawl arbitrary websites.
- Custom JSON URL connectors remain disabled pending DNS/IP/redirect-safe egress.
- Vercel Firewall is enabled but managed rules are log-only on the current plan; durable IP-keyed rate limiting and OWASP enforcement were unavailable on the current plan.
- Security headers: nosniff, strict-origin-when-cross-origin, frame denial and restricted camera/microphone/geolocation permissions.
- Browser-local data may be lost if site data or the browser profile is cleared.

## Research and people-data safeguards
- Keep source URLs and retrieval timestamps with every signal/person suggestion.
- Mark observed facts separately from inferred interpretations.
- Public job listings are not proof of an external staffing-vendor requirement.
- Only suggest professional contacts with public source evidence. Names/designations/relevance are leads for human verification, not verified buyers.
- Do not collect private personal emails, phone numbers or sensitive personal data.
- Do not scrape LinkedIn or other logged-in/restricted services, bypass controls, or ignore site terms/robots directives.
- Do not automate outreach. Human review is required.

## Required before broader/public release
1. Implement a real access-control boundary for server-side API routes. A browser-origin check is not authentication; do not put a static API key in `index.html`.
2. Add an atomic, shared rate limiter for `/api/research` and `/api/jobs`; do not use Edge Config as a counter because it is not an atomic increment store.
3. Configure enforceable WAF protections on a plan that supports the selected rules, and verify the rules with controlled requests.
4. Keep Custom API connectors disabled until DNS resolution, private/reserved IP rejection, redirect re-validation and response-size/time limits are implemented.
5. Add security regression tests and focused Preview verification before Production release.
6. Introduce server-side persistence, backups and recovery before shared/multi-user CRM use.
7. Review privacy, data retention, provider terms and legal basis for professional contact research.

## Operator checklist
- The Research endpoint currently uses Cloudflare Workers AI and Tavily credentials server-side but remains unauthenticated. Keep it restricted until a real access gate and durable abuse controls are active; CORS is not authentication.
- The Cloudflare and Tavily credentials must remain server-side. Never paste secret values into chat or commit them.
- Redeploy after environment changes.
- Review research source URLs before prospecting; remove inaccurate or stale suggestions.
- Review provider errors and source changes; export/backup local data periodically.
- Keep credentials server-side and rotate if exposed.


## Current implementation note (2026-12-12)
- Research provider: Tavily search + Cloudflare Workers AI (`@cf/openai/gpt-oss-20b`), replacing the earlier Gemini/Google Search grounding design.
- Company Intelligence work is being developed on `feat/company-intelligence-engine`; its deterministic hiring-activity index is based only on observed job data and must not be described as staffing-demand probability.
- Vercel Firewall rejected an IP-keyed rate-limit rule with HTTP 402 (`ip_address` key unavailable on the current plan). Track the plan/service resolution in GitHub issue #4. Do not claim API abuse protection is active until an enforceable durable control is deployed and tested.
- GitHub Actions CI was absent on the repository before the remediation branch. A workflow is now being added to run API, company-intelligence and browser regression suites; CI results must be green before merge.
- No `package-lock.json` exists at the repository root. Dependency installation is therefore not yet fully reproducible; pin and lock dependencies before treating CI as release-grade.

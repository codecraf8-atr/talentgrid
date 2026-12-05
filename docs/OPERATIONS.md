# TalentGrid Operations and Security

## Current operational model
TalentGrid remains a single-operator browser workspace. Boards, jobs, saved jobs, exclusions and cached research are stored in browser-local storage. They are not shared across devices and are not protected by server-side backup. Export/manual backup remains important.

## Current security posture
- `POST /api/jobs` and `POST /api/research` are unauthenticated. Treat the deployment as a restricted prototype.
- Browser-origin checks are not authentication and do not stop direct HTTP clients.
- `GEMINI_API_KEY` is provisioned as an empty Sensitive Vercel environment-variable slot across environments. Add the real value only after the research route is protected by authentication/authorization and durable rate limiting. Never add it to `index.html`, local storage, Git, or client-visible configuration.
- Gemini research uses Google Search grounding. It is a bounded research agent, not a permission to crawl arbitrary websites.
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
1. Implement real authentication and authorization. The login UI remains deferred until the product is complete, per product decision.
2. Add durable edge/API rate limiting and abuse monitoring.
3. Restrict outbound research fetches and add SSRF-safe egress controls if direct URL crawling is introduced.
4. Configure and verify blocking WAF protections.
5. Add security regression tests and focused production verification after security changes.
6. Introduce server-side persistence, backups and recovery before shared/multi-user CRM use.
7. Review privacy, data retention, provider terms and legal basis for professional contact research.

## Operator checklist
- Keep `GEMINI_API_KEY` unset on public Production until authentication/authorization or an equivalent server-side access gate and durable abuse controls are active. The research endpoint is currently unauthenticated; adding the key now could expose your paid API quota to direct callers.
- The `GEMINI_API_KEY` variable name is already created in Vercel but its value is intentionally blank. Do not populate it until the endpoint has an access gate and abuse controls; the research route currently accepts direct requests and CORS is not authentication. Never paste the key into chat or commit it.
- Optionally set `GEMINI_MODEL`; default is `gemini-2.5-flash`.
- Redeploy after environment changes.
- Review research source URLs before prospecting; remove inaccurate or stale suggestions.
- Review provider errors and source changes; export/backup local data periodically.
- Keep credentials server-side and rotate if exposed.

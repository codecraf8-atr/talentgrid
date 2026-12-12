# TalentGrid Roadmap (Updated)

Phase 0 is treated as nearly complete for planning purposes. Its historical functional QA remains accepted; do not repeat broad regression QA without a critical code change. Phase 1 below merges the previously separate company radar and opportunity intelligence workstreams.

## Phase 0 — Reliability and Data Foundation
- Stable feeds and clear source errors.
- Reliable deduplication and company identity resolution.
- Search, filtering, refresh, exclusion and export.
- Data preservation and documented operational limits.
- Functional QA for core interactions.
- Canonical separation of Company, Job Posting, Job Source, Signal Event, Contact, CRM Account, Activity, Task and Opportunity.

**Status:** nearly complete by operator decision; security and multi-user release gates remain documented in OPERATIONS.md.

## Phase 1 — Opportunity Radar & Intelligence (merged)
A single company-centric workflow that discovers, groups, researches and prioritizes staffing opportunities.

### A. Opportunity discovery
- Retain direct ATS/company career-board adapters and configured job APIs.
- Add a server-side, Tavily-grounded web research agent analysed with Cloudflare Workers AI to discover public hiring and business signals beyond structured job feeds.
- Research signals may include hiring surges, new teams, geographic expansion, new projects, technology initiatives, acquisitions/funding where relevant, delivery commitments and explicit vendor/staffing procurement evidence.
- Every signal must retain its source URL, title, date where available, retrieval timestamp and evidence classification.
- Distinguish verified evidence from inference. A vacancy alone is not proof of external staffing demand.
- Respect robots.txt, site terms, privacy requirements and reasonable request limits. Do not scrape behind logins, bypass access controls, or scrape LinkedIn profiles.

### B. Company-centric opportunity model
- Canonicalize company names conservatively; retain the original display name and source/board association.
- Group vacancies by company without deleting source records; detect likely duplicate listings using canonical company, normalized title, location and URL evidence.
- Distinguish unique positions from raw source rows and expose duplicate counts.
- Normalize role family and seniority to support company-level hiring analysis.
- Preserve source dates as unknown when providers do not supply them; never manufacture freshness or first-seen history.
- Current implementation adds a deterministic company hiring-activity index from unique vacancy volume, technical-role mix, published-date freshness, ATS source diversity and role-family diversity. It is an activity indicator, not a probability of staffing demand or client conversion.
- Normalize company identity across ATS boards, web sources and job listings.
- Group multiple roles and independent evidence into one company opportunity.
- Categorize role families, locations, work model, hiring intensity and recency.
- Company profile with job evidence, business signals, source quality and timeline.
- Filters, saved companies, exclusions and prospecting handoff.

### C. Explainable opportunity intelligence
- Deterministic baseline score plus evidence-backed research score components.
- Score fit, hiring intensity, freshness, source credibility, role relevance and explicit staffing/vendor signals.
- Show component-level reasons and confidence, not an opaque AI score.
- Clearly separate observed facts, model-generated interpretation and missing evidence.
- Allow thresholds, sorting and filtering; preserve score history when evidence changes.

### D. People intelligence
- For each researched company opportunity, suggest up to eight potentially relevant professional contacts.
- Show name, current designation, company association, relevance to the specific opportunity, reason, confidence and public source URL.
- Prioritize recruiting/talent acquisition, HR, engineering/technology, delivery/program and procurement/vendor leaders only where relevant.
- Do not invent people, roles, affiliations or contact details. Do not return personal emails/phone numbers or private data.
- A person is a research lead, not a verified buyer or guaranteed decision-maker. Require source evidence and human review before outreach.

**Acceptance criteria**
- Duplicate listings do not inflate company/job counts.
- Multiple roles and web signals group under the correct company with source provenance.
- Opportunity score is reproducible for the same evidence and its components are inspectable.
- Company groupings show unique positions, likely duplicate rows, source diversity, role families, and published-date coverage.
- Hiring-activity index components are visible and do not imply confirmed vendor demand.
- Web research returns citations/evidence and marks inferred signals separately.
- Potential people have source URLs and confidence; unsupported people are omitted.
- No fabricated contacts, titles, vendor requirements or conversion probabilities.
- Search/filter/exclusion/export and refresh preserve stable data; failures are visible.
- Cloudflare and Tavily credentials remain server-side; research gracefully reports when providers are unavailable.

## Phase 2 — Prospecting CRM
- Accounts, contacts, pipeline, notes, activity log, tasks, follow-up reminders, history, deduplication, nurture/recycling, disqualification and export.
- Convert researched companies and reviewed people into CRM records without losing source evidence.
- New hiring signals update existing accounts rather than creating duplicates.

**Acceptance:** no accidental duplicate active accounts; stage/activity/task persistence; correct account/contact associations; follow-ups reliable; overdue visible; evidence and history retained; export verified.

## Phase 3 — Decision-maker Research & Prospect Brief
- Deeper stakeholder mapping, contact verification, evidence-based briefs, outreach context and refresh-on-signal-change.
- Editable outreach drafts based on verified facts and approved contacts.

**Acceptance:** no fabricated contacts/claims; sources visible; drafts editable; manual contact entry; evidence retained and connected to CRM.

## Phase 4 — Outcome Feedback
- Track score-to-conversation, role-category outcomes, response, signal usefulness, outreach effectiveness, clients, disqualification and source performance.
- Calibrate scoring only with real outcome evidence.

**Acceptance:** outcome data quality is reviewed and calibration changes are documented.

## Change control
Roadmap deviations require explicit approval or compelling evidence from real usage. Do not start the next phase until the merged Phase 1 acceptance criteria are met.

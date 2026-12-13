# Market Discovery Engine

Purpose: return company candidates and company-profile sources only. This endpoint is not a news feed, job-board aggregator or vacancy detector.

## Search strategy
- Three India-focused queries for company directories, business profiles and official company websites.
- No ATS/job-board queries, careers queries, hiring announcements, funding news or press-release queries.
- Tavily advanced search, up to 10 source results per query.
- Results are deduplicated and filtered to remove known news publishers, editorial/article paths, hiring pages and public ATS listing hosts.

## Company result fields
Each result includes normalized company name, source title and URL, official website URL when the source is the company's root domain, source excerpt, source category, India relevance, query provenance, discovery timestamp and an unverified evidence status.

Directory profiles are supporting company-profile sources, not official company websites. Search-result text is not proof of employee count, headquarters or hiring demand.

## Credentials
Tavily credentials are read only from the server-side TAVILY_API_KEY environment variable. No key is requested from the user interface.

## Limitations
Search results are candidates, not verified company records. Domain ownership, legal entity identity, India operating presence, employee range and current hiring activity require a separate verification step. Decision-maker research remains a separate action against a selected company.

## Test
Run: node --test tests/discovery.test.cjs

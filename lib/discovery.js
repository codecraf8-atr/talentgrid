'use strict';

const MAX_QUERY_LENGTH = 180;
const MAX_RESULTS_PER_QUERY = 8;
const INDIA_TERMS = /\b(india|indian|bengaluru|bangalore|mumbai|pune|hyderabad|chennai|delhi|gurugram|gurgaon|noida|kolkata|ahmedabad|jaipur|kochi|indore|lucknow|varanasi|coimbatore)\b/i;

function clean(value, max = MAX_QUERY_LENGTH) {
  return String(value ?? '').replace(/[<>\x00-\x1F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function buildDiscoveryQueries(input = {}) {
  const industry = clean(input.industry || 'technology', 60);
  const focus = clean(input.focus || 'software engineering, AI and data', 100);
  const region = clean(input.region || 'India', 40);
  const terms = [
    `India ${industry} companies careers hiring ${focus}`,
    `India ${industry} startup company launched founded ${focus}`,
    `site:jobs.lever.co OR site:boards.greenhouse.io OR site:jobs.ashbyhq.com India ${focus}`,
    `India technology company "careers" "we are hiring" ${focus}`,
    `India ${industry} company expansion funding hiring announcement ${region}`
  ];
  return [...new Set(terms)].slice(0, 5);
}

function classifySource(result = {}) {
  const url = String(result.url || '').toLowerCase();
  const title = String(result.title || '').toLowerCase();
  if (/jobs\.lever\.co|boards\.greenhouse\.io|jobs\.ashbyhq\.com|myworkdayjobs\.com|smartrecruiters\.com|recruitee\.com/.test(url)) return 'ats_listing';
  if (/career|jobs|opening|hiring/.test(title + ' ' + url)) return 'careers_or_hiring';
  if (/funding|raised|series [a-f]|investment|launch|founded/.test(title + ' ' + String(result.content || '').toLowerCase())) return 'company_or_growth_signal';
  return 'company_discovery';
}

function normalizeResults(results, query, now = new Date().toISOString()) {
  const seen = new Set();
  return (Array.isArray(results) ? results : []).map(item => {
    if (!item || typeof item !== 'object') return null;
    let parsed;
    try { parsed = new URL(String(item.url || '')); } catch { return null; }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    const url = parsed.toString();
    const key = url.toLowerCase();
    if (seen.has(key)) return null;
    seen.add(key);
    const title = clean(item.title, 220);
    const content = clean(item.content, 1200);
    if (!title || !content) return null;
    const publishedDate = clean(item.published_date, 40);
    const evidenceText = title + ' ' + content;
    return {
      title, url, excerpt: content, publishedDate: publishedDate || null,
      sourceType: classifySource({ ...item, url }),
      indiaRelevant: INDIA_TERMS.test(evidenceText) || /\.in(?:\/|$)/i.test(parsed.hostname),
      query, discoveredAt: now, evidenceStatus: 'unverified'
    };
  }).filter(Boolean);
}

module.exports = { clean, buildDiscoveryQueries, classifySource, normalizeResults };

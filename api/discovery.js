'use strict';

const crypto = require('node:crypto');
const { clean, buildDiscoveryQueries, normalizeResults } = require('../lib/discovery');

const TIMEOUT_MS = 12000;
const MAX_BODY_BYTES = 4000;

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && left.length > 0 && crypto.timingSafeEqual(left, right);
}

function allowedOrigin(req) {
  const configured = String(process.env.ALLOWED_ORIGIN || 'https://talentgrid-five.vercel.app').replace(/\/+$/, '');
  const origin = String(req.headers?.origin || '').replace(/\/+$/, '');
  if (!origin) return true; // server-to-server worker invocation
  if (origin === configured) return true;
  try {
    const u = new URL(origin), host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && u.origin === origin &&
      host.startsWith('talentgrid-') && host.endsWith('-at-s-prototypes.vercel.app');
  } catch { return false; }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, private, max-age=0');
  res.setHeader('Vary', 'Origin');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!allowedOrigin(req)) return res.status(403).json({ error: 'Origin not allowed' });

  // Disabled until an operator provisions a private invocation secret and explicitly enables discovery.
  const secret = process.env.DISCOVERY_API_TOKEN;
  if (process.env.DISCOVERY_ENABLED !== 'true' || !secret) {
    return res.status(503).json({ error: 'Market discovery is not enabled. Configure DISCOVERY_ENABLED and DISCOVERY_API_TOKEN after server-side access controls are provisioned.' });
  }
  const auth = String(req.headers?.authorization || '');
  if (!auth.startsWith('Bearer ') || !safeEqual(auth.slice(7), secret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const tavilyKey = process.env.TAVILY_API_KEY;
  if (!tavilyKey || tavilyKey.startsWith('REPLACE_WITH_')) {
    return res.status(503).json({ error: 'TAVILY_API_KEY is not configured.' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > MAX_BODY_BYTES) return res.status(413).json({ error: 'Request is too large' });

  const queries = buildDiscoveryQueries({
    industry: clean(body.industry || 'technology', 60),
    focus: clean(body.focus || 'software engineering, AI and data', 100),
    region: 'India'
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const batches = await Promise.all(queries.map(async query => {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: tavilyKey, query, search_depth: 'advanced',
          max_results: 8, include_answer: false, include_raw_content: false
        })
      });
      const raw = await response.text();
      let data;
      try { data = JSON.parse(raw); } catch { throw new Error('Tavily returned invalid JSON'); }
      if (!response.ok) throw new Error('Tavily search failed (HTTP ' + response.status + ')');
      return { query, results: Array.isArray(data.results) ? data.results : [] };
    }));
    const records = batches.flatMap(batch => normalizeResults(batch.results, batch.query));
    const unique = [...new Map(records.map(item => [item.url.toLowerCase(), item])).values()];
    return res.status(200).json({
      mode: 'on_demand_discovery',
      region: 'India',
      queriesRun: queries.length,
      total: unique.length,
      results: unique,
      warning: 'Search results are unverified discovery leads, not confirmed vacancies, staffing demand or decision-makers.'
    });
  } catch (error) {
    const message = error?.name === 'AbortError' ? 'Discovery search timed out' : clean(error?.message || 'Discovery search failed', 220);
    return res.status(502).json({ error: message });
  } finally {
    clearTimeout(timer);
  }
};

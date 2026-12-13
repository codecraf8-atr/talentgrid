const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/discovery');
const { buildDiscoveryQueries, normalizeResults, classifySource } = require('../lib/discovery');

function makeRes() {
  return {
    statusCode: 200, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('discovery query builder stays India-focused and bounded', () => {
  const queries = buildDiscoveryQueries({ industry: 'AI', focus: 'ML engineering' });
  assert.equal(queries.length, 5);
  assert.ok(queries.every(q => q.includes('India')));
});

test('source classification identifies public ATS listings', () => {
  assert.equal(classifySource({ url: 'https://jobs.lever.co/example/123', title: 'Engineer' }), 'ats_listing');
});

test('normalizer rejects unsafe URLs and deduplicates results while retaining provenance', () => {
  const results = normalizeResults([
    { title: 'AI Engineer jobs', url: 'https://jobs.lever.co/acme/1', content: 'Hiring in Bengaluru' },
    { title: 'duplicate', url: 'https://jobs.lever.co/acme/1', content: 'Duplicate' },
    { title: 'unsafe', url: 'http://127.0.0.1/admin', content: 'no' }
  ], 'India AI hiring');
  assert.equal(results.length, 1);
  assert.equal(results[0].sourceType, 'ats_listing');
  assert.equal(results[0].indiaRelevant, true);
  assert.equal(results[0].evidenceStatus, 'unverified');
  assert.equal(results[0].query, 'India AI hiring');
});

test('endpoint is fail-closed until private discovery invocation is configured', async () => {
  const previous = {
    enabled: process.env.DISCOVERY_ENABLED,
    token: process.env.DISCOVERY_API_TOKEN
  };
  delete process.env.DISCOVERY_ENABLED;
  delete process.env.DISCOVERY_API_TOKEN;
  try {
    const res = makeRes();
    await handler({ method: 'POST', headers: {}, body: {} }, res);
    assert.equal(res.statusCode, 503);
    assert.match(res.body.error, /not enabled/);
  } finally {
    if (previous.enabled === undefined) delete process.env.DISCOVERY_ENABLED;
    else process.env.DISCOVERY_ENABLED = previous.enabled;
    if (previous.token === undefined) delete process.env.DISCOVERY_API_TOKEN;
    else process.env.DISCOVERY_API_TOKEN = previous.token;
  }
});

test('endpoint rejects invalid private invocation token', async () => {
  const previous = { enabled: process.env.DISCOVERY_ENABLED, token: process.env.DISCOVERY_API_TOKEN };
  process.env.DISCOVERY_ENABLED = 'true';
  process.env.DISCOVERY_API_TOKEN = 'expected-secret';
  try {
    const res = makeRes();
    await handler({ method: 'POST', headers: { authorization: 'Bearer wrong' }, body: {} }, res);
    assert.equal(res.statusCode, 401);
  } finally {
    if (previous.enabled === undefined) delete process.env.DISCOVERY_ENABLED;
    else process.env.DISCOVERY_ENABLED = previous.enabled;
    if (previous.token === undefined) delete process.env.DISCOVERY_API_TOKEN;
    else process.env.DISCOVERY_API_TOKEN = previous.token;
  }
});

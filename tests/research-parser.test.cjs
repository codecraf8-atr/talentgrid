const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../api/research.js'), 'utf8');
const start = source.indexOf('function parseJson(');
const end = source.indexOf('function isHttpsUrl(', start);
assert.ok(start >= 0 && end > start, 'production research parser and validator must exist');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(source.slice(start, end) + '\nthis.parseJson = parseJson; this.validateResearchPayload = validateResearchPayload;', sandbox);
const { parseJson, validateResearchPayload } = sandbox;

function validPayload() {
  return {
    hiringSignals: [], staffingDemandEvidence: [], potentialRoles: [], potentialPeople: [],
    scoreBreakdown: [], riskFlags: [], unknowns: [], conflicts: [],
    outreachDraft: { readyForHumanReview: false },
  };
}

test('parses plain JSON, BOM-prefixed JSON and fenced JSON', () => {
  const payload = validPayload();
  assert.deepEqual(JSON.parse(JSON.stringify(parseJson(JSON.stringify(payload)))), payload);
  assert.deepEqual(JSON.parse(JSON.stringify(parseJson('\uFEFF' + JSON.stringify(payload)))), payload);
  assert.deepEqual(JSON.parse(JSON.stringify(parseJson('```json\n' + JSON.stringify(payload) + '\n```'))), payload);
});

test('extracts a complete JSON object surrounded by model prose', () => {
  const payload = validPayload();
  const parsed = parseJson('Result follows:\n' + JSON.stringify(payload) + '\nEnd.');
  assert.deepEqual(JSON.parse(JSON.stringify(parsed)), payload);
});

test('rejects empty, array, invalid and truncated JSON', () => {
  for (const input of ['', '   ', '[]', 'not json', '{"hiringSignals":[']) {
    assert.throws(() => parseJson(input), /empty|invalid|truncated|JSON object/i);
  }
});

test('validates every required section and outreach draft object', () => {
  assert.doesNotThrow(() => validateResearchPayload(validPayload()));
  const missing = validPayload();
  delete missing.conflicts;
  assert.throws(() => validateResearchPayload(missing), /conflicts/);
  const badDraft = validPayload();
  badDraft.outreachDraft = [];
  assert.throws(() => validateResearchPayload(badDraft), /outreachDraft/);
});

test('enforces model output section limits', () => {
  const tooManySignals = validPayload();
  tooManySignals.hiringSignals = Array(101).fill({});
  assert.throws(() => validateResearchPayload(tooManySignals), /section limits/);
  const tooManyScores = validPayload();
  tooManyScores.scoreBreakdown = Array(21).fill({});
  assert.throws(() => validateResearchPayload(tooManyScores), /section limits/);
});

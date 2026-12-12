const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const start = html.indexOf('function normalizedRoleTitle');
const end = html.indexOf('\nfunction excludeCompany', start);
assert.ok(start >= 0 && end > start, 'company intelligence functions must exist in index.html');
const source = html.slice(start, end);
const keyStart = html.indexOf('function intelKey(');
const keyEnd = html.indexOf('\\n', keyStart);
assert.ok(keyStart >= 0 && keyEnd > keyStart, 'production intelKey function must exist in index.html');
const productionIntelKey = html.slice(keyStart, keyEnd);

function evaluate(jobs) {
  const sandbox = {
    state: { jobs, excludedCompanies: [] },
    intelKey(value) {
      return String(value || 'Unknown company').toLowerCase()
        .replace(/\b(?:inc|llc|ltd|limited|pvt|private|corp|corporation|plc|technologies|technology|solutions|group)\b/g, '')
        .replace(/[^a-z0-9]+/g, ' ').trim();
    },
    intelTarget: () => true,
    Date, Map, Set, String, Math, isNaN,
  };
  vm.createContext(sandbox);
  vm.runInContext(source + '\nthis.result = intelGroups();', sandbox);
  return sandbox.result;
}

test('groups company names and identifies duplicate URLs without deleting distinct roles', () => {
  const groups = evaluate([
    { company: 'Acme Technologies Pvt Ltd', title: 'Senior Software Engineer', location: 'Bengaluru, India', url: 'https://jobs.example/a?source=greenhouse', source: 'greenhouse', postedAt: '2026-12-10' },
    { company: 'Acme Technologies', title: 'Senior Software Engineer', location: 'Bengaluru, India', url: 'https://jobs.example/a?source=lever', source: 'lever', postedAt: '2026-12-10' },
    { company: 'Acme Technologies', title: 'Data Engineer', location: 'Pune, India', url: 'https://jobs.example/b', source: 'ashby', postedAt: '2026-12-11' },
  ]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].jobs.length, 2);
  assert.equal(groups[0].duplicateCount, 1);
  assert.equal(groups[0].sourceCount, 3);
  assert.ok(groups[0].roles.includes('Software Engineering'));
  assert.ok(groups[0].roles.includes('Data / Analytics'));
  assert.ok(groups[0].scoreBreakdown.every(x => Number.isFinite(x.points) && x.points <= x.max));
});

test('missing published dates receive no freshness points', () => {
  const groups = evaluate([
    { company: 'No Dates Inc', title: 'DevOps Engineer', location: 'India', url: 'https://jobs.example/no-date', source: 'greenhouse' },
  ]);
  assert.equal(groups[0].recentJobs, null);
  assert.equal(groups[0].scoreBreakdown.find(x => x.label === 'Published-date freshness').points, 0);
});

test('same employer with distinct job URLs is not collapsed', () => {
  const groups = evaluate([
    { company: 'Example Corp', title: 'Backend Engineer', location: 'India', url: 'https://jobs.example/1', source: 'greenhouse' },
    { company: 'Example Corp', title: 'Backend Engineer', location: 'India', url: 'https://jobs.example/2', source: 'lever' },
  ]);
  assert.equal(groups[0].jobs.length, 2);
  assert.equal(groups[0].duplicateCount, 0);
});

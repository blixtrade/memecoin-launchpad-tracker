import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run, csv, API } from '../index.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures.json', import.meta.url), 'utf8'));
const routes = {
  "/v1/memecoin/recent?limit=20": "recent",
  "/v1/memecoin/recent?launchpad=letsbonk&limit=5": "recent"
};
let calls = [];
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url));
  calls.push({ url: String(url), init });
  const name = routes[u.pathname + u.search] ?? routes[u.pathname];
  if (!name) return new Response(JSON.stringify({ error: { message: 'unexpected ' + u.pathname + u.search } }), { status: 404 });
  return new Response(JSON.stringify({ data: fx[name], cost_usd: 0.001, cached: false }), { status: 200, headers: { 'content-type': 'application/json' } });
};
process.env.MEMECOINAPI_KEY = 'c2a_test';

const cases = [
  {
    "args": {
      "_": []
    },
    "path": "/v1/memecoin/recent?limit=20",
    "body": null
  },
  {
    "args": {
      "_": [
        "letsbonk"
      ],
      "limit": "5"
    },
    "path": "/v1/memecoin/recent?launchpad=letsbonk&limit=5",
    "body": null
  }
];

for (const c of cases) {
  test('run ' + JSON.stringify(c.args), async () => {
    calls = [];
    const out = await run(c.args);
    assert.ok(out && out.text.length > 0, 'prints something');
    assert.ok(calls.some((x) => x.url === API + c.path), 'calls ' + c.path + ', got ' + calls.map((x) => x.url).join(', '));
    assert.equal(calls[0].init.headers.authorization, 'Bearer c2a_test');
    if (c.body) assert.deepEqual(JSON.parse(calls.find((x) => x.url === API + c.path).init.body), c.body);
  });
}

test('a missing key fails before any request', async () => {
  const k = process.env.MEMECOINAPI_KEY; delete process.env.MEMECOINAPI_KEY; calls = [];
  await assert.rejects(run(cases[0].args), (e) => e.code === 'missing_api_key');
  assert.equal(calls.length, 0);
  process.env.MEMECOINAPI_KEY = k;
});

test('an API error comes through with its message', async () => {
  const f = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'Out of credit', code: 'insufficient_credit' } }), { status: 402 });
  await assert.rejects(run(cases[0].args), /Out of credit/);
  globalThis.fetch = f;
});

test('--list-pads prints pads without any request', async () => {
  calls = [];
  const out = await run({ _: [], 'list-pads': true });
  assert.equal(calls.length, 0);
  assert.ok(out.text.includes('pumpfun'));
  assert.deepEqual(out.data.launchpads, out.text.split('\n'));
});

test('csv escapes commas, quotes and newlines', () => {
  const out = csv({ coins: [{ launchpad: 'pumpfun', symbol: 'A,"B"\nC', market_cap_usd: 1, holders: 2, graduated: false, created_at: '2026-01-01', mint: 'm' }] });
  assert.equal(out.split('\n')[0], 'launchpad,symbol,market_cap_usd,holders,graduated,created_at,mint');
  assert.ok(out.includes('"A,""B""\nC"'));
});

test('--csv returns csv text', async () => {
  const out = await run({ _: [], csv: true });
  assert.ok(out.text.startsWith('launchpad,symbol,'));
});

test('unknown launchpad fails before any request', async () => {
  calls = [];
  await assert.rejects(run({ _: ['nope'] }), /Unknown launchpad "nope"\. Valid launchpads:.*pumpfun/);
  assert.equal(calls.length, 0);
});

for (const limit of ['0', '51', 'abc', '2.5']) {
  test(`invalid --limit ${limit} fails before any request`, async () => {
    calls = [];
    await assert.rejects(run({ _: [], limit }), /--limit must be an integer between 1 and 50/);
    assert.equal(calls.length, 0);
  });
}

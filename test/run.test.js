import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run, API } from '../index.js';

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

test('filters graduated and min-mcap, rejects invalid', async () => {
  const coins = [
    { symbol: 'A', graduated: true, market_cap_usd: 50000 },
    { symbol: 'B', graduated: false, market_cap_usd: 90000 },
    { symbol: 'C', graduated: true, market_cap_usd: 100 },
    { symbol: 'D', graduated: true },
  ];
  const f = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ data: { coins } }), { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    assert.deepEqual((await run({ _: [], 'only-graduated': true })).data.coins.map((c) => c.symbol), ['A', 'C', 'D']);
    assert.deepEqual((await run({ _: [], 'min-mcap': '10000' })).data.coins.map((c) => c.symbol), ['A', 'B']);
    assert.deepEqual((await run({ _: [], 'only-graduated': true, 'min-mcap': 10000 })).data.coins.map((c) => c.symbol), ['A']);
    await assert.rejects(run({ _: [], 'min-mcap': 'abc' }), /--min-mcap/);
    await assert.rejects(run({ _: [], 'min-mcap': -1 }), /--min-mcap/);
  } finally { globalThis.fetch = f; }
});

// Hosted studio (ported from the cloud build): access codes, monthly plan limits, the daily cap and
// the /api routes, running the real D1 SQL on node:sqlite. No network: copy comes from the template
// engine or a fake Claude client.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHostedApi } from '../src/hosted/api.js';
import { d1Usage, makeAccessCode, normalizeCode, periods, sha256Hex, customerInsertSql, ALL } from '../src/hosted/access.js';
import { PLANS, planById } from '../app/lib/plans.js';
import { AnthropicProvider } from '../src/providers/anthropic.js';
import { openFakeD1 } from './fakes-d1.js';
import { rawBrief } from './helpers.js';
import worker from '../worker/index.js';

const probe = await openFakeD1();
const noSqlite = probe ? false : 'node:sqlite is not available in this Node version';
const NOW = new Date('2027-01-31T20:00:00Z'); // 01:30 on 1 Feb in India

async function setup({ plan = 'starter', env = {}, providerFor } = {}) {
  const db = await openFakeD1();
  const code = makeAccessCode();
  db.raw.exec(customerInsertSql({ id: 'cust-1', name: "Raju's Tiffins", plan, codeHash: await sha256Hex(normalizeCode(code)) }));
  const api = createHostedApi({ usage: d1Usage(db), env, providerFor, now: () => NOW });
  const call = (path, { method = 'GET', body, accessCode = code } = {}) =>
    api(new Request(`https://admitra.test${path}`, { method, headers: { 'x-access-code': accessCode, 'content-type': 'application/json' }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }));
  const readJson = async (res) => JSON.parse((await res.text()).trim());
  return { db, code, api, call, readJson };
}

test('access codes: 16 unambiguous characters in groups of four, normalised before hashing', () => {
  const code = makeAccessCode();
  assert.match(code, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
  assert.equal(normalizeCode(' abcd-efgh jkmn-pqrs '), 'ABCDEFGHJKMNPQRS');
  assert.notEqual(makeAccessCode(), makeAccessCode());
});

test('periods follow India time (month and day roll over at midnight IST)', () => {
  assert.deepEqual(periods(NOW), { month: '2027-02', day: '2027-02-01' });
  assert.deepEqual(periods(new Date('2027-01-31T18:00:00Z')), { month: '2027-01', day: '2027-01-31' });
});

test('plans carry over from the cloud build', () => {
  assert.deepEqual(PLANS.map((p) => [p.id, p.price, p.generations]), [['starter', 1499, 30], ['business', 4999, 30], ['premium', 9999, 60]]);
  assert.equal(planById('nope'), null);
});

test('customer SQL quotes names safely', () => {
  assert.match(customerInsertSql({ id: 'x', name: "O'Brien'); DROP TABLE customers; --", plan: 'starter', codeHash: 'h' }), /'O''Brien''\); DROP TABLE customers; --'/);
});

test('generate writes an ad with the template engine and counts it', { skip: noSqlite }, async () => {
  const { call, readJson } = await setup();
  const res = await call('/api/generate', { method: 'POST', body: rawBrief() });
  assert.equal(res.status, 200);
  const body = await readJson(res);
  assert.equal(body.ad.meta.provider, 'template');
  assert.equal(body.ad.script.totalSec, 20);
  assert.ok(body.ad.script.scenes.every((s) => s.voiceover.needsNativeReview));
  assert.deepEqual([body.used, body.limit, body.plan], [1, 30, 'Starter']);
  const usage = await readJson(await call('/api/usage'));
  assert.deepEqual(usage, { name: "Raju's Tiffins", plan: 'Starter', month: '2027-02', used: 1, limit: 30 });
});

test('wrong, missing or inactive codes are refused', { skip: noSqlite }, async () => {
  const { db, code, call } = await setup();
  assert.equal((await call('/api/generate', { method: 'POST', body: rawBrief(), accessCode: 'AAAA-BBBB-CCCC-DDDD' })).status, 401);
  assert.equal((await call('/api/generate', { method: 'POST', body: rawBrief(), accessCode: '' })).status, 401);
  assert.equal((await call('/api/usage', { accessCode: code.toLowerCase() })).status, 200);
  db.raw.exec("UPDATE customers SET active = 0");
  assert.equal((await call('/api/usage')).status, 401);
});

test('an invalid brief returns the reasons and is not counted', { skip: noSqlite }, async () => {
  const { call, readJson } = await setup();
  const res = await call('/api/generate', { method: 'POST', body: rawBrief({ phone: 'abc', length_seconds: 500 }) });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.ok(body.problems.some((p) => /phone/.test(p)));
  assert.equal((await readJson(await call('/api/usage'))).used, 0);
  assert.equal((await call('/api/generate', { method: 'POST', body: '{not json' })).status, 400);
  assert.equal((await call('/api/generate', { method: 'POST', body: JSON.stringify({ ...rawBrief(), audience: 'x'.repeat(9000) }) })).status, 413);
});

test('the monthly plan limit stops the pack after the last one', { skip: noSqlite }, async () => {
  const { db, call, readJson } = await setup();
  db.raw.exec("INSERT INTO usage (customer_id, period, generations) VALUES ('cust-1', '2027-02', 29)");
  assert.equal((await call('/api/generate', { method: 'POST', body: rawBrief() })).status, 200);
  const res = await call('/api/generate', { method: 'POST', body: rawBrief() });
  assert.equal(res.status, 429);
  assert.match((await res.json()).error, /all 30 ad packs in your Starter plan/);
  assert.equal((await readJson(await call('/api/usage'))).used, 30);
  // the refused pack did not use up the site-wide daily counter either
  assert.equal(db.raw.prepare('SELECT generations FROM usage WHERE customer_id = ? AND period = ?').get(ALL, '2027-02-01').generations, 1);
});

test('the site-wide daily cap applies to everyone', { skip: noSqlite }, async () => {
  const { call } = await setup({ env: { DAILY_GENERATION_CAP: '1' } });
  assert.equal((await call('/api/generate', { method: 'POST', body: rawBrief() })).status, 200);
  const res = await call('/api/generate', { method: 'POST', body: rawBrief() });
  assert.equal(res.status, 429);
  assert.match((await res.json()).error, /today's limit/);
});

test('with a key, Claude writes the copy (fake client) and token counts are logged', { skip: noSqlite }, async () => {
  const brief = rawBrief();
  const fakeClient = {
    beta: {
      messages: {
        async create() {
          // Use the template engine's copy as the "model" reply so it passes validation and the fact guard.
          const { TemplateProvider } = await import('../src/providers/template.js');
          const { normalizeBrief } = await import('../src/brief.js');
          const { planScenes } = await import('../src/timing.js');
          const b = normalizeBrief(brief);
          const copy = await new TemplateProvider().generateCopy(b, planScenes({ lengthSeconds: b.lengthSeconds, factCount: b.facts.length }));
          return { stop_reason: 'end_turn', usage: { input_tokens: 1200, output_tokens: 3400 }, content: [{ type: 'text', text: JSON.stringify(copy) }] };
        },
      },
    },
  };
  const { db, call, readJson } = await setup({
    env: { ANTHROPIC_API_KEY: 'test-key-not-real' },
    providerFor: () => new AnthropicProvider({ client: fakeClient, model: 'claude-opus-5-5' }),
  });
  const body = await readJson(await call('/api/generate', { method: 'POST', body: brief }));
  assert.equal(body.ad.meta.provider, 'anthropic');
  const log = db.raw.prepare('SELECT customer_id, model, input_tokens, output_tokens FROM generations').all();
  assert.deepEqual(log.map((r) => ({ ...r })), [{ customer_id: 'cust-1', model: 'anthropic:claude-opus-5-5', input_tokens: 1200, output_tokens: 3400 }]);
});

test('a pack that fails is given back to the plan and the daily cap', { skip: noSqlite }, async () => {
  const failing = { name: 'broken', generateCopy: async () => { throw new Error('boom'); } };
  // The template provider never falls back, so make the failing provider look like the template engine.
  failing.name = 'template';
  const { db, call, readJson } = await setup({ providerFor: () => failing });
  const err = console.error;
  console.error = () => {};
  let body;
  try {
    body = await readJson(await call('/api/generate', { method: 'POST', body: rawBrief() }));
  } finally {
    console.error = err;
  }
  assert.match(body.error, /Something went wrong/);
  assert.equal((await readJson(await call('/api/usage'))).used, 0);
  assert.equal(db.raw.prepare('SELECT generations FROM usage WHERE customer_id = ?').get(ALL).generations, 0);
});

test('health reports the mode without secrets; unknown routes 404; wrong methods 405', async () => {
  const api = createHostedApi({ usage: null, env: { ANTHROPIC_API_KEY: 'secret-value' } });
  const res = await api(new Request('https://admitra.test/api/health'));
  const text = await res.text();
  assert.deepEqual(JSON.parse(text), { mode: 'claude', access: 'code', database: false });
  assert.ok(!text.includes('secret-value'));
  assert.equal((await api(new Request('https://admitra.test/api/nope'))).status, 404);
  assert.equal((await api(new Request('https://admitra.test/api/generate'))).status, 405);
  assert.equal((await api(new Request('https://admitra.test/api/generate', { method: 'POST', body: '{}' }))).status, 503);
});

test('the Worker sends /api/* to the hosted API and everything else to the static assets', async () => {
  const seen = [];
  const env = { ASSETS: { fetch: async (req) => { seen.push(new URL(req.url).pathname); return new Response('asset'); } } };
  assert.equal(await (await worker.fetch(new Request('https://admitra.test/'), env)).text(), 'asset');
  const health = await worker.fetch(new Request('https://admitra.test/api/health'), env);
  assert.deepEqual(await health.json(), { mode: 'template', access: 'code', database: false });
  assert.deepEqual(seen, ['/']);
});

test('a slow pack keeps the connection open with spaces, then sends valid JSON', { skip: noSqlite }, async () => {
  const { TemplateProvider } = await import('../src/providers/template.js');
  const slow = new TemplateProvider();
  const inner = slow.generateCopy.bind(slow);
  slow.generateCopy = async (...a) => { await new Promise((r) => setTimeout(r, 60)); return inner(...a); };
  const db = await openFakeD1();
  const code = makeAccessCode();
  db.raw.exec(customerInsertSql({ id: 'c2', name: 'Slow Shop', plan: 'premium', codeHash: await sha256Hex(normalizeCode(code)) }));
  const api = createHostedApi({ usage: d1Usage(db), providerFor: () => slow, now: () => NOW, keepAliveMs: 10 });
  const res = await api(new Request('https://admitra.test/api/generate', { method: 'POST', headers: { 'x-access-code': code }, body: JSON.stringify(rawBrief()) }));
  const text = await res.text();
  assert.match(text, /^ +\{/);
  assert.equal(JSON.parse(text).limit, 60);
});

test('scripts/new-customer.js makes a code whose hash the API accepts', { skip: noSqlite }, async () => {
  const { newCustomer } = await import('../scripts/new-customer.js');
  const { code, sql } = await newCustomer("Lakshmi's Sweets", 'business');
  const db = await openFakeD1();
  db.raw.exec(sql);
  const api = createHostedApi({ usage: d1Usage(db), now: () => NOW });
  const res = await api(new Request('https://admitra.test/api/usage', { headers: { 'x-access-code': code } }));
  assert.deepEqual(await res.json(), { name: "Lakshmi's Sweets", plan: 'Business', month: '2027-02', used: 0, limit: 30 });
  await assert.rejects(newCustomer('X', 'gold'), /Usage/);
});

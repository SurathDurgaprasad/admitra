// Hosted studio: free for everyone, bring your own Claude key (X-Anthropic-Key), rate limit, CORS,
// the Worker and the Node server. No network: copy comes from the template engine or a fake Claude client.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHostedApi, describeClaudeError, corsHeaders, PAGES_ORIGIN } from '../src/hosted/api.js';
import { createRateLimiter, clientId } from '../src/hosted/limits.js';
import { createHostedServer, staticFile } from '../src/hosted/node-server.js';
import { AnthropicProvider } from '../src/providers/anthropic.js';
import { TemplateProvider } from '../src/providers/template.js';
import { normalizeBrief } from '../src/brief.js';
import { planScenes } from '../src/timing.js';
import { ENGINE_FILES } from '../src/engine-files.js';
import { rawBrief } from './helpers.js';
import worker from '../worker/index.js';

const VISITOR_KEY = 'sk-ant-visitor-0000000000000000000000-not-real';
const SERVER_KEY = 'sk-ant-server-1111111111111111111111-not-real';

/** A fake Anthropic client whose reply is the template engine's copy, so it passes validation and the fact guard. */
function fakeClient() {
  const calls = [];
  return {
    calls,
    beta: {
      messages: {
        async create(req) {
          calls.push(req);
          const b = normalizeBrief(rawBrief());
          const copy = await new TemplateProvider().generateCopy(b, planScenes({ lengthSeconds: b.lengthSeconds, factCount: b.facts.length }));
          return { stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 20 }, content: [{ type: 'text', text: JSON.stringify(copy) }] };
        },
      },
    },
  };
}

/** providerFor that records which key each request was given, and answers with a fake Claude client. */
function recordingProviders(client = fakeClient()) {
  const keys = [];
  return {
    keys,
    client,
    providerFor: ({ apiKey, model }) => {
      keys.push(apiKey ?? null);
      return apiKey ? new AnthropicProvider({ client, model }) : new TemplateProvider();
    },
  };
}

function caller(api) {
  return (path, { method = 'GET', body, headers = {} } = {}) =>
    api(new Request(`https://admitra.test${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }));
}
const readJson = async (res) => JSON.parse((await res.text()).trim());

/** Runs fn with console output captured, and returns everything that was printed. */
async function captureLogs(fn) {
  const printed = [];
  const saved = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of Object.keys(saved)) console[k] = (...a) => printed.push(a.map(String).join(' '));
  try { await fn(); } finally { Object.assign(console, saved); }
  return printed.join('\n');
}

test('no key header: the template engine writes the ad, free and without any account', async () => {
  const p = recordingProviders();
  const call = caller(createHostedApi({ providerFor: p.providerFor }));
  const res = await call('/api/generate', { method: 'POST', body: rawBrief() });
  assert.equal(res.status, 200);
  const body = await readJson(res);
  assert.equal(body.ad.meta.provider, 'template');
  assert.equal(body.usedKey, 'none');
  assert.equal(body.ad.script.totalSec, 20);
  assert.ok(body.ad.script.scenes.every((s) => s.voiceover.needsNativeReview));
  assert.deepEqual(p.keys, [null]);
  assert.equal(p.client.calls.length, 0);
});

test('with X-Anthropic-Key, Claude writes the ad with the visitor key for that request only', async () => {
  const p = recordingProviders();
  const call = caller(createHostedApi({ providerFor: p.providerFor }));
  const body = await readJson(await call('/api/generate', { method: 'POST', body: rawBrief(), headers: { 'x-anthropic-key': ` ${VISITOR_KEY} ` } }));
  assert.equal(body.ad.meta.provider, 'anthropic');
  assert.equal(body.ad.meta.model, 'claude-opus-5-5');
  assert.equal(body.usedKey, 'yours');
  assert.equal(p.client.calls.length, 1);
  // the next request without the header is back on the templates: nothing was kept
  const next = await readJson(await call('/api/generate', { method: 'POST', body: rawBrief() }));
  assert.equal(next.ad.meta.provider, 'template');
  assert.deepEqual(p.keys, [VISITOR_KEY, null]);
});

test('the default provider builds the SDK client from the header key, lazily and per request', () => {
  const provider = new AnthropicProvider({ apiKey: VISITOR_KEY, model: 'claude-opus-5-5' });
  assert.equal(provider.apiKey, VISITOR_KEY);
  assert.equal(provider.client, undefined);
});

test('a server ANTHROPIC_API_KEY is ignored unless USE_SERVER_KEY=1, and a visitor key always wins', async () => {
  const off = recordingProviders();
  const callOff = caller(createHostedApi({ env: { ANTHROPIC_API_KEY: SERVER_KEY }, providerFor: off.providerFor }));
  assert.equal((await readJson(await callOff('/api/generate', { method: 'POST', body: rawBrief() }))).ad.meta.provider, 'template');
  assert.deepEqual(off.keys, [null]);

  const on = recordingProviders();
  const callOn = caller(createHostedApi({ env: { ANTHROPIC_API_KEY: SERVER_KEY, USE_SERVER_KEY: '1' }, providerFor: on.providerFor }));
  assert.equal((await readJson(await callOn('/api/generate', { method: 'POST', body: rawBrief() }))).usedKey, 'server');
  assert.equal((await readJson(await callOn('/api/generate', { method: 'POST', body: rawBrief(), headers: { 'x-anthropic-key': VISITOR_KEY } }))).usedKey, 'yours');
  assert.deepEqual(on.keys, [SERVER_KEY, VISITOR_KEY]);
});

test('the key never appears in responses or logs, even when Claude fails with it in the error', async () => {
  const leaky = {
    beta: {
      messages: {
        async create() {
          const err = new Error(`401 invalid x-api-key ${VISITOR_KEY}`);
          err.status = 401;
          err.headers = { 'x-api-key': VISITOR_KEY };
          throw err;
        },
      },
    },
  };
  const api = createHostedApi({ providerFor: ({ apiKey, model }) => (apiKey ? new AnthropicProvider({ client: leaky, model }) : new TemplateProvider()) });
  const call = caller(api);
  let text = '';
  let healthText = '';
  const logs = await captureLogs(async () => {
    const res = await call('/api/generate', { method: 'POST', body: rawBrief(), headers: { 'x-anthropic-key': VISITOR_KEY } });
    text = await res.text();
    healthText = await (await call('/api/health', { headers: { 'x-anthropic-key': VISITOR_KEY } })).text();
  });
  const body = JSON.parse(text.trim());
  // the ad still arrives, written by the templates, with a plain reason
  assert.equal(body.ad.meta.provider, 'template');
  assert.ok(body.ad.warnings.some((w) => /Claude did not accept the API key/.test(w)), body.ad.warnings.join('\n'));
  for (const out of [text, healthText, logs]) {
    assert.ok(!out.includes(VISITOR_KEY), 'key leaked');
    assert.ok(!out.includes('sk-ant-visitor'), 'part of the key leaked');
  }
});

test('a malformed key header is refused without echoing it', async () => {
  const call = caller(createHostedApi());
  const res = await call('/api/generate', { method: 'POST', body: rawBrief(), headers: { 'x-anthropic-key': 'sk-ant with spaces' } });
  assert.equal(res.status, 400);
  const text = await res.text();
  assert.match(text, /doesn't look like a Claude API key/);
  assert.ok(!text.includes('with spaces'));
});

test('an invalid, unreadable or oversized brief is refused with the reasons', async () => {
  const call = caller(createHostedApi());
  const res = await call('/api/generate', { method: 'POST', body: rawBrief({ phone: 'abc', length_seconds: 500 }) });
  assert.equal(res.status, 400);
  assert.ok((await res.json()).problems.some((p) => /phone/.test(p)));
  assert.equal((await call('/api/generate', { method: 'POST', body: '{not json' })).status, 400);
  assert.equal((await call('/api/generate', { method: 'POST', body: JSON.stringify({ ...rawBrief(), audience: 'x'.repeat(9000) }) })).status, 413);
});

test('the rate limit stops one address after its share and leaves others alone', async () => {
  const call = caller(createHostedApi({ env: { RATE_LIMIT_PER_HOUR: '2' } }));
  const from = (ip) => ({ method: 'POST', body: rawBrief(), headers: { 'x-forwarded-for': `${ip}, 10.0.0.1` } });
  assert.equal((await call('/api/generate', from('203.0.113.5'))).status, 200);
  assert.equal((await call('/api/generate', from('203.0.113.5'))).status, 200);
  const res = await call('/api/generate', from('203.0.113.5'));
  assert.equal(res.status, 429);
  assert.ok(Number(res.headers.get('retry-after')) > 0);
  assert.match((await res.json()).error, /Try again in \d+ minutes?/);
  assert.equal((await call('/api/generate', from('198.51.100.7'))).status, 200);
});

test('a pack that fails on our side is given back to the rate limit', async () => {
  const failing = { name: 'template', generateCopy: async () => { throw new Error('boom'); } };
  const limiter = createRateLimiter({ limit: 1 });
  const call = caller(createHostedApi({ providerFor: () => failing, limiter }));
  let body;
  await captureLogs(async () => { body = await readJson(await call('/api/generate', { method: 'POST', body: rawBrief() })); });
  assert.match(body.error, /Something went wrong/);
  assert.equal(limiter.take('local').ok, true); // the failed pack did not use up the only turn
});

test('rate limiter: sliding window per client, with the wait reported', () => {
  let t = 0;
  const l = createRateLimiter({ limit: 2, windowMs: 1000, now: () => t });
  assert.equal(l.take('a').ok, true);
  t = 400;
  assert.equal(l.take('a').ok, true);
  assert.deepEqual(l.take('a'), { ok: false, retryAfterSec: 1 });
  t = 1001;
  assert.equal(l.take('a').ok, true);
  assert.equal(clientId(new Request('https://x.test', { headers: { 'cf-connecting-ip': '192.0.2.1' } })), '192.0.2.1');
  assert.equal(clientId(new Request('https://x.test')), 'local');
});

test('describeClaudeError gives short reasons without the request', () => {
  assert.equal(describeClaudeError({ status: 401, message: 'secret stuff' }), 'Claude did not accept the API key');
  assert.equal(describeClaudeError({ status: 429 }), 'this API key has reached its rate or spending limit');
  assert.equal(describeClaudeError({ status: 500 }), 'Claude answered with an error (HTTP 500)');
  assert.equal(describeClaudeError(new Error('Anthropic provider: response was not valid JSON')), 'response was not valid JSON');
  assert.equal(describeClaudeError(new Error('fetch failed for something')), 'Claude could not be reached');
});

test('health reports the mode without secrets; unknown routes 404; wrong methods 405', async () => {
  const api = createHostedApi({ env: { ANTHROPIC_API_KEY: SERVER_KEY } });
  const text = await (await api(new Request('https://admitra.test/api/health'))).text();
  assert.deepEqual(JSON.parse(text), { ok: true, byok: true, mode: 'template', model: 'claude-opus-5-5' });
  assert.ok(!text.includes(SERVER_KEY));
  const on = await (await createHostedApi({ env: { ANTHROPIC_API_KEY: SERVER_KEY, USE_SERVER_KEY: '1' } })(new Request('https://admitra.test/api/health'))).text();
  assert.equal(JSON.parse(on).mode, 'claude');
  assert.ok(!on.includes(SERVER_KEY));
  assert.equal((await api(new Request('https://admitra.test/api/nope'))).status, 404);
  assert.equal((await api(new Request('https://admitra.test/api/generate'))).status, 405);
});

test('CORS: the GitHub Pages site and localhost may call the API with the key header; others may not', async () => {
  const api = createHostedApi({ env: { ALLOWED_ORIGINS: 'https://example.org/' } });
  const pre = await api(new Request('https://admitra.test/api/generate', { method: 'OPTIONS', headers: { origin: PAGES_ORIGIN, 'access-control-request-headers': 'content-type,x-anthropic-key' } }));
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), PAGES_ORIGIN);
  assert.match(pre.headers.get('access-control-allow-headers'), /x-anthropic-key/);
  assert.match(pre.headers.get('access-control-allow-methods'), /POST/);
  const health = await api(new Request('https://admitra.test/api/health', { headers: { origin: 'http://localhost:5173' } }));
  assert.equal(health.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.equal(corsHeaders(new Request('https://x.test', { headers: { origin: 'https://example.org' } }), { ALLOWED_ORIGINS: 'https://example.org/' })['access-control-allow-origin'], 'https://example.org');
  const evil = await api(new Request('https://admitra.test/api/health', { headers: { origin: 'https://evil.example' } }));
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  assert.equal(corsHeaders(new Request('https://x.test', { headers: { origin: 'http://localhost.evil.example' } }))['access-control-allow-origin'], undefined);
});

test('the Worker sends /api/* to the hosted API and everything else to the static assets', async () => {
  const seen = [];
  const env = { ASSETS: { fetch: async (req) => { seen.push(new URL(req.url).pathname); return new Response('asset'); } } };
  assert.equal(await (await worker.fetch(new Request('https://admitra.test/'), env)).text(), 'asset');
  const health = await worker.fetch(new Request('https://admitra.test/api/health'), env);
  assert.equal((await health.json()).byok, true);
  assert.deepEqual(seen, ['/']);
});

test('a slow pack keeps the connection open with spaces, then sends valid JSON', async () => {
  const slow = new TemplateProvider();
  const inner = slow.generateCopy.bind(slow);
  slow.generateCopy = async (...a) => { await new Promise((r) => setTimeout(r, 60)); return inner(...a); };
  const api = createHostedApi({ providerFor: () => slow, keepAliveMs: 10 });
  const res = await api(new Request('https://admitra.test/api/generate', { method: 'POST', body: JSON.stringify(rawBrief()) }));
  const text = await res.text();
  assert.match(text, /^ +\{/);
  assert.equal(JSON.parse(text).ad.meta.provider, 'template');
});

test('the Node studio server serves the page, the browser engine and the API, and nothing else', async () => {
  const p = recordingProviders();
  const server = createHostedServer({ api: createHostedApi({ providerFor: p.providerFor }) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await fetch(base + '/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.match(await page.text(), /Your Claude API key/);
    for (const f of ['config.js', 'app.js', 'styles.css', 'lib/key-store.js', ...ENGINE_FILES.map((e) => `engine/${e}`)]) {
      const r = await fetch(`${base}/${f}`);
      assert.equal(r.status, 200, f);
      await r.arrayBuffer();
    }
    for (const bad of ['/engine/cli.js', '/engine/hosted/api.js', '/_headers', '/../package.json', '/%2e%2e/package.json', '/lib/..%2f..%2fsrc/cli.js']) {
      const r = await fetch(base + bad);
      assert.equal(r.status, 404, bad);
      await r.arrayBuffer();
    }
    const res = await fetch(base + '/api/generate', { method: 'POST', headers: { 'content-type': 'application/json', 'x-anthropic-key': VISITOR_KEY, origin: PAGES_ORIGIN }, body: JSON.stringify(rawBrief()) });
    assert.equal(res.headers.get('access-control-allow-origin'), PAGES_ORIGIN);
    const body = JSON.parse((await res.text()).trim());
    assert.equal(body.ad.meta.provider, 'anthropic');
    assert.deepEqual(p.keys, [VISITOR_KEY]);
  } finally {
    await new Promise((r) => server.close(r));
  }
  assert.equal(staticFile('/engine/generate.js').endsWith('src/generate.js'), true);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStudioServer } from '../src/server.js';
import { tmpDir } from './helpers.js';

async function withServer(fn) {
  const server = createStudioServer({ outputRoot: tmpDir('admitra-web-'), render: false });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { await new Promise((r) => server.close(r)); }
}
const form = (o) => new URLSearchParams(o).toString();
const valid = {
  business_name: 'Test Bakery', business_name_te: '', offer: 'Fresh bread every morning', audience: 'Families nearby',
  tone: 'friendly', length_seconds: '15', call_to_action: 'Call to order', phone: '+91 90000 00077', facts: 'Open at 7 AM | ఉదయం 7కి తెరుస్తాం',
};

test('serves the brief form', async () => withServer(async (base) => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  const html = await res.text();
  for (const name of ['business_name', 'offer', 'audience', 'tone', 'length_seconds', 'call_to_action', 'phone', 'facts']) assert.ok(html.includes(`name="${name}"`), name);
}));

test('POST /generate builds an ad and links to the outputs', async () => withServer(async (base) => {
  const res = await fetch(base + '/generate', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form(valid) });
  assert.equal(res.status, 200);
  const html = await res.text();
  const link = html.match(/href="(\/outputs\/[^"]+\/review\/review\.html)"/);
  assert.ok(link, 'review link');
  const page = await fetch(base + link[1]);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /ఉదయం 7కి తెరుస్తాం/);
}));

test('invalid briefs are rejected with the reasons shown on the form', async () => withServer(async (base) => {
  const res = await fetch(base + '/generate', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ ...valid, phone: 'abc', length_seconds: '500' }) });
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.match(html, /phone/);
  assert.match(html, /length_seconds/);
}));

test('static file serving refuses path traversal', async () => withServer(async (base) => {
  const res = await fetch(base + '/outputs/..%2f..%2fpackage.json');
  assert.ok([400, 404].includes(res.status));
}));

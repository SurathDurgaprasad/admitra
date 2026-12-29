// Studio page helpers (app/lib), shared by the hosted page and the local web form.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { formToRawBrief } from '../app/lib/brief-form.js';
import { readAdResponse, scriptRows, adLines } from '../app/lib/view.js';
import { createKeyStore, looksLikeKey, aiHeaders, apiUrl, KEY_NAME } from '../app/lib/key-store.js';
import { buildPages } from '../scripts/build-pages.js';
import { ENGINE_FILES } from '../src/engine-files.js';
import { normalizeBrief } from '../src/brief.js';
import { generateAd } from '../src/generate.js';
import { ROOT, rawBrief, tmpDir } from './helpers.js';

const html = fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8');

test('the studio form has every field formToRawBrief reads, and its brief validates', () => {
  for (const name of ['business_name', 'business_name_te', 'offer', 'offer_te', 'audience', 'audience_te', 'call_to_action', 'call_to_action_te', 'phone', 'length_seconds', 'facts', 'hashtags']) {
    assert.ok(html.includes(`name="${name}"`), name);
  }
  const form = new URLSearchParams({ business_name: 'Test Bakery', offer: 'Fresh bread every morning', audience: 'Families nearby', call_to_action: 'Call to order', phone: '+91 90000 00077', length_seconds: '15', tone: 'festive', facts: 'Open at 7 AM\nParcel available', hashtags: 'TestBakery, Bread' });
  const raw = formToRawBrief(form);
  assert.deepEqual(raw.facts, [{ en: 'Open at 7 AM' }, { en: 'Parcel available' }]);
  assert.deepEqual(raw.hashtags, ['TestBakery', 'Bread']);
  assert.equal(normalizeBrief(raw).tone, 'festive');
});

test('app/ has no Telugu script, so NATIVE_REVIEW.md stays complete', () => {
  for (const f of fs.readdirSync(path.join(ROOT, 'app'), { recursive: true }).filter((n) => /\.(html|js|css)$/.test(n))) {
    assert.equal(/[ఀ-౿]/.test(fs.readFileSync(path.join(ROOT, 'app', f), 'utf8')), false, f);
  }
});

test('readAdResponse handles leading keep-alive spaces, errors sent with 200, and problems', () => {
  assert.deepEqual(readAdResponse(200, '   {"ad":{"x":1},"used":1}'), { ok: true, result: { ad: { x: 1 }, used: 1 } });
  assert.deepEqual(readAdResponse(200, '  {"error":"Something went wrong while writing the ad. Try again."}'), { ok: false, message: 'Something went wrong while writing the ad. Try again.' });
  assert.equal(readAdResponse(400, '{"error":"Fix the brief and try again.","problems":["phone is invalid"]}').message, 'Fix the brief and try again. phone is invalid.');
  assert.equal(readAdResponse(502, '<html>').ok, false);
});

test('scriptRows and adLines cover the whole generated ad', async () => {
  const ad = await generateAd(normalizeBrief(rawBrief({ length_seconds: 30 })));
  const rows = scriptRows(ad);
  assert.equal(rows.length, ad.script.scenes.length);
  assert.equal(rows[0].time.split(' to ')[0], '0:00');
  assert.equal(rows.at(-1).time.split(' to ')[1], '0:30');
  const lines = adLines(ad);
  assert.equal(lines.captions.length, 2);
  assert.ok(lines.whatsapp.length >= 3);
  assert.ok(lines.poster.at(-1).en.endsWith('+91 90000 00099'));
  for (const l of [...lines.poster, ...lines.captions, ...lines.whatsapp]) assert.ok(l.te && l.en);
});

/** A stand-in for sessionStorage / localStorage. */
function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}
const KEY = 'sk-ant-api00-abcdefghijklmnopqrstuvwxyz-not-real';

test('the Claude key is kept for the tab unless "Remember on this device" is ticked', () => {
  const session = memoryStorage();
  const local = memoryStorage();
  const keys = createKeyStore({ session, local });
  assert.equal(keys.get(), '');
  assert.equal(keys.save(`  ${KEY} `, false), true);
  assert.equal(session.getItem(KEY_NAME), KEY);
  assert.equal(local.getItem(KEY_NAME), null);
  assert.equal(keys.remembered(), false);
  keys.save(KEY, true);
  assert.equal(session.getItem(KEY_NAME), null);
  assert.equal(local.getItem(KEY_NAME), KEY);
  assert.equal(keys.remembered(), true);
  assert.equal(keys.get(), KEY);
  keys.clear();
  assert.equal(keys.get(), '');
  assert.equal(session.m.size + local.m.size, 0);
});

test('a browser that refuses storage is reported, not thrown', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const keys = createKeyStore({ session: broken, local: broken });
  assert.equal(keys.save(KEY, false), false);
  assert.equal(keys.get(), '');
});

test('the key goes only in the X-Anthropic-Key header, and API paths work under /admitra/ on Pages', () => {
  assert.deepEqual(aiHeaders(''), { 'content-type': 'application/json' });
  assert.deepEqual(aiHeaders(KEY), { 'content-type': 'application/json', 'x-anthropic-key': KEY });
  assert.equal(apiUrl('', 'api/generate'), 'api/generate');
  assert.equal(apiUrl('https://someone-admitra.hf.space/', 'api/health'), 'https://someone-admitra.hf.space/api/health');
  assert.equal(looksLikeKey(KEY), true);
  assert.equal(looksLikeKey('sk-ant with space'), false);
  assert.equal(looksLikeKey('short'), false);
});

test('the key dialog has the required controls and is never prefilled', () => {
  assert.match(html, /<input id="key-input" type="password"/);
  assert.doesNotMatch(html, /id="key-input"[^>]*value=/);
  assert.match(html, /<input type="checkbox" id="key-remember">/); // unticked by default
  assert.match(html, /Your key stays in this browser\. It is sent only with your own AI requests and is never stored on our server\./);
  assert.match(html, /href="https:\/\/platform\.claude\.com\/settings\/keys"/);
  assert.match(html, /id="key-remove"/);
  const js = fs.readFileSync(path.join(ROOT, 'app', 'app.js'), 'utf8');
  assert.match(js, /keyInput\.value = ''; \/\/ never prefilled/);
  assert.doesNotMatch(js, /console\.(log|info|debug)/);
  assert.match(js, /Template mode/);
});

test('every local file the studio page references exists', () => {
  const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|mailto:)/.test(u));
  assert.ok(refs.includes('config.js') && refs.includes('app.js') && refs.includes('styles.css'));
  for (const r of refs) assert.ok(fs.existsSync(path.join(ROOT, 'app', r)), r);
  const js = fs.readFileSync(path.join(ROOT, 'app', 'app.js'), 'utf8');
  for (const [, rel] of js.matchAll(/(?:from|import\()\s*'\.\/(lib\/[^']+)'/g)) assert.ok(fs.existsSync(path.join(ROOT, 'app', rel)), rel);
});

test('the Pages build has the page, the browser engine (with no Node imports) and an optional apiBase', async () => {
  const out = tmpDir('admitra-pages-');
  buildPages(out, { apiBase: '' });
  for (const f of ['index.html', 'app.js', 'config.js', 'styles.css', '.nojekyll', ...ENGINE_FILES.map((e) => `engine/${e}`)]) assert.ok(fs.existsSync(path.join(out, f)), f);
  assert.equal(fs.existsSync(path.join(out, '_headers')), false);
  for (const e of ENGINE_FILES) assert.doesNotMatch(fs.readFileSync(path.join(out, 'engine', e), 'utf8'), /from '(node:|[a-z@])/, e);
  // the copied engine writes an ad on its own, as it will in the browser
  const { generateAd } = await import(pathToFileURL(path.join(out, 'engine', 'generate.js')).href);
  const { normalizeBrief: norm } = await import(pathToFileURL(path.join(out, 'engine', 'brief-core.js')).href);
  const ad = await generateAd(norm(rawBrief()));
  assert.equal(ad.meta.provider, 'template');
  buildPages(out, { apiBase: 'https://someone-admitra.hf.space/' });
  assert.match(fs.readFileSync(path.join(out, 'config.js'), 'utf8'), /apiBase: "https:\/\/someone-admitra\.hf\.space"/);
  assert.throws(() => buildPages(out, { apiBase: 'javascript:alert(1)' }), /https/);
});

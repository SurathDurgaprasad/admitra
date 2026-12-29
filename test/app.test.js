// Studio page helpers (app/lib), shared by the hosted page and the local web form.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { formToRawBrief } from '../app/lib/brief-form.js';
import { readAdResponse, scriptRows, adLines } from '../app/lib/view.js';
import { normalizeBrief } from '../src/brief.js';
import { generateAd } from '../src/generate.js';
import { ROOT, rawBrief } from './helpers.js';

const html = fs.readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8');

test('the studio form has every field formToRawBrief reads, and its brief validates', () => {
  for (const name of ['business_name', 'business_name_te', 'offer', 'offer_te', 'audience', 'audience_te', 'call_to_action', 'call_to_action_te', 'phone', 'length_seconds', 'facts', 'hashtags', 'access']) {
    assert.ok(html.includes(`name="${name}"`), name);
  }
  const form = new URLSearchParams({ business_name: 'Test Bakery', offer: 'Fresh bread every morning', audience: 'Families nearby', call_to_action: 'Call to order', phone: '+91 90000 00077', length_seconds: '15', tone: 'festive', facts: 'Open at 7 AM\nParcel available', hashtags: 'TestBakery, Bread' });
  const raw = formToRawBrief(form);
  assert.deepEqual(raw.facts, [{ en: 'Open at 7 AM' }, { en: 'Parcel available' }]);
  assert.deepEqual(raw.hashtags, ['TestBakery', 'Bread']);
  assert.equal(normalizeBrief(raw).tone, 'festive');
});

test('app/ has no Telugu script, so NATIVE_REVIEW.md stays complete', () => {
  for (const f of ['index.html', 'app.js', 'styles.css', 'lib/brief-form.js', 'lib/plans.js', 'lib/view.js']) {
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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateAd, guardedContent } from '../src/generate.js';
import { TemplateProvider } from '../src/providers/template.js';
import { loadBrief, hasTelugu } from '../src/brief.js';
import { findViolations } from '../src/factGuard.js';
import { fixture, EXAMPLE_BRIEF } from './helpers.js';

const briefs = () => [loadBrief(EXAMPLE_BRIEF), loadBrief(fixture('harivillu-sarees.yaml')), loadBrief(fixture('chinni-mobile.json'))];

test('script scene timings add up to the requested length', async () => {
  for (const b of briefs()) {
    const ad = await generateAd(b);
    assert.equal(ad.script.scenes.reduce((s, x) => s + x.durationSec, 0), b.lengthSeconds);
    assert.equal(ad.script.totalSec, b.lengthSeconds);
  }
});

test('every scene has visual, Telugu voiceover and on-screen text, each with an English meaning and review flag', async () => {
  const ad = await generateAd(loadBrief(EXAMPLE_BRIEF));
  for (const s of ad.script.scenes) {
    assert.ok(s.visual.length > 10);
    for (const line of [s.voiceover, s.onscreen]) {
      assert.ok(hasTelugu(line.te), `Telugu expected in ${line.te}`);
      assert.ok(line.en && !hasTelugu(line.en), 'English meaning expected');
      assert.equal(line.needsNativeReview, true);
    }
  }
});

test('template output is deterministic', async () => {
  const a = await generateAd(loadBrief(EXAMPLE_BRIEF));
  const b = await generateAd(loadBrief(EXAMPLE_BRIEF));
  assert.deepEqual(a, b);
});

test('template output never invents numbers or claims (fact guard passes for all fixtures and tones)', async () => {
  for (const b of briefs()) {
    for (const tone of ['friendly', 'festive', 'premium', 'urgent']) {
      const ad = await generateAd({ ...b, tone });
      assert.deepEqual(findViolations(guardedContent(ad), { ...b, tone }), []);
    }
  }
});

test('brief offer and facts are used verbatim in Telugu lines', async () => {
  const b = loadBrief(EXAMPLE_BRIEF);
  const ad = await generateAd(b);
  const all = JSON.stringify(ad);
  assert.ok(all.includes(b.offer.te));
  assert.ok(all.includes(b.facts[0].te));
  assert.ok(all.includes(b.phone));
});

test('produces Instagram and Facebook captions in Telugu and English with hashtags', async () => {
  const ad = await generateAd(loadBrief(EXAMPLE_BRIEF));
  for (const c of [ad.captions.instagram, ad.captions.facebook]) {
    assert.ok(hasTelugu(c.te));
    assert.ok(c.en.length > 20 && !hasTelugu(c.en));
    assert.ok(c.hashtags.length >= 3);
    assert.ok(c.hashtags.every((h) => /^#\S+$/.test(h)));
    assert.equal(c.needsNativeReview, true);
  }
  assert.ok(ad.captions.instagram.hashtags.includes('#VennelaTiffins'));
});

test('produces 3 to 5 short WhatsApp lines, each with an English meaning', async () => {
  for (const b of briefs()) {
    const ad = await generateAd(b);
    assert.ok(ad.whatsapp.length >= 3 && ad.whatsapp.length <= 5);
    for (const w of ad.whatsapp) {
      assert.ok(w.te.length <= 220, `too long: ${w.te}`);
      assert.ok(w.en.length > 0);
      assert.equal(w.needsNativeReview, true);
    }
    assert.equal(new Set(ad.whatsapp.map((w) => w.te)).size, ad.whatsapp.length);
  }
});

test('English-only briefs are marked so the reviewer knows Telugu fields were missing', async () => {
  const ad = await generateAd(loadBrief(fixture('chinni-mobile.json')));
  assert.ok(ad.warnings.some((w) => /no Telugu/i.test(w)));
});

test('records provider name and metadata', async () => {
  const ad = await generateAd(loadBrief(EXAMPLE_BRIEF), { provider: new TemplateProvider() });
  assert.equal(ad.meta.provider, 'template');
  assert.equal(ad.meta.lengthSeconds, 30);
});

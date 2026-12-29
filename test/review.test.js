import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectReviewItems, toCsv, reviewHtml } from '../src/review.js';
import { generateAd } from '../src/generate.js';
import { loadBrief, hasTelugu } from '../src/brief.js';
import { EXAMPLE_BRIEF } from './helpers.js';

const ad = await generateAd(loadBrief(EXAMPLE_BRIEF));

test('collects every Telugu line with its English meaning and review status', () => {
  const items = collectReviewItems(ad);
  const scenesLines = ad.script.scenes.length * 2;
  assert.equal(items.length, scenesLines + 2 + ad.whatsapp.length + 3 + ad.poster.facts.length); // + captions + poster name/headline/cta/facts
  for (const it of items) {
    assert.ok(hasTelugu(it.te));
    assert.ok(it.en);
    assert.equal(it.status, 'needs native-speaker review');
    assert.ok(it.key && it.file && it.id);
  }
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
});

test('CSV has a header, a BOM for Excel and escapes quotes, commas and newlines', () => {
  const csv = toCsv([{ id: 'x1', file: 'ad.json', key: 'k', te: 'అ, "ఆ"\nఇ', en: 'a', status: 'needs native-speaker review' }]);
  assert.ok(csv.startsWith('﻿id,file,key,telugu,english_meaning,status,approved,reviewer_notes'));
  assert.ok(csv.includes('"అ, ""ఆ""\nఇ"'));
});

test('review HTML has one approve checkbox per line and escapes text', () => {
  const items = collectReviewItems(ad);
  const html = reviewHtml(ad, items);
  assert.equal((html.match(/type="checkbox"/g) || []).length, items.length);
  assert.ok(html.includes('needs native-speaker review'));
  const evil = reviewHtml(ad, [{ id: 'e', file: 'f', key: 'k', te: 'తె<script>', en: '<b>', status: 's' }]);
  assert.ok(!evil.includes('<script>alert') && evil.includes('&lt;script&gt;'));
});

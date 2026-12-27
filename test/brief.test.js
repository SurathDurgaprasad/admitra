import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrief, normalizeBrief, BriefError } from '../src/brief.js';
import { fixture, EXAMPLE_BRIEF, rawBrief } from './helpers.js';

test('loads a YAML brief and keeps Telugu fields', () => {
  const b = loadBrief(EXAMPLE_BRIEF);
  assert.equal(b.businessName.en, 'Vennela Tiffins');
  assert.equal(b.businessName.te, 'వెన్నెల టిఫిన్స్');
  assert.equal(b.businessName.teSource, 'brief');
  assert.equal(b.lengthSeconds, 30);
  assert.equal(b.facts.length, 3);
  assert.equal(b.phone, '+91 90000 00012');
});

test('loads a JSON brief; missing Telugu falls back to English and is marked', () => {
  const b = loadBrief(fixture('chinni-mobile.json'));
  assert.equal(b.offer.te, b.offer.en);
  assert.equal(b.offer.teSource, 'english-fallback');
  assert.equal(b.facts[0].en, 'Same-day service on weekdays');
});

test('rejects a brief with missing required fields, listing all of them', () => {
  const raw = rawBrief();
  delete raw.offer; delete raw.phone;
  assert.throws(() => normalizeBrief(raw), (e) => e instanceof BriefError && /offer/.test(e.message) && /phone/.test(e.message));
});

test('rejects length outside 10-90 seconds', () => {
  assert.throws(() => normalizeBrief(rawBrief({ length_seconds: 5 })), BriefError);
  assert.throws(() => normalizeBrief(rawBrief({ length_seconds: 120 })), BriefError);
  assert.throws(() => normalizeBrief(rawBrief({ length_seconds: 'abc' })), BriefError);
});

test('rejects unknown tone and malformed phone', () => {
  assert.throws(() => normalizeBrief(rawBrief({ tone: 'angry' })), /tone/);
  assert.throws(() => normalizeBrief(rawBrief({ phone: 'call me' })), /phone/);
});

test('defaults tone to friendly and accepts numeric strings for length', () => {
  const raw = rawBrief({ length_seconds: '25' });
  delete raw.tone;
  const b = normalizeBrief(raw);
  assert.equal(b.tone, 'friendly');
  assert.equal(b.lengthSeconds, 25);
});

test('rejects more than 6 facts', () => {
  assert.throws(() => normalizeBrief(rawBrief({ facts: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] })), /facts/);
});

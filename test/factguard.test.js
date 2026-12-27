import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkText, assertFactsSafe, FactGuardError } from '../src/factGuard.js';
import { normalizeBrief, loadBrief } from '../src/brief.js';
import { rawBrief, fixture } from './helpers.js';

const brief = normalizeBrief(rawBrief({ offer: 'Fresh vegetables delivered daily', facts: ['Open till 9 PM'] }));

test('allows numbers that appear in the brief', () => {
  assert.deepEqual(checkText('We are open till 9 PM', brief), []);
});

test('rejects numbers that are not in the brief', () => {
  const v = checkText('Get 50% off today', brief);
  assert.ok(v.some((x) => x.type === 'number' && x.value === '50'));
});

test('rejects invented prices in rupees', () => {
  const v = checkText('Only ₹99 per kg', brief);
  assert.ok(v.some((x) => x.type === 'number' && x.value === '99'));
  assert.ok(v.some((x) => x.type === 'claim' && x.value === 'price'));
});

test('the brief phone number is allowed in any grouping', () => {
  assert.deepEqual(checkText('Call +91 90000 00099 now', brief), []);
  assert.deepEqual(checkText('Call 9000000099', brief), []);
});

test('a different phone number is rejected', () => {
  assert.ok(checkText('Call +91 90000 00011', brief).length > 0);
});

test('Telugu digits are normalised before checking', () => {
  assert.ok(checkText('౫౦ శాతం', brief).some((x) => x.value === '50'));
});

test('rejects claim words (best, free, guarantee) absent from the brief, in English and Telugu', () => {
  const claims = (t) => checkText(t, brief).filter((x) => x.type === 'claim').map((x) => x.value);
  assert.deepEqual(claims('The best vegetables in town'), ['superlative']);
  assert.deepEqual(claims('Free delivery'), ['free']);
  assert.ok(claims('100% guaranteed').includes('percent'));
  assert.ok(claims('100% guaranteed').includes('guarantee'));
  assert.ok(claims('ఉచితం').includes('free'));
  assert.ok(claims('గ్యారంటీ').includes('guarantee'));
  assert.ok(claims('No.1 shop').includes('rank'));
});

test('claims present in the brief are allowed in both languages', () => {
  const sarees = loadBrief(fixture('harivillu-sarees.yaml'));
  assert.deepEqual(checkText('20% off on cotton sarees', sarees), []);
  assert.deepEqual(checkText('కాటన్ చీరలపై 20% తగ్గింపు', sarees), []);
  const tiffins = normalizeBrief(rawBrief({ offer: 'Free coffee with breakfast' }));
  assert.deepEqual(checkText('ఉచిత కాఫీ', tiffins), []);
});

test('assertFactsSafe walks nested content and reports the path of each violation', () => {
  const content = { scenes: [{ voiceover: { te: 'సరే', en: 'Fine' } }, { voiceover: { te: 'x', en: 'Best price ₹49' } }] };
  assert.throws(() => assertFactsSafe(content, brief), (e) => {
    assert.ok(e instanceof FactGuardError);
    assert.ok(e.violations.some((v) => v.path === 'scenes[1].voiceover.en' && v.value === '49'));
    return true;
  });
});

test('assertFactsSafe ignores numeric timing fields', () => {
  assert.doesNotThrow(() => assertFactsSafe({ durationSec: 7.5, startSec: 3, text: 'Open till 9 PM' }, brief));
});

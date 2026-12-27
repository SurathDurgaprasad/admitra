import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getProvider } from '../src/providers/index.js';
import { AnthropicProvider, DEFAULT_MODEL } from '../src/providers/anthropic.js';
import { TemplateProvider } from '../src/providers/template.js';
import { generateAd } from '../src/generate.js';
import { FactGuardError } from '../src/factGuard.js';
import { loadBrief } from '../src/brief.js';
import { planScenes } from '../src/timing.js';
import { EXAMPLE_BRIEF } from './helpers.js';

/** A fake Anthropic client: records requests and returns canned text. Never touches the network. */
function fakeClient(respond) {
  const calls = [];
  return {
    calls,
    beta: { messages: { create: async (req) => { calls.push(req); return respond(req); } } },
  };
}
const textResponse = (obj) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: '```json\n' + JSON.stringify(obj) + '\n```' }] });

async function validCopy(brief) {
  const plan = planScenes({ lengthSeconds: brief.lengthSeconds, factCount: brief.facts.length });
  return new TemplateProvider().generateCopy(brief, plan);
}

test('getProvider defaults to the deterministic template engine', () => {
  assert.equal(getProvider({ env: {} }).name, 'template');
  assert.equal(getProvider({ env: { ANTHROPIC_API_KEY: 'x' } }).name, 'template');
});

test('getProvider returns the Anthropic provider only when asked and a key is set', () => {
  assert.throws(() => getProvider({ name: 'anthropic', env: {} }), /ANTHROPIC_API_KEY/);
  const p = getProvider({ name: 'anthropic', env: { ANTHROPIC_API_KEY: 'test-key', ADMITRA_MODEL: 'some-model' }, client: fakeClient(() => ({})) });
  assert.equal(p.name, 'anthropic');
  assert.equal(p.model, 'some-model');
  assert.equal(getProvider({ env: { ADMITRA_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k' }, client: fakeClient(() => ({})) }).name, 'anthropic');
  assert.throws(() => getProvider({ name: 'nope', env: {} }), /Unknown provider/);
});

test('Anthropic provider sends the brief and parses JSON copy (mocked client)', async () => {
  const brief = loadBrief(EXAMPLE_BRIEF);
  const copy = await validCopy(brief);
  const client = fakeClient(() => textResponse(copy));
  const p = new AnthropicProvider({ apiKey: 'test-key', client });
  const plan = planScenes({ lengthSeconds: 30, factCount: 3 });
  const out = await p.generateCopy(brief, plan);
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].model, DEFAULT_MODEL);
  assert.match(JSON.stringify(client.calls[0].messages), /Vennela Tiffins/);
  assert.equal(out.scenes.length, plan.length);
});

test('Anthropic provider rejects malformed responses and refusals', async () => {
  const brief = loadBrief(EXAMPLE_BRIEF);
  const plan = planScenes({ lengthSeconds: 30, factCount: 3 });
  const bad = new AnthropicProvider({ apiKey: 'k', client: fakeClient(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'not json' }] })) });
  await assert.rejects(bad.generateCopy(brief, plan), /JSON/);
  const refused = new AnthropicProvider({ apiKey: 'k', client: fakeClient(() => ({ stop_reason: 'refusal', content: [] })) });
  await assert.rejects(refused.generateCopy(brief, plan), /refus/i);
});

test('fact guard rejects LLM copy that invents an offer (strict mode throws)', async () => {
  const brief = loadBrief(EXAMPLE_BRIEF);
  const copy = await validCopy(brief);
  copy.whatsapp[0].en = 'Flat 50% off on all dosas!';
  const provider = new AnthropicProvider({ apiKey: 'k', client: fakeClient(() => textResponse(copy)) });
  await assert.rejects(generateAd(brief, { provider, strict: true }), (e) => e instanceof FactGuardError && e.violations.some((v) => v.value === '50'));
});

test('without strict mode, rejected LLM copy falls back to the template engine with a warning', async () => {
  const brief = loadBrief(EXAMPLE_BRIEF);
  const copy = await validCopy(brief);
  copy.scenes[0].voiceover.te = 'నగరంలోనే బెస్ట్ టిఫిన్!';
  const provider = new AnthropicProvider({ apiKey: 'k', client: fakeClient(() => textResponse(copy)) });
  const ad = await generateAd(brief, { provider });
  assert.equal(ad.meta.provider, 'template');
  assert.ok(ad.warnings.some((w) => /fact guard/i.test(w)));
});

test('accepted LLM copy keeps deterministic timings and review flags', async () => {
  const brief = loadBrief(EXAMPLE_BRIEF);
  const copy = await validCopy(brief);
  const provider = new AnthropicProvider({ apiKey: 'k', client: fakeClient(() => textResponse(copy)) });
  const ad = await generateAd(brief, { provider });
  assert.equal(ad.meta.provider, 'anthropic');
  assert.equal(ad.script.totalSec, 30);
  assert.ok(ad.script.scenes.every((s) => s.voiceover.needsNativeReview && s.voiceover.teSource === 'llm'));
});

test('LLM network errors fall back to template unless strict', async () => {
  const brief = loadBrief(EXAMPLE_BRIEF);
  const provider = new AnthropicProvider({ apiKey: 'k', client: fakeClient(() => { throw new Error('connection refused'); }) });
  const ad = await generateAd(brief, { provider });
  assert.equal(ad.meta.provider, 'template');
  assert.ok(ad.warnings.some((w) => /connection refused/.test(w)));
  await assert.rejects(generateAd(brief, { provider, strict: true }), /connection refused/);
});

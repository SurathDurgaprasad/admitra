// Assembles a complete ad (script, captions, WhatsApp lines, poster copy) from a brief.
// Timings are always deterministic; copy comes from a provider and must pass the fact guard.
import { planScenes } from './timing.js';
import { TemplateProvider } from './providers/template.js';
import { findViolations, FactGuardError } from './factGuard.js';
import { PHRASES, TONE_HASHTAGS } from './templates/phrases.js';
import { hasTelugu } from './brief-core.js';

export const VERSION = '0.1.0';
export const REVIEW_STATUS = 'needs native-speaker review';

const isPair = (x) => x && typeof x.te === 'string' && typeof x.en === 'string' && x.te.trim() && x.en.trim();

export function validateCopy(copy, plan) {
  const problems = [];
  if (!copy || !Array.isArray(copy.scenes) || copy.scenes.length !== plan.length) problems.push(`expected ${plan.length} scenes`);
  else copy.scenes.forEach((s, i) => {
    if (!isPair(s.voiceover)) problems.push(`scene ${i} voiceover`);
    if (!isPair(s.onscreen)) problems.push(`scene ${i} onscreen`);
    if (typeof s.visual !== 'string' || !s.visual.trim()) problems.push(`scene ${i} visual`);
  });
  if (!isPair(copy?.captions?.instagram) || !isPair(copy?.captions?.facebook)) problems.push('captions');
  if (!Array.isArray(copy?.whatsapp) || copy.whatsapp.length < 3 || copy.whatsapp.length > 5 || !copy.whatsapp.every(isPair)) problems.push('3-5 whatsapp lines');
  if (problems.length) throw new Error(`Provider returned incomplete copy: ${problems.join(', ')}`);
}

const camel = (s) => s.replace(/[^A-Za-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');

export function buildHashtags(brief) {
  const tags = [...brief.hashtags, camel(brief.businessName.en), ...TONE_HASHTAGS[brief.tone]];
  const seen = new Set();
  return tags.filter((t) => t && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).map((t) => `#${t}`);
}

function assemble(brief, plan, copy, providerName) {
  const teSource = providerName === 'template' ? 'template' : 'llm';
  const mark = (pair) => ({ te: pair.te.trim(), en: pair.en.trim(), needsNativeReview: true, reviewStatus: REVIEW_STATUS, teSource });
  const scenes = plan.map((p, i) => ({
    ...p,
    visual: copy.scenes[i].visual.trim(),
    voiceover: mark(copy.scenes[i].voiceover),
    onscreen: mark(copy.scenes[i].onscreen),
  }));
  const tags = buildHashtags(brief);
  const call = PHRASES['poster.callLabel'];
  return {
    script: { totalSec: scenes.reduce((s, x) => s + x.durationSec, 0), scenes },
    captions: {
      instagram: { ...mark(copy.captions.instagram), hashtags: tags.slice(0, 8) },
      facebook: { ...mark(copy.captions.facebook), hashtags: tags.slice(0, 3) },
    },
    whatsapp: copy.whatsapp.map((w, i) => ({ id: `wa-${i + 1}`, ...mark(w) })),
    // Poster copy is always taken verbatim from the brief, whichever provider wrote the script.
    poster: {
      name: { te: brief.businessName.te, en: brief.businessName.en },
      headline: { te: brief.offer.te, en: brief.offer.en },
      facts: brief.facts.slice(0, 3).map((f) => ({ te: f.te, en: f.en })),
      cta: { te: brief.cta.te, en: brief.cta.en },
      callLabel: { te: call.te, en: call.en },
      phone: brief.phone,
    },
  };
}

/** The parts of an ad that reach customers and therefore go through the fact guard. */
export const guardedContent = (ad) => ({ script: ad.script, captions: ad.captions, whatsapp: ad.whatsapp, poster: ad.poster });

function briefWarnings(brief) {
  const missing = [['business_name_te', brief.businessName], ['offer_te', brief.offer], ['audience_te', brief.audience], ['call_to_action_te', brief.cta]]
    .filter(([, f]) => f.teSource !== 'brief').map(([k]) => k);
  if (brief.facts.some((f) => f.teSource !== 'brief')) missing.push('facts[].te');
  return missing.length
    ? [`Brief has no Telugu for: ${missing.join(', ')}. Those Telugu lines contain the English text; add the *_te fields for a fully Telugu ad.`]
    : [];
}

/**
 * generateAd(brief, { provider, strict })
 * strict=false (default): if an LLM provider fails or its copy breaks the fact guard, fall back to the template engine.
 * strict=true: throw instead (FactGuardError for invented facts).
 */
export async function generateAd(brief, { provider = new TemplateProvider(), strict = false } = {}) {
  const plan = planScenes({ lengthSeconds: brief.lengthSeconds, factCount: brief.facts.length });
  const warnings = briefWarnings(brief);
  let used = provider;
  let body;
  try {
    const copy = await provider.generateCopy(brief, plan);
    validateCopy(copy, plan);
    body = assemble(brief, plan, copy, provider.name);
    const v = findViolations(body, brief);
    if (v.length) throw new FactGuardError(v);
  } catch (err) {
    if (strict || provider.name === 'template') throw err;
    warnings.push(`${provider.name} provider output was discarded (${err instanceof FactGuardError ? 'fact guard: ' : ''}${err.message}); used the template engine instead.`);
    used = new TemplateProvider();
    body = assemble(brief, plan, await used.generateCopy(brief, plan), used.name);
    const v = findViolations(body, brief);
    if (v.length) throw new FactGuardError(v);
  }
  const teluguLines = body.script.scenes.flatMap((s) => [s.voiceover, s.onscreen]).filter((l) => !hasTelugu(l.te)).length;
  if (teluguLines) warnings.push(`${teluguLines} script line(s) contain no Telugu script.`);
  return {
    meta: {
      generator: `admitra ${VERSION}`,
      provider: used.name,
      ...(used.model ? { model: used.model } : {}),
      businessName: brief.businessName.en,
      tone: brief.tone,
      lengthSeconds: brief.lengthSeconds,
      reviewStatus: REVIEW_STATUS,
    },
    brief,
    ...body,
    warnings,
  };
}

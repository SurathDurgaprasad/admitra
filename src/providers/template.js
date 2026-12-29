// Deterministic template engine (the default provider). It only rearranges brief
// content and the reviewed phrase catalog — it never writes new facts.
import { PHRASES, VISUALS, fill } from '../templates/phrases.js';

const stripEnd = (s) => s.replace(/[.!?।\s]+$/u, '');

export class TemplateProvider {
  constructor() {
    this.name = 'template';
  }

  vars(brief, lang, extra = {}) {
    return {
      name: brief.businessName[lang],
      offer: stripEnd(brief.offer[lang]),
      audience: stripEnd(brief.audience[lang]),
      cta: stripEnd(brief.cta[lang]),
      phone: brief.phone,
      ...extra,
    };
  }

  line(key, brief, extraTe = {}, extraEn = extraTe) {
    const p = PHRASES[key];
    return { te: fill(p.te, this.vars(brief, 'te', extraTe)), en: fill(p.en, this.vars(brief, 'en', extraEn)) };
  }

  scene(planItem, brief) {
    const { type, factIndex } = planItem;
    const fact = type === 'fact' ? brief.facts[factIndex] : null;
    const visualVars = { ...this.vars(brief, 'en'), fact: fact ? stripEnd(fact.en) : '' };
    const pair = (f) => ({ te: f.te, en: f.en });
    switch (type) {
      case 'hook': {
        const l = this.line(`hook.${brief.tone}`, brief);
        return { visual: fill(VISUALS[`hook.${brief.tone}`], visualVars), voiceover: l, onscreen: { ...l } };
      }
      case 'intro':
        return { visual: fill(VISUALS.intro, visualVars), voiceover: this.line('intro', brief), onscreen: pair(brief.businessName) };
      case 'offer':
        return { visual: fill(VISUALS.offer, visualVars), voiceover: pair(brief.offer), onscreen: pair(brief.offer) };
      case 'fact':
        return { visual: fill(VISUALS.fact, visualVars), voiceover: pair(fact), onscreen: pair(fact) };
      case 'audience':
        return { visual: fill(VISUALS.audience, visualVars), voiceover: this.line('audience', brief), onscreen: pair(brief.audience) };
      case 'cta':
        return { visual: fill(VISUALS.cta, visualVars), voiceover: this.line('cta.phone', brief), onscreen: this.line('onscreen.call', brief) };
      default:
        throw new Error(`unknown scene type ${type}`);
    }
  }

  async generateCopy(brief, plan) {
    const scenes = plan.map((p) => ({ index: p.index, ...this.scene(p, brief) }));
    const hook = this.line(`hook.${brief.tone}`, brief);
    const more = this.line('caption.more', brief);
    const visit = this.line('caption.visit', brief);
    const aud = this.line('audience', brief);
    const join = (lang, parts) => parts.map((p) => (typeof p === 'string' ? p : p[lang])).filter(Boolean).join('\n');
    const factLines = (lang) => brief.facts.map((f) => `• ${stripEnd(f[lang])}`).join('\n');
    const instagram = {
      te: join('te', [hook, `${brief.businessName.te}: ${brief.offer.te}`, factLines('te'), brief.cta.te, more]),
      en: join('en', [hook, `${brief.businessName.en}: ${brief.offer.en}`, factLines('en'), brief.cta.en, more]),
    };
    const factSentence = (lang) => brief.facts.map((f) => stripEnd(f[lang])).join('. ');
    const facebook = {
      te: join('te', [hook, this.line('intro', brief), brief.offer.te, factSentence('te'), aud, brief.cta.te, visit, more]),
      en: join('en', [hook, this.line('intro', brief), brief.offer.en, factSentence('en'), aud, brief.cta.en, visit, more]),
    };
    const whatsapp = [this.line('wa.hello', brief), this.line('wa.offer', brief)];
    if (brief.facts.length) {
      const f = brief.facts[0];
      whatsapp.push(this.line('wa.fact', brief, { fact: stripEnd(f.te) }, { fact: stripEnd(f.en) }));
    }
    whatsapp.push(this.line('wa.audience', brief), this.line('wa.cta', brief));
    return { scenes, captions: { instagram, facebook }, whatsapp: whatsapp.slice(0, 5) };
  }
}

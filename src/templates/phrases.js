// Telugu phrase catalog for the deterministic template engine.
// EVERY Telugu string here needs native-speaker review (see NATIVE_REVIEW.md).
// Placeholders: {name} {offer} {audience} {cta} {fact} {phone} are filled from the brief only.
// Rule: phrases must not contain numbers or marketing claims (free, best, % ...) — the fact guard enforces this.

export const PHRASES = {
  'hook.friendly': { te: 'మీ కోసం ఒక మంచి వార్త!', en: 'Good news for you!' },
  'hook.festive': { te: 'పండుగ సందడి మొదలైంది!', en: 'The festive buzz has begun!' },
  'hook.premium': { te: 'ప్రత్యేకంగా మీ కోసం.', en: 'Specially for you.' },
  'hook.urgent': { te: 'ఆలస్యం చేయకండి!', en: "Don't delay!" },
  intro: { te: '{name} మీకు అందిస్తోంది:', en: '{name} brings you:' },
  audience: { te: '{audience} కోసం ప్రత్యేకం.', en: 'Specially for {audience}.' },
  'cta.phone': { te: '{cta}. ఫోన్: {phone}', en: '{cta}. Phone: {phone}' },
  'onscreen.call': { te: 'కాల్ చేయండి: {phone}', en: 'Call: {phone}' },
  'wa.hello': { te: 'నమస్కారం! {name} నుండి: {offer}. వివరాలకు కాల్ చేయండి: {phone}', en: 'Hello! From {name}: {offer}. For details, call: {phone}' },
  'wa.offer': { te: '{offer} — {name}. {cta}. ఫోన్: {phone}', en: '{offer} — {name}. {cta}. Phone: {phone}' },
  'wa.fact': { te: 'మీకు తెలుసా? {fact}. {name} | {phone}', en: 'Did you know? {fact}. {name} | {phone}' },
  'wa.audience': { te: '{audience} కోసం: {offer}. ఇప్పుడే సంప్రదించండి: {phone}', en: 'For {audience}: {offer}. Get in touch now: {phone}' },
  'wa.cta': { te: '{name}: {cta}. ఫోన్: {phone}', en: '{name}: {cta}. Phone: {phone}' },
  'caption.more': { te: 'మరిన్ని వివరాలకు కాల్ చేయండి: {phone}', en: 'For more details, call: {phone}' },
  'caption.visit': { te: '{name} లో మిమ్మల్ని కలవడానికి ఎదురుచూస్తున్నాం.', en: 'We look forward to seeing you at {name}.' },
  'poster.callLabel': { te: 'కాల్ చేయండి', en: 'Call' },
  'poster.draftTag': { te: 'డ్రాఫ్ట్', en: 'Draft' },
  // Used only by the renderer test / font check: conjunct-heavy text that breaks when shaping is wrong.
  'shaping.sample': { te: 'శ్రీ క్షేత్రం స్త్రీ ద్ర్య', en: '(font-shaping test sample with conjunct clusters; not ad copy)' },
};

export const VISUALS = {
  'hook.friendly': 'Warm morning light on the {name} shopfront; the signboard comes into focus.',
  'hook.festive': 'Marigold garlands and a muggu (rangoli) at the {name} entrance; quick cuts of festive colour.',
  'hook.premium': 'Slow push-in on the {name} counter; clean, uncluttered frame.',
  'hook.urgent': 'Fast cuts to the {name} signboard with bold text pops.',
  intro: 'Owner or staff greets the camera at the {name} counter.',
  offer: 'Hero shot that shows the offer exactly as the brief describes it: {offer}.',
  fact: 'Close-up that supports this fact from the brief: {fact}.',
  audience: 'Customers like the intended audience ({audience}) at the shop.',
  cta: 'End card: {name} name, phone number {phone} and the call to action.',
};

export const TONE_HASHTAGS = {
  friendly: ['ShopLocal', 'Telugu'],
  festive: ['FestiveSeason', 'ShopLocal', 'Telugu'],
  premium: ['ShopLocal', 'Telugu'],
  urgent: ['ShopLocal', 'Telugu'],
};

export function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
}

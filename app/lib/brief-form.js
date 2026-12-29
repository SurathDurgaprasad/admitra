// Turns form fields into the raw brief that src/brief.js normalizeBrief() reads.
// One implementation shared by the local web form (src/server.js, URLSearchParams) and the hosted
// studio page (app/app.js, FormData): both have .get(name). Plain JS, no dependencies.
export function formToRawBrief(form) {
  const get = (k) => (form.get(k) || '').trim();
  const facts = get('facts').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [en, te] = l.split('|').map((x) => x.trim());
    return te ? { en, te } : { en };
  });
  const raw = { tone: get('tone') || 'friendly', length_seconds: get('length_seconds'), phone: get('phone'), facts };
  for (const k of ['business_name', 'business_name_te', 'offer', 'offer_te', 'audience', 'audience_te', 'call_to_action', 'call_to_action_te']) raw[k] = get(k);
  raw.hashtags = get('hashtags').split(/[\s,]+/).filter(Boolean);
  return raw;
}

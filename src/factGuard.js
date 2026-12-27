// Fact guard: rejects any number or marketing claim in generated copy that is
// not present in the brief. It runs on template output and on LLM output alike.

const TELUGU_DIGIT_BASE = 0x0c66;

/** Claim concepts. A concept is allowed in the output only if the brief itself uses it. */
export const CLAIM_PATTERNS = {
  free: /\bfree\b|ఉచిత|ఫ్రీ/i,
  guarantee: /guarantee|warranty|గ్యారంటీ|గ్యారెంటీ|హామీ|వారంటీ/i,
  superlative: /\bbest\b|\bfinest\b|\btop[- ]quality\b|ఉత్తమ|బెస్ట్|అత్యుత్తమ/i,
  rank: /#\s?1\b|\bno\.?\s?1\b|number\s+one|నంబర్\s?(?:1|వన్)|నెంబర్\s?(?:1|వన్)/i,
  cheapest: /cheapest|lowest price|\bcheap\b|అతి తక్కువ ధర|చవక/i,
  discount: /discount|\boff\b|\bsale\b|cashback|తగ్గింపు|డిస్కౌంట్|ఆఫర్ ధర/i,
  percent: /%|percent|శాతం/i,
  price: /₹|\brs\.?(?=\s?\d)|rupee|రూ\.|రూపాయ/i,
  certified: /certified|award|licensed|సర్టిఫైడ్|అవార్డు|లైసెన్స్/i,
  genuine: /\bgenuine\b|\bauthentic\b|\boriginal\b|అసలైన|ఒరిజినల్/i,
  scarcity: /limited|today only|last chance|hurry|పరిమిత|ఈ రోజు మాత్రమే|చివరి అవకాశం/i,
  speed: /fastest|instant|\bin minutes\b|వేగవంతమైన|నిమిషాల్లో/i,
  health: /\bcure\b|\bhealthiest\b|doctor[- ]approved|chemical[- ]free|నయం|రసాయనాలు లేని/i,
};

export class FactGuardError extends Error {
  constructor(violations) {
    const summary = violations.slice(0, 5).map((v) => `${v.path ? v.path + ': ' : ''}${v.type} "${v.value}"`).join(', ');
    super(`Fact guard rejected content not found in the brief: ${summary}${violations.length > 5 ? ` (+${violations.length - 5} more)` : ''}`);
    this.name = 'FactGuardError';
    this.violations = violations;
  }
}

export const toAsciiDigits = (s) => s.replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - TELUGU_DIGIT_BASE));
const normNum = (n) => {
  const x = Number(n.replace(/,/g, ''));
  return Number.isFinite(x) ? String(x) : n;
};
const numbersIn = (s) => (toAsciiDigits(s).match(/\d+(?:[.,]\d+)*/g) || []).map((raw) => ({ raw, norm: normNum(raw) }));

function briefTexts(brief) {
  const out = [];
  for (const f of [brief.businessName, brief.offer, brief.audience, brief.cta, ...brief.facts]) out.push(f.en, f.te);
  out.push(...(brief.hashtags || []));
  return out.filter(Boolean);
}

const cache = new WeakMap();
function allowList(brief) {
  if (cache.has(brief)) return cache.get(brief);
  const texts = briefTexts(brief);
  const joined = texts.join('\n');
  const numbers = new Set(texts.flatMap((t) => numbersIn(t).map((n) => n.norm)));
  const claims = new Set(Object.entries(CLAIM_PATTERNS).filter(([, re]) => re.test(joined)).map(([k]) => k));
  const digits = brief.phone.replace(/\D/g, '');
  const local = digits.length > 10 ? digits.slice(-10) : digits;
  const prefix = digits.length > 10 ? digits.slice(0, -10) : '';
  const sep = '[\\s-]*';
  const phoneRe = new RegExp(`(?:\\+?${prefix ? prefix.split('').join(sep) + sep : ''})?${local.split('').join(sep)}`, 'g');
  const entry = { numbers, claims, phoneRe };
  cache.set(brief, entry);
  return entry;
}

/** Returns a list of violations: [{ type: 'number'|'claim', value }]. Empty list = safe. */
export function checkText(text, brief) {
  if (typeof text !== 'string' || !text) return [];
  const { numbers, claims, phoneRe } = allowList(brief);
  const violations = [];
  const withoutPhone = toAsciiDigits(text).replace(phoneRe, ' ');
  for (const n of numbersIn(withoutPhone)) if (!numbers.has(n.norm)) violations.push({ type: 'number', value: n.raw });
  for (const [concept, re] of Object.entries(CLAIM_PATTERNS)) {
    if (re.test(text) && !claims.has(concept)) violations.push({ type: 'claim', value: concept });
  }
  return violations;
}

const SKIP_KEYS = new Set(['durationSec', 'startSec', 'endSec', 'index', 'factIndex', 'id', 'key', 'type', 'teSource', 'needsNativeReview', 'reviewStatus', 'provider', 'width', 'height']);

/** Walks every string in `content` and throws FactGuardError listing each violation with its path. */
export function findViolations(content, brief) {
  const out = [];
  const walk = (v, p) => {
    if (typeof v === 'string') {
      for (const x of checkText(v, brief)) out.push({ ...x, path: p, text: v });
    } else if (Array.isArray(v)) v.forEach((item, i) => walk(item, `${p}[${i}]`));
    else if (v && typeof v === 'object') {
      for (const [k, item] of Object.entries(v)) if (!SKIP_KEYS.has(k)) walk(item, p ? `${p}.${k}` : k);
    }
  };
  walk(content, '');
  return out;
}

export function assertFactsSafe(content, brief) {
  const v = findViolations(content, brief);
  if (v.length) throw new FactGuardError(v);
  return true;
}

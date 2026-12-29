// Brief loading and validation. A brief is the single source of truth: every
// offer, number and claim in the generated ad must come from it (see factGuard.js).
import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';

export const TONES = ['friendly', 'festive', 'premium', 'urgent'];
export const MIN_LENGTH = 10;
export const MAX_LENGTH = 90;
export const MAX_FACTS = 6;
const PHONE_RE = /^\+?[0-9][0-9\s-]{7,18}$/;
const TELUGU_RE = /[ఀ-౿]/;

export class BriefError extends Error {
  constructor(problems) {
    super(`Invalid brief: ${problems.join('; ')}`);
    this.name = 'BriefError';
    this.problems = problems;
  }
}

export const hasTelugu = (s) => typeof s === 'string' && TELUGU_RE.test(s);

function str(v) {
  return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
}

/** A bilingual field: { en, te, teSource } where teSource says where the Telugu came from. */
function bilingual(en, te) {
  const t = str(te);
  return t ? { en, te: t, teSource: 'brief' } : { en, te: en, teSource: 'english-fallback' };
}

export function normalizeBrief(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new BriefError(['brief must be an object']);
  const problems = [];
  const required = { business_name: 'business_name', offer: 'offer', audience: 'audience', call_to_action: 'call_to_action', phone: 'phone' };
  for (const key of Object.keys(required)) if (!str(raw[key])) problems.push(`${key} is required`);
  if (raw.length_seconds === undefined || raw.length_seconds === null || raw.length_seconds === '') problems.push('length_seconds is required');

  const length = Number(raw.length_seconds);
  if (raw.length_seconds !== undefined && raw.length_seconds !== '' && (!Number.isInteger(length) || length < MIN_LENGTH || length > MAX_LENGTH)) {
    problems.push(`length_seconds must be a whole number from ${MIN_LENGTH} to ${MAX_LENGTH}`);
  }
  const tone = str(raw.tone) || 'friendly';
  if (!TONES.includes(tone)) problems.push(`tone must be one of ${TONES.join(', ')}`);
  const phone = str(raw.phone);
  if (phone && !PHONE_RE.test(phone)) problems.push('phone must contain only digits, spaces, dashes and an optional leading +');

  const factsRaw = raw.facts ?? [];
  if (!Array.isArray(factsRaw)) problems.push('facts must be a list');
  else if (factsRaw.length > MAX_FACTS) problems.push(`facts can have at most ${MAX_FACTS} items`);
  const facts = Array.isArray(factsRaw)
    ? factsRaw
        .map((f) => (typeof f === 'string' ? { en: f.trim() } : { en: str(f?.en), te: f?.te }))
        .filter((f) => f.en)
        .map((f) => bilingual(f.en, f.te))
    : [];
  const hashtags = Array.isArray(raw.hashtags) ? raw.hashtags.map((h) => str(h).replace(/^#/, '').replace(/\s+/g, '')).filter(Boolean) : [];

  if (problems.length) throw new BriefError(problems);
  return {
    businessName: bilingual(str(raw.business_name), raw.business_name_te),
    offer: bilingual(str(raw.offer), raw.offer_te),
    audience: bilingual(str(raw.audience), raw.audience_te),
    cta: bilingual(str(raw.call_to_action), raw.call_to_action_te),
    tone,
    lengthSeconds: length,
    phone,
    facts,
    hashtags,
  };
}

export function parseBriefText(text, format = 'yaml') {
  if (format === 'json') return JSON.parse(text);
  return yaml.load(text);
}

export function loadBrief(file) {
  const text = fs.readFileSync(file, 'utf8');
  const ext = path.extname(file).toLowerCase();
  let raw;
  try {
    raw = parseBriefText(text, ext === '.json' ? 'json' : 'yaml');
  } catch (e) {
    throw new BriefError([`could not parse ${path.basename(file)}: ${e.message}`]);
  }
  return normalizeBrief(raw);
}

// Brief loading (YAML or JSON files) for the command line. Validation lives in brief-core.js,
// which has no Node imports so the browser studio can use it too.
import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { normalizeBrief, BriefError } from './brief-core.js';

export { TONES, MIN_LENGTH, MAX_LENGTH, MAX_FACTS, BriefError, hasTelugu, normalizeBrief } from './brief-core.js';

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

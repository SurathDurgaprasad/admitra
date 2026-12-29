#!/usr/bin/env node
// Builds NATIVE_REVIEW.md: every Telugu string in this project (phrase catalog, sample briefs,
// other source/test strings, generated example outputs) with its intended English meaning.
// Run: npm run native-review   (after regenerating examples)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATUS = 'needs native-speaker review';
// Regex character-class bounds such as [first-last Telugu code point] are code, not text.
const RANGE_ONLY = new RegExp('^[' + String.fromCharCode(0x0c00, 0x0c7f, 0x0c66, 0x0c6f, 0x200c, 0x200d) + '-]+$');
const TE_RUN = /[ఀ-౿‌‍]+(?:[ ,.!?:\-—()%0-9]*[ఀ-౿‌‍]+)*/g;
const TE = /[ఀ-౿]/;

// Meanings for Telugu that is not ad copy (fact-guard patterns, test inputs, UI hints).
export const KNOWN_MEANINGS = {
  'ఉచిత': 'free (stem; fact-guard claim word)',
  'ఫ్రీ': 'free (English loanword; fact-guard claim word)',
  'గ్యారంటీ': 'guarantee (fact-guard claim word)',
  'గ్యారెంటీ': 'guarantee, alternate spelling (fact-guard claim word)',
  'హామీ': 'assurance / guarantee (fact-guard claim word)',
  'వారంటీ': 'warranty (fact-guard claim word)',
  'ఉత్తమ': 'best (fact-guard claim word)',
  'బెస్ట్': 'best (English loanword; fact-guard claim word)',
  'అత్యుత్తమ': 'the very best (fact-guard claim word)',
  'నంబర్': 'number (as in "number 1"; fact-guard claim word)',
  'నెంబర్': 'number, alternate spelling (fact-guard claim word)',
  'వన్': 'one (English loanword)',
  'అతి తక్కువ ధర': 'lowest price (fact-guard claim phrase)',
  'చవక': 'cheap (fact-guard claim word)',
  'తగ్గింపు': 'discount / reduction (fact-guard claim word)',
  'డిస్కౌంట్': 'discount (English loanword; fact-guard claim word)',
  'ఆఫర్ ధర': 'offer price (fact-guard claim phrase)',
  'శాతం': 'percent (fact-guard claim word)',
  'రూ.': 'Rs. (rupees abbreviation; fact-guard price marker)',
  'రూ': 'Rs. (rupees abbreviation; fact-guard price marker)',
  'రూపాయ': 'rupee (stem; fact-guard price marker)',
  'సర్టిఫైడ్': 'certified (fact-guard claim word)',
  'అవార్డు': 'award (fact-guard claim word)',
  'లైసెన్స్': 'licence (fact-guard claim word)',
  'అసలైన': 'genuine / original (fact-guard claim word)',
  'ఒరిజినల్': 'original (English loanword; fact-guard claim word)',
  'పరిమిత': 'limited (fact-guard scarcity word)',
  'ఈ రోజు మాత్రమే': 'today only (fact-guard scarcity phrase)',
  'చివరి అవకాశం': 'last chance (fact-guard scarcity phrase)',
  'వేగవంతమైన': 'fastest / speedy (fact-guard claim word)',
  'నిమిషాల్లో': 'within minutes (fact-guard claim word)',
  'నయం': 'cure (fact-guard health-claim word)',
  'రసాయనాలు లేని': 'chemical-free (fact-guard health-claim phrase)',
  '౫౦ శాతం': 'fifty percent, written with Telugu digits (fact-guard test input)',
  'ఉచితం': 'free (fact-guard test input)',
  'ఉచిత కాఫీ': 'free coffee (fact-guard test input)',
  'కాటన్ చీరలపై 20% తగ్గింపు': '20% off on cotton sarees (fact-guard test input)',
  'నగరంలోనే బెస్ట్ టిఫిన్': 'the best tiffin in the city (test input that the fact guard must reject)',
  'ఉదయం 7కి తెరుస్తాం': 'we open at 7 in the morning (web-form test input)',
  'అ': 'Telugu letter "a" (CSV escaping test input)',
  'ఆ': 'Telugu letter "aa" (CSV escaping test input)',
  'ఇ': 'Telugu letter "i" (CSV escaping test input)',
  'తె': 'syllable "te" (HTML escaping test input)',
  'సరే': 'okay (fact-guard test input)',
  'క్ష': 'conjunct ksha (font-shaping probe)',
};

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, exts, out);
    else if (exts.includes(path.extname(e.name))) out.push(p);
  }
  return out;
}

const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');

/** Brief files: top-level examples/*.yaml|json and test/fixtures/*. */
function briefFiles(root) {
  const list = [];
  for (const d of ['examples', 'test/fixtures']) {
    const dir = path.join(root, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) if (/\.(ya?ml|json)$/.test(f)) list.push(path.join(dir, f));
  }
  return list;
}

/** Every Telugu run in source, tests, scripts and briefs: [{ file, line, text }]. */
export function scanProjectTelugu(root = ROOT) {
  const files = [...walkFiles(path.join(root, 'src'), ['.js']), ...walkFiles(path.join(root, 'test'), ['.js']), ...walkFiles(path.join(root, 'scripts'), ['.js']), ...briefFiles(root),
    ...['README.md', 'TESTING.md'].map((f) => path.join(root, f)).filter((f) => fs.existsSync(f))];
  const found = [];
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
      // \u escapes in source are not literal Telugu, so they are not matched here.
      for (const m of line.matchAll(TE_RUN)) if (!RANGE_ONLY.test(m[0])) found.push({ file: rel(f), line: i + 1, text: m[0] });
    });
  }
  return found;
}

function briefRows(file) {
  const raw = /\.json$/.test(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : yaml.load(fs.readFileSync(file, 'utf8'));
  const rows = [];
  for (const [k, v] of Object.entries(raw)) {
    if (k.endsWith('_te') && typeof v === 'string' && TE.test(v)) rows.push({ file: rel(file), key: k, te: v, en: raw[k.slice(0, -3)] });
  }
  (raw.facts || []).forEach((f, i) => { if (f && f.te) rows.push({ file: rel(file), key: `facts[${i}].te`, te: f.te, en: f.en }); });
  return rows;
}

const md = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
const table = (rows) => `| File | Key | Telugu text | Intended English meaning | Status |\n|------|-----|-------------|--------------------------|--------|\n${rows.map((r) => `| ${md(r.file)} | ${md(r.key)} | ${md(r.te)} | ${md(r.en)} | ${STATUS} |`).join('\n')}\n`;

export async function buildNativeReview(root = ROOT) {
  const { PHRASES } = await import(pathToFileURL(path.join(root, 'src/templates/phrases.js')).href);
  const { collectReviewItems } = await import(pathToFileURL(path.join(root, 'src/review.js')).href);
  const catalog = Object.entries(PHRASES).map(([k, p]) => ({ file: 'src/templates/phrases.js', key: k, te: p.te, en: p.en }));
  const briefs = briefFiles(root).flatMap(briefRows);
  const covered = [...catalog, ...briefs].map((r) => r.te);
  const seen = new Set();
  const other = [];
  const unknown = [];
  for (const f of scanProjectTelugu(root)) {
    if (f.file === 'src/templates/phrases.js' || covered.some((t) => t.includes(f.text)) || seen.has(f.text)) continue;
    seen.add(f.text);
    const en = KNOWN_MEANINGS[f.text];
    if (!en) unknown.push(f);
    other.push({ file: f.file, key: `line ${f.line}`, te: f.text, en: en || '(meaning not recorded)' });
  }
  const examples = [];
  for (const d of fs.existsSync(path.join(root, 'examples')) ? fs.readdirSync(path.join(root, 'examples')) : []) {
    const adFile = path.join(root, 'examples', d, 'ad.json');
    if (!fs.existsSync(adFile)) continue;
    const ad = JSON.parse(fs.readFileSync(adFile, 'utf8'));
    for (const it of collectReviewItems(ad)) examples.push({ file: `examples/${d}/${it.file}`, key: `${it.id} ${it.key}`, te: it.te, en: it.en });
  }
  const total = catalog.length + briefs.length + other.length + examples.length;
  const text = `# Native review register

Every Telugu string in this project is listed here with the status **${STATUS}**.
None of it has been checked by a native Telugu speaker yet. The template phrases and sample-brief
translations were machine-written (by an AI coding assistant, not a native speaker), and generated outputs inherit any errors.

How to use: a native speaker reads each Telugu text against the intended English meaning, corrects the
source (phrases.js or the brief), regenerates the examples, and changes the status in this file
(for example to "approved by <reviewer initials>, <date>"). Regenerate with \`npm run native-review\`.

Totals: ${catalog.length} template phrases, ${briefs.length} sample/fixture brief strings, ${other.length} other source/test strings, ${examples.length} generated example lines (${total} rows).

## 1. Template phrase catalog

These are reused in every generated ad. Placeholders in braces are filled from the brief.

${table(catalog)}
## 2. Sample and test-fixture briefs

Invented businesses. The Telugu is machine-written sample input.

${table(briefs)}
## 3. Other Telugu in source code and tests

Fact-guard claim words, test inputs and form hints. Not ad copy, but listed so nothing is missed.

${table(other)}
## 4. Generated example outputs

Lines from the committed sample run(s) under examples/. The same lines appear in each run's review/review.csv.

${table(examples)}`;
  return { text, total, unknown, counts: { catalog: catalog.length, briefs: briefs.length, other: other.length, examples: examples.length } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { text, total, unknown, counts } = await buildNativeReview();
  fs.writeFileSync(path.join(ROOT, 'NATIVE_REVIEW.md'), text);
  console.log(`NATIVE_REVIEW.md: ${total} rows`, counts);
  if (unknown.length) {
    console.error(`Missing English meaning for ${unknown.length} string(s); add them to KNOWN_MEANINGS:`);
    for (const u of unknown) console.error(`  ${u.file}:${u.line} ${u.text}`);
    process.exitCode = 1;
  }
}

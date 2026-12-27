// Small local web form for writing a brief. Binds to 127.0.0.1 only; no accounts, no uploads.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeBrief, BriefError, TONES, MIN_LENGTH, MAX_LENGTH } from './brief.js';
import { generateAd } from './generate.js';
import { writeOutputs } from './pipeline.js';
import { getProvider } from './providers/index.js';
import { copyFonts } from './render/fonts.js';
import { esc, PAGE_CSS, signboardHeader } from './render/html.js';
import { FactGuardError } from './factGuard.js';

const MIME = { '.html': 'text/html; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.json': 'application/json; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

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

function formPage({ values = {}, errors = [], canUseLlm = false } = {}) {
  const v = (k, d = '') => esc(values[k] ?? d);
  const pair = (key, label, hint, area = false) => `
  <div class="field">
    <label for="${key}">${label}</label>${hint ? `<p class="hint" id="${key}-hint">${hint}</p>` : ''}
    <div class="pair">
      ${area ? `<textarea id="${key}" name="${key}" rows="2" required>${v(key)}</textarea>` : `<input id="${key}" name="${key}" value="${v(key)}" required>`}
      <input name="${key}_te" lang="te" aria-label="${label} in Telugu (optional)" placeholder="Telugu (optional)" value="${v(key + '_te')}">
    </div>
  </div>`;
  const tones = TONES.map((t) => `<label class="chip"><input type="radio" name="tone" value="${t}"${(values.tone || 'friendly') === t ? ' checked' : ''}> ${t}</label>`).join('');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Admitra: Telugu ad studio</title>
<style>${PAGE_CSS('/fonts')}
form { max-width: 860px; }
.field { margin: 0 0 22px; }
label { font-weight: 700; display: block; }
.hint { margin: 2px 0 6px; font-size: 14px; color: #454a63; }
.pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
input, textarea, select { font: inherit; width: 100%; padding: 10px 12px; border: 2px solid var(--ink); border-radius: 3px; background: #fff; }
input[lang="te"] { font-size: 1.08em; }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; border: 0; padding: 0; margin: 6px 0 0; }
.chip { font-weight: 400; border: 2px solid var(--ink); padding: 6px 14px; border-radius: 999px; cursor: pointer; text-transform: capitalize; }
.chip:has(input:checked) { background: var(--pasupu); }
.chip input { width: auto; margin-right: 4px; }
.check { display: flex; gap: 10px; align-items: center; font-weight: 400; }
.check input { width: 20px; height: 20px; }
button { font: inherit; font-weight: 800; font-family: 'Anek Telugu', sans-serif; font-size: 22px; background: var(--neem); color: var(--limewash); border: 0; padding: 12px 28px; border-radius: 4px; cursor: pointer; }
.errors { background: #fbe3e6; border-left: 6px solid var(--kumkum); padding: 10px 16px; max-width: 75ch; }
@media (max-width: 640px) { .pair, .row { grid-template-columns: 1fr; } }
</style></head>
<body>
${signboardHeader('Admitra', 'Write a brief for a local shop and get a Telugu ad script, storyboard, posters, captions and WhatsApp lines. Only what you write here goes into the ad.')}
<main>
${errors.length ? `<div class="errors" role="alert"><strong>Fix these and try again:</strong><ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
<form method="post" action="/generate">
  <p class="hint">Type each field in English. Add the Telugu version on the right if you have it; otherwise the Telugu lines will carry the English text.</p>
  ${pair('business_name', 'Business name', '')}
  ${pair('offer', 'Offer', 'Exactly as you want customers to read it. Prices and discounts must be written here to appear anywhere.', true)}
  ${pair('audience', 'Audience', 'Who the ad is for.')}
  ${pair('call_to_action', 'Call to action', 'What should people do?')}
  <div class="row">
    <div class="field"><label for="phone">Phone</label><p class="hint">Digits, spaces and an optional +, e.g. +91 90000 00012</p><input id="phone" name="phone" value="${v('phone')}" required inputmode="tel"></div>
    <div class="field"><label for="length_seconds">Length in seconds</label><p class="hint">${MIN_LENGTH} to ${MAX_LENGTH}</p><input id="length_seconds" name="length_seconds" type="number" min="${MIN_LENGTH}" max="${MAX_LENGTH}" value="${v('length_seconds', '30')}" required></div>
  </div>
  <fieldset class="field" style="border:0;padding:0;margin:0 0 22px"><legend><strong>Tone</strong></legend><div class="chips">${tones}</div></fieldset>
  <div class="field"><label for="facts">Facts</label><p class="hint">One per line, up to 6. Add Telugu after a | sign, e.g. Parcel available | పార్శిల్ సౌకర్యం ఉంది</p><textarea id="facts" name="facts" rows="4">${v('facts')}</textarea></div>
  <div class="field"><label for="hashtags">Hashtags (optional)</label><input id="hashtags" name="hashtags" value="${v('hashtags')}" placeholder="VennelaTiffins SankrantiBreakfast"></div>
  <div class="field"><label class="check"><input type="checkbox" name="render" value="1"${values.render === '0' ? '' : ' checked'}> Render PNG posters and storyboard frames (about 10 seconds)</label></div>
  ${canUseLlm ? `<div class="field"><label class="check"><input type="checkbox" name="llm" value="1"${values.llm === '1' ? ' checked' : ''}> Draft copy with Claude (ANTHROPIC_API_KEY is set; output still goes through the fact guard)</label></div>` : ''}
  <button type="submit">Generate ad</button>
</form>
</main></body></html>`;
}

function resultPage(ad, slug, res) {
  const base = `/outputs/${slug}`;
  const links = [['index.html', 'Ad kit overview'], ['review/review.html', 'Review checklist'], ['storyboard/storyboard.html', 'Storyboard'], ['script.md', 'Script'], ['captions.md', 'Captions'], ['whatsapp.md', 'WhatsApp lines']];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Generated: ${esc(ad.meta.businessName)}</title><style>${PAGE_CSS('/fonts')} li { margin: 6px 0; }</style></head><body>
${signboardHeader(`Generated: ${esc(ad.meta.businessName)}`, `${ad.script.scenes.length} scenes, ${ad.script.totalSec}s, ${res.reviewItems} Telugu lines to review.`)}
<main><p class="note">Nothing is published. Review every Telugu line with a native speaker before using the ad.</p>
<ul>${links.map(([f, l]) => `<li><a href="${base}/${f}">${l}</a></li>`).join('')}</ul>
${ad.warnings.length ? `<h2>Warnings</h2><ul>${ad.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
<p><a href="/">Write another brief</a></p></main></body></html>`;
}

function send(res, status, body, type = 'text/html; charset=utf-8') {
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff' });
  res.end(body);
}

function serveStatic(res, root, rel) {
  let decoded;
  try { decoded = decodeURIComponent(rel); } catch { return send(res, 400, 'Bad path', 'text/plain'); }
  const file = path.resolve(root, '.' + path.sep + decoded);
  if (!file.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res, 404, 'Not found', 'text/plain');
  send(res, 200, fs.readFileSync(file), MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
}

export function createStudioServer({ outputRoot = path.resolve('outputs'), render = true, env = process.env } = {}) {
  const fontDir = copyFonts(path.join(outputRoot, '.fonts'));
  let counter = 0;
  const canUseLlm = Boolean(env.ANTHROPIC_API_KEY);
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/') return send(res, 200, formPage({ canUseLlm }));
      if (req.method === 'GET' && url.pathname.startsWith('/fonts/')) return serveStatic(res, fontDir, url.pathname.slice('/fonts/'.length));
      if (req.method === 'GET' && url.pathname.startsWith('/outputs/')) return serveStatic(res, outputRoot, url.pathname.slice('/outputs/'.length));
      if (req.method === 'POST' && url.pathname === '/generate') {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 100_000) return send(res, 413, 'Brief too large', 'text/plain');
        }
        const form = new URLSearchParams(body);
        const values = Object.fromEntries(form);
        values.render = form.get('render') ? '1' : '0';
        let brief;
        try {
          brief = normalizeBrief(formToRawBrief(form));
        } catch (e) {
          if (e instanceof BriefError) return send(res, 400, formPage({ values, errors: e.problems, canUseLlm }));
          throw e;
        }
        const provider = getProvider({ name: form.get('llm') && canUseLlm ? 'anthropic' : 'template', env });
        let ad;
        try {
          ad = await generateAd(brief, { provider });
        } catch (e) {
          if (e instanceof FactGuardError) return send(res, 422, formPage({ values, errors: [e.message], canUseLlm }));
          throw e;
        }
        const slug = `${brief.businessName.en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ad'}-${Date.now()}-${++counter}`;
        const result = await writeOutputs(ad, path.join(outputRoot, slug), { render: render && values.render === '1' });
        return send(res, 200, resultPage(ad, slug, result));
      }
      send(res, 404, 'Not found', 'text/plain');
    } catch (e) {
      send(res, 500, `Something went wrong while generating: ${esc(e.message)}`, 'text/plain; charset=utf-8');
    }
  });
}

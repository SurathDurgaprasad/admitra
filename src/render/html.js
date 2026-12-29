// HTML/SVG builders for posters, storyboard frames, the storyboard page and the output index.
// Visual language: hand-painted Telugu shop signboards. Turmeric boards, kumkum borders,
// neem-green phone plates, and a muggu (kolam) dot-lattice as the one decorative element.
import { FONT_STACK, fontFaceCss } from './fonts.js';
import { PHRASES } from '../templates/phrases.js';

export const COLORS = { pasupu: '#F2B705', kumkum: '#B3122E', neem: '#1F4D3A', limewash: '#F3F5EF', ink: '#1C2038', clay: '#E9DFC7' };

export const POSTER_SIZES = [
  { id: 'square', width: 1080, height: 1080, use: 'Instagram / Facebook feed' },
  { id: 'story', width: 1080, height: 1920, use: 'Instagram / WhatsApp status' },
  { id: 'landscape', width: 1200, height: 628, use: 'Facebook link / web banner' },
];

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtSec = (n) => `${Number.isInteger(n) ? n : n.toFixed(1)}s`;
const pad2 = (n) => String(n).padStart(2, '0');
export const frameName = (scene, ext) => `frame-${pad2(scene.index + 1)}.${ext}`;

/** Muggu lattice: a dot at each grid point with a looped diamond around it. */
export function mugguPattern(id, { stroke, dot, size = 44, width = 2.4 }) {
  const h = size / 2;
  const q = size * 0.18;
  return `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">
  <path d="M${h} ${q} Q${h + q} ${h - q} ${size - q} ${h} Q${h + q} ${h + q} ${h} ${size - q} Q${h - q} ${h + q} ${q} ${h} Q${h - q} ${h - q} ${h} ${q} Z" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>
  <circle cx="${h}" cy="${h}" r="${width * 1.3}" fill="${dot}"/>
  <circle cx="0" cy="0" r="${width}" fill="${dot}"/><circle cx="${size}" cy="0" r="${width}" fill="${dot}"/>
  <circle cx="0" cy="${size}" r="${width}" fill="${dot}"/><circle cx="${size}" cy="${size}" r="${width}" fill="${dot}"/>
</pattern>`;
}

const mugguBand = (id, opts) => `<svg class="muggu" aria-hidden="true" preserveAspectRatio="none"><defs>${mugguPattern(id, opts)}</defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;

// Shrinks every [data-fit] box's text until it fits; records the result for the render check.
const FIT_SCRIPT = `<script>
(async () => {
  await document.fonts.ready;
  const results = [];
  for (const box of document.querySelectorAll('[data-fit]')) {
    const text = box.firstElementChild;
    let size = Number(box.dataset.max);
    const min = Number(box.dataset.min);
    text.style.fontSize = size + 'px';
    while (size > min && (text.scrollHeight > box.clientHeight || text.scrollWidth > box.clientWidth)) {
      size -= 2;
      text.style.fontSize = size + 'px';
    }
    results.push({ id: box.dataset.fit, size, fits: text.scrollHeight <= box.clientHeight && text.scrollWidth <= box.clientWidth });
  }
  window.__fitResults = results;
  window.__fitDone = true;
})();
</script>`;

const POSTER_CSS = {
  square: { pad: 64, band: 88, shopTe: 64, shopEn: 26, headMax: 104, headMin: 44, offerEn: 26, fact: 32, maxFacts: 3, cta: 38, phone: 64, call: 34 },
  story: { pad: 80, band: 150, shopTe: 84, shopEn: 32, headMax: 132, headMin: 56, offerEn: 32, fact: 42, maxFacts: 3, cta: 50, phone: 80, call: 42 },
  landscape: { pad: 44, band: 0, shopTe: 56, shopEn: 22, headMax: 76, headMin: 34, offerEn: 20, fact: 0, maxFacts: 0, cta: 28, phone: 46, call: 26 },
};

export function posterHtml(ad, size, { fontBase = '../assets/fonts', draftTag = true } = {}) {
  const p = ad.poster;
  const t = POSTER_CSS[size.id];
  const c = COLORS;
  const facts = p.facts.slice(0, t.maxFacts);
  const draft = PHRASES['poster.draftTag'];
  const landscape = size.id === 'landscape';
  return `<!DOCTYPE html>
<html lang="te">
<head>
<meta charset="utf-8">
<title>${esc(p.name.en)} poster ${size.width}x${size.height}</title>
<style>
${fontFaceCss(fontBase)}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${size.width}px; height: ${size.height}px; overflow: hidden; }
body { font-family: ${FONT_STACK.body}; color: ${c.ink}; background: ${c.pasupu}; -webkit-font-smoothing: antialiased; }
.board { position: relative; width: ${size.width}px; height: ${size.height}px; display: grid; ${landscape
    ? `grid-template-columns: 420px 1fr; grid-template-rows: 1fr;`
    : `grid-template-rows: ${t.band}px auto 1fr auto auto auto auto; row-gap: ${Math.round(t.pad * 0.3)}px; padding: 0 ${t.pad}px ${t.pad}px;`}
  border: ${landscape ? 0 : Math.round(t.pad * 0.22)}px solid ${c.kumkum}; }
.band { position: relative; margin: 0 -${t.pad}px; background: ${c.kumkum}; }
.muggu { position: absolute; inset: 0; width: 100%; height: 100%; }
.shop { padding-top: ${Math.round(t.pad * 0.4)}px; }
.shop-te { font-family: ${FONT_STACK.display}; font-weight: 800; font-size: ${t.shopTe}px; line-height: 1.15; color: ${c.kumkum}; }
.shop-en { font-weight: 700; font-size: ${t.shopEn}px; letter-spacing: 0.02em; margin-top: 4px; }
.offer { overflow: hidden; display: flex; align-items: center; min-height: 0; }
.offer h1 { font-family: ${FONT_STACK.display}; font-weight: 800; line-height: 1.22; font-size: ${t.headMax}px; color: ${c.ink}; }
.offer-en { font-size: ${t.offerEn}px; line-height: 1.35; max-width: 34em; }
.facts { list-style: none; display: grid; gap: ${Math.round(t.fact * 0.35)}px; }
.facts li { font-size: ${t.fact}px; line-height: 1.3; font-weight: 700; padding-left: ${Math.round(t.fact * 1.1)}px; position: relative; }
.facts li::before { content: ''; position: absolute; left: 0; top: 0.42em; width: ${Math.round(t.fact * 0.42)}px; height: ${Math.round(t.fact * 0.42)}px; background: ${c.kumkum}; transform: rotate(45deg); }
.cta { font-family: ${FONT_STACK.display}; font-weight: 600; font-size: ${t.cta}px; line-height: 1.3; }
.plate { display: flex; align-items: baseline; justify-content: space-between; gap: 24px; flex-wrap: wrap; background: ${c.neem}; color: ${c.limewash}; padding: ${Math.round(t.phone * 0.28)}px ${Math.round(t.phone * 0.45)}px; border-radius: 6px; box-shadow: inset 0 0 0 4px ${c.neem}, inset 0 0 0 7px ${c.pasupu}; }
.plate .call { font-family: ${FONT_STACK.display}; font-weight: 600; font-size: ${t.call}px; }
.plate .phone { font-family: ${FONT_STACK.display}; font-weight: 800; font-size: ${t.phone}px; letter-spacing: 0.01em; white-space: nowrap; }
.draft { position: absolute; right: ${landscape ? 16 : t.pad}px; ${landscape ? 'bottom: 10px' : `top: ${Math.round(t.band * 0.5) - 16}px`}; font-size: ${landscape ? 13 : 18}px; font-weight: 700; background: ${c.limewash}; color: ${c.ink}; padding: 5px 12px; border-radius: 3px; }
.story .plate { flex-direction: column; align-items: flex-start; gap: 4px; }
.side { position: relative; background: ${c.neem}; color: ${c.pasupu}; display: flex; flex-direction: column; justify-content: flex-end; padding: ${t.pad}px; }
.side .muggu { opacity: 0.55; }
.side .shop-te, .side .shop-en { position: relative; color: ${c.pasupu}; }
.side .shop-en { color: ${c.limewash}; }
.main { display: grid; grid-template-rows: 1fr auto auto auto; row-gap: 14px; padding: ${t.pad}px; border: 14px solid ${c.kumkum}; border-left: 0; }
</style>
</head>
<body class="poster ${size.id}">
<div class="board">
${landscape ? `<aside class="side">${mugguBand('m', { stroke: c.pasupu, dot: c.limewash, size: 52, width: 2.6 })}
  <p class="shop-te" lang="te">${esc(p.name.te)}</p>${p.name.en !== p.name.te ? `<p class="shop-en" lang="en">${esc(p.name.en)}</p>` : ""}</aside>
<section class="main">
  <div class="offer" data-fit="headline" data-max="${t.headMax}" data-min="${t.headMin}"><h1 lang="te">${esc(p.headline.te)}</h1></div>
  ${p.headline.en !== p.headline.te ? `<p class="offer-en" lang="en">${esc(p.headline.en)}</p>` : "<p></p>"}
  <p class="cta" lang="te">${esc(p.cta.te)}</p>
  <div class="plate"><span class="call" lang="te">${esc(p.callLabel.te)}</span><span class="phone">${esc(p.phone)}</span></div>
</section>`
    : `<div class="band">${mugguBand('m', { stroke: c.limewash, dot: c.pasupu, size: Math.round(t.band * 0.5), width: 2.4 })}</div>
<header class="shop"><p class="shop-te" lang="te">${esc(p.name.te)}</p>${p.name.en !== p.name.te ? `<p class="shop-en" lang="en">${esc(p.name.en)}</p>` : ""}</header>
<div class="offer" data-fit="headline" data-max="${t.headMax}" data-min="${t.headMin}"><h1 lang="te">${esc(p.headline.te)}</h1></div>
${p.headline.en !== p.headline.te ? `<p class="offer-en" lang="en">${esc(p.headline.en)}</p>` : "<p></p>"}
${facts.length ? `<ul class="facts">${facts.map((f) => `<li lang="te">${esc(f.te)}</li>`).join('')}</ul>` : '<div></div>'}
<p class="cta" lang="te">${esc(p.cta.te)}</p>
<div class="plate"><span class="call" lang="te">${esc(p.callLabel.te)}</span><span class="phone">${esc(p.phone)}</span></div>`}
${draftTag ? `<p class="draft" lang="en"><span lang="te">${esc(draft.te)}</span>: Telugu needs native review</p>` : ''}
</div>
${FIT_SCRIPT}
</body>
</html>
`;
}

/** Greedy word wrap counted in grapheme clusters, so Telugu conjuncts count as one unit. */
export function wrap(text, maxUnits) {
  const seg = new Intl.Segmenter('te', { granularity: 'grapheme' });
  const units = (s) => [...seg.segment(s)].length;
  const lines = [];
  let cur = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && units(next) > maxUnits) { lines.push(cur); cur = word; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

const FRAME_THEME = {
  hook: { bg: COLORS.pasupu, fg: COLORS.ink, accent: COLORS.kumkum },
  intro: { bg: COLORS.limewash, fg: COLORS.ink, accent: COLORS.neem },
  offer: { bg: COLORS.kumkum, fg: COLORS.limewash, accent: COLORS.pasupu },
  fact: { bg: COLORS.limewash, fg: COLORS.ink, accent: COLORS.kumkum },
  audience: { bg: COLORS.clay, fg: COLORS.ink, accent: COLORS.neem },
  cta: { bg: COLORS.neem, fg: COLORS.limewash, accent: COLORS.pasupu },
};

export function frameSvg(scene, ad, { fontBase = '../assets/fonts' } = {}) {
  const W = 360, H = 640;
  const th = FRAME_THEME[scene.type] || FRAME_THEME.intro;
  const allTe = wrap(scene.onscreen.te, 8);
  const te = allTe.slice(0, 7);
  if (allTe.length > 7) te[6] += ' …'; // thumbnail only; the full line is in script.md and the storyboard page
  const en = wrap(scene.onscreen.en, 34).slice(0, 4);
  const teSize = te.length > 4 ? 28 : 32;
  const teLead = teSize * 1.35;
  const blockH = te.length * teLead + 18 + en.length * 20;
  let y = Math.max(170, (H - blockH) / 2 + teSize * 0.6);
  const teLines = te.map((l) => { const s = `<text x="28" y="${y.toFixed(0)}" class="te">${esc(l)}</text>`; y += teLead; return s; }).join('\n  ');
  y += 6;
  const enLines = en.map((l) => { const s = `<text x="28" y="${y.toFixed(0)}" class="en">${esc(l)}</text>`; y += 20; return s; }).join('\n  ');
  const total = ad.script.scenes.length;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" lang="te">
<title>Scene ${scene.index + 1} of ${total} (${scene.type}), ${fmtSec(scene.durationSec)}</title>
<style>
${fontFaceCss(fontBase)}
.te { font-family: ${FONT_STACK.display}; font-weight: 800; font-size: ${teSize}px; fill: ${th.fg}; }
.en { font-family: ${FONT_STACK.body}; font-size: 14px; fill: ${th.fg}; opacity: 0.85; }
.meta { font-family: ${FONT_STACK.body}; font-weight: 700; font-size: 15px; fill: ${th.fg}; }
.tag { font-family: ${FONT_STACK.body}; font-size: 12px; fill: ${th.fg}; }
</style>
<defs>${mugguPattern('mg', { stroke: th.accent, dot: th.fg, size: 30, width: 1.6 })}</defs>
<rect width="${W}" height="${H}" fill="${th.bg}"/>
<rect width="${W}" height="96" fill="url(#mg)" opacity="0.9"/>
<rect x="20" y="112" width="${W - 40}" height="2" fill="${th.accent}"/>
<text x="28" y="146" class="meta">Scene ${scene.index + 1} of ${total}: ${esc(scene.type)}</text>
<text x="${W - 28}" y="146" class="meta" text-anchor="end">${fmtSec(scene.durationSec)}</text>
  ${teLines}
  ${enLines}
<rect x="20" y="${H - 58}" width="${W - 40}" height="2" fill="${th.accent}"/>
<text x="28" y="${H - 30}" class="tag">${fmtSec(scene.startSec)} to ${fmtSec(scene.endSec)}. Telugu needs native review.</text>
</svg>
`;
}

export const PAGE_CSS = (fontBase) => `
${fontFaceCss(fontBase)}
:root { --pasupu: ${COLORS.pasupu}; --kumkum: ${COLORS.kumkum}; --neem: ${COLORS.neem}; --limewash: ${COLORS.limewash}; --ink: ${COLORS.ink}; --clay: ${COLORS.clay}; }
* { box-sizing: border-box; }
body { margin: 0; font-family: ${FONT_STACK.body}; color: var(--ink); background: var(--limewash); line-height: 1.5; }
a { color: var(--neem); text-underline-offset: 3px; }
a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 3px solid var(--kumkum); outline-offset: 2px; }
.signboard { position: relative; background: var(--kumkum); color: var(--limewash); padding: 28px clamp(16px, 4vw, 48px) 24px; overflow: hidden; }
.signboard .muggu { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0.22; }
.signboard > *:not(.muggu) { position: relative; }
.signboard h1 { font-family: ${FONT_STACK.display}; font-weight: 800; font-size: clamp(28px, 4vw, 44px); line-height: 1.15; margin: 0; color: var(--pasupu); }
.signboard p { margin: 6px 0 0; max-width: 70ch; }
main { padding: 24px clamp(16px, 4vw, 48px) 64px; max-width: 1200px; }
h2 { font-family: ${FONT_STACK.display}; font-weight: 800; font-size: 26px; margin: 36px 0 10px; }
.note { background: var(--pasupu); padding: 10px 14px; border-left: 6px solid var(--kumkum); max-width: 75ch; }
.te { font-size: 1.12em; }
.en { color: #454a63; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;

export const signboardHeader = (title, sub) => `<header class="signboard">${mugguBand('hdr', { stroke: COLORS.pasupu, dot: COLORS.limewash, size: 40, width: 2 })}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</header>`;

export function storyboardHtml(ad, { frameExt = 'png', fontBase = '../assets/fonts' } = {}) {
  const scenes = ad.script.scenes;
  const total = ad.script.totalSec;
  const timeline = scenes.map((s) => `<li style="flex-grow:${s.durationSec}" title="Scene ${s.index + 1}: ${fmtSec(s.durationSec)}"><span>${s.index + 1}</span></li>`).join('');
  const rows = scenes.map((s) => `
<article class="scene" id="scene-${s.index + 1}">
  <img src="${frameName(s, frameExt)}" width="180" height="320" alt="Frame for scene ${s.index + 1}: ${esc(s.onscreen.en)}">
  <div>
    <h3>Scene ${s.index + 1}: ${esc(s.type)} <span class="time">${fmtSec(s.startSec)} to ${fmtSec(s.endSec)} (${fmtSec(s.durationSec)})</span></h3>
    <dl>
      <dt>Visual</dt><dd>${esc(s.visual)}</dd>
      <dt>Voiceover</dt><dd><span class="te" lang="te">${esc(s.voiceover.te)}</span><br><span class="en">${esc(s.voiceover.en)}</span></dd>
      <dt>On screen</dt><dd><span class="te" lang="te">${esc(s.onscreen.te)}</span><br><span class="en">${esc(s.onscreen.en)}</span></dd>
    </dl>
    <p class="flag">Telugu needs native review</p>
  </div>
</article>`).join('');
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Storyboard: ${esc(ad.meta.businessName)}</title>
<style>${PAGE_CSS(fontBase)}
.timeline { display: flex; list-style: none; padding: 0; margin: 18px 0 6px; height: 34px; border: 2px solid var(--ink); }
.timeline li { display: flex; align-items: center; justify-content: center; border-right: 2px solid var(--ink); font-weight: 700; background: var(--pasupu); min-width: 0; }
.timeline li:nth-child(even) { background: var(--clay); }
.timeline li:last-child { border-right: 0; }
.scale { display: flex; justify-content: space-between; font-size: 14px; margin: 0 0 24px; }
.scene { display: grid; grid-template-columns: 180px 1fr; gap: 24px; padding: 22px 0; border-top: 2px solid var(--clay); }
.scene img { border: 2px solid var(--ink); background: var(--clay); }
.scene h3 { font-family: ${FONT_STACK.display}; font-weight: 800; font-size: 22px; margin: 0 0 8px; text-transform: capitalize; }
.time { font-family: ${FONT_STACK.body}; font-weight: 400; font-size: 15px; text-transform: none; margin-left: 8px; }
dl { display: grid; grid-template-columns: 110px 1fr; gap: 8px 16px; margin: 0; max-width: 80ch; }
dt { font-weight: 700; }
dd { margin: 0; }
.flag { display: inline-block; margin: 12px 0 0; font-size: 14px; font-weight: 700; color: var(--kumkum); }
@media (max-width: 640px) { .scene { grid-template-columns: 1fr; } dl { grid-template-columns: 1fr; } }
</style></head>
<body>
${signboardHeader(`Storyboard: ${esc(ad.meta.businessName)}`, `${scenes.length} scenes, ${total}s total, ${esc(ad.meta.tone)} tone. Generated by ${esc(ad.meta.provider)} engine.`)}
<main>
<p class="note">Every Telugu line below is a draft that needs native-speaker review. Use <a href="../review/review.html">the review checklist</a> to approve each line.</p>
<ol class="timeline" aria-label="Scene timeline">${timeline}</ol>
<div class="scale"><span>0s</span><span>${total}s</span></div>
${rows}
</main>
</body></html>
`;
}

export function indexHtml(ad, { posters, frameExt, rendered, fontBase = 'assets/fonts' }) {
  const posterLinks = posters.map((p) => `<li><a href="${p.href}">${p.width} x ${p.height}</a> <span class="en">${esc(p.use)}</span></li>`).join('');
  const warnings = ad.warnings.length ? `<h2>Warnings</h2><ul>${ad.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : '';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ad kit: ${esc(ad.meta.businessName)}</title>
<style>${PAGE_CSS(fontBase)} li { margin: 4px 0; } .thumbs { display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-start; } .thumbs img { border: 2px solid var(--ink); max-height: 260px; width: auto; }</style></head>
<body>
${signboardHeader(`Ad kit: ${esc(ad.meta.businessName)}`, `${ad.meta.lengthSeconds}s ${esc(ad.meta.tone)} ad. Copy engine: ${esc(ad.meta.provider)}.`)}
<main>
<p class="note">Telugu text is machine-assembled and needs native-speaker review before anything is published. Start with <a href="review/review.html">the review checklist</a>.</p>
${rendered ? `<div class="thumbs">${posters.map((p) => `<a href="${p.href}"><img src="${p.href}" alt="Poster ${p.width} by ${p.height}"></a>`).join('')}</div>` : '<p>Posters were not rendered to PNG in this run; the links open the HTML versions.</p>'}
<h2>Posters</h2><ul>${posterLinks}</ul>
<h2>Script and storyboard</h2><ul>
<li><a href="script.md">script.md</a> <span class="en">scene table with Telugu, English meaning and timings</span></li>
<li><a href="storyboard/storyboard.html">Storyboard page</a> <span class="en">${ad.script.scenes.length} frames as ${frameExt.toUpperCase()}</span></li></ul>
<h2>Social and WhatsApp</h2><ul>
<li><a href="captions.md">captions.md</a> <span class="en">Instagram and Facebook captions with hashtags</span></li>
<li><a href="whatsapp.md">whatsapp.md</a> <span class="en">${ad.whatsapp.length} broadcast lines</span></li></ul>
<h2>Review</h2><ul><li><a href="review/review.html">Review checklist</a></li><li><a href="review/review.csv">review.csv</a></li><li><a href="ad.json">ad.json</a> <span class="en">everything above as data</span></li></ul>
${warnings}
</main></body></html>
`;
}

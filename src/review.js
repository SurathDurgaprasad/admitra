// Native-review checklist: every Telugu line in an ad, with its English meaning,
// as CSV (for spreadsheets) and HTML (approve checkboxes + notes, saved in the browser).
import { esc, PAGE_CSS, signboardHeader } from './render/html.js';
import { REVIEW_STATUS } from './generate.js';

export function collectReviewItems(ad) {
  const items = [];
  const add = (file, key, line) => items.push({ id: `L${String(items.length + 1).padStart(3, '0')}`, file, key, te: line.te, en: line.en, status: REVIEW_STATUS });
  ad.script.scenes.forEach((s, i) => {
    add('script.md', `script.scenes[${i}].voiceover`, s.voiceover);
    add('script.md', `script.scenes[${i}].onscreen`, s.onscreen);
  });
  add('captions.md', 'captions.instagram', ad.captions.instagram);
  add('captions.md', 'captions.facebook', ad.captions.facebook);
  ad.whatsapp.forEach((w, i) => add('whatsapp.md', `whatsapp[${i}]`, w));
  add('posters/*', 'poster.name', ad.poster.name);
  add('posters/*', 'poster.headline', ad.poster.headline);
  ad.poster.facts.forEach((f, i) => add('posters/*', `poster.facts[${i}]`, f));
  add('posters/*', 'poster.cta', ad.poster.cta);
  return items;
}

const cell = (v) => {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(items) {
  const header = ['id', 'file', 'key', 'telugu', 'english_meaning', 'status', 'approved', 'reviewer_notes'];
  const rows = items.map((i) => [i.id, i.file, i.key, i.te, i.en, i.status, '', ''].map(cell).join(','));
  return '﻿' + [header.join(','), ...rows].join('\r\n') + '\r\n';
}

export function reviewHtml(ad, items, { fontBase = '../assets/fonts' } = {}) {
  const storageKey = `admitra-review:${ad.meta.businessName}:${ad.meta.lengthSeconds}`;
  const rows = items.map((i) => `<tr data-id="${esc(i.id)}">
  <td>${esc(i.id)}</td>
  <td><code>${esc(i.key)}</code><br><span class="en">${esc(i.file)}</span></td>
  <td class="te" lang="te">${esc(i.te).replace(/\n/g, '<br>')}</td>
  <td class="en">${esc(i.en).replace(/\n/g, '<br>')}</td>
  <td><label class="approve"><input type="checkbox" aria-label="Approve ${esc(i.id)}"> Approve</label><span class="status">${esc(i.status)}</span></td>
  <td><textarea rows="2" aria-label="Notes for ${esc(i.id)}" placeholder="Corrections or notes"></textarea></td>
</tr>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Native review: ${esc(ad.meta.businessName)}</title>
<style>${PAGE_CSS(fontBase)}
main { max-width: none; }
.table-wrap { overflow-x: auto; margin-top: 18px; border: 3px solid var(--ink); border-radius: 12px; }
table { border-collapse: collapse; width: 100%; }
th, td { text-align: left; vertical-align: top; padding: 12px 14px; border-bottom: 1px dashed #8a7660; }
th { background: var(--ink); color: var(--pasupu); position: sticky; top: 0; font-size: 15px; }
td.te { font-family: 'Anek Telugu', 'Noto Sans Telugu', 'Nirmala UI', 'Gautami', sans-serif; font-weight: 600; font-size: 20px; line-height: 1.7; min-width: 18ch; max-width: 40ch; }
td.en { max-width: 40ch; }
code { font-size: 13px; overflow-wrap: anywhere; }
tr.ok { background: #e6f1ea; }
tr.ok .status { color: var(--neem); }
.status { display: block; font-size: 13px; color: var(--kumkum); font-weight: 700; margin-top: 6px; }
.approve { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-weight: 700; white-space: nowrap; cursor: pointer; }
.approve input { width: 22px; height: 22px; accent-color: var(--neem); }
textarea { width: 100%; min-width: 16ch; font: inherit; font-size: 16px; border: 2px solid #8a7660; border-radius: 10px; padding: 8px 10px; background: #fff; }
textarea:focus { border-color: var(--ink); }
.bar { position: sticky; top: 0; z-index: 2; display: flex; gap: 16px; align-items: center; flex-wrap: wrap; margin-top: 16px; padding: 12px 0; background: #fff; }
.bar strong { font-size: 18px; }
</style></head>
<body>
${signboardHeader(`Native review: ${esc(ad.meta.businessName)}`, `${items.length} Telugu lines. Each one is a draft that needs native-speaker review before publishing.`)}
<main>
<p class="note">Read each Telugu line against its intended English meaning. Tick Approve only when the Telugu is natural and says exactly what the English says. Write corrections in Notes. Decisions are saved in this browser; use Download to share them.</p>
<div class="bar"><strong id="progress" aria-live="polite">0 of ${items.length} approved</strong><button type="button" id="download">Download review CSV</button></div>
<div class="table-wrap"><table>
<thead><tr><th>ID</th><th>Where</th><th>Telugu</th><th>Intended English meaning</th><th>Decision</th><th>Notes</th></tr></thead>
<tbody>
${rows}
</tbody></table></div>
</main>
<script>
const KEY = ${JSON.stringify(storageKey)};
const STATUS = ${JSON.stringify(REVIEW_STATUS)};
const rows = [...document.querySelectorAll('tbody tr')];
const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
function update() {
  const state = {};
  let ok = 0;
  for (const r of rows) {
    const box = r.querySelector('input'), note = r.querySelector('textarea');
    r.classList.toggle('ok', box.checked);
    r.querySelector('.status').textContent = box.checked ? 'approved' : STATUS;
    if (box.checked) ok++;
    state[r.dataset.id] = { approved: box.checked, notes: note.value };
  }
  document.getElementById('progress').textContent = ok + ' of ' + rows.length + ' approved';
  localStorage.setItem(KEY, JSON.stringify(state));
}
for (const r of rows) {
  const s = saved[r.dataset.id];
  if (s) { r.querySelector('input').checked = s.approved; r.querySelector('textarea').value = s.notes || ''; }
  r.querySelector('input').addEventListener('change', update);
  r.querySelector('textarea').addEventListener('input', update);
}
update();
const cell = (v) => /[",\\r\\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
document.getElementById('download').addEventListener('click', () => {
  const lines = ['id,key,telugu,english_meaning,status,approved,reviewer_notes'];
  for (const r of rows) {
    const t = r.querySelectorAll('td');
    const ok = r.querySelector('input').checked;
    lines.push([r.dataset.id, t[1].querySelector('code').textContent, t[2].innerText, t[3].innerText, ok ? 'approved' : STATUS, ok ? 'yes' : 'no', r.querySelector('textarea').value].map(cell).join(','));
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\\uFEFF' + lines.join('\\r\\n')], { type: 'text/csv' }));
  a.download = 'review-decisions.csv';
  a.click();
});
</script>
</body></html>
`;
}

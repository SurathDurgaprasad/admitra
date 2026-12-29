// Hosted studio page. Sends the brief to /api/generate with the customer's access code and shows
// the ad (same ad.json the CLI writes). All text is inserted with textContent, never as HTML.
import { formToRawBrief } from './lib/brief-form.js';
import { PLANS } from './lib/plans.js';
import { readAdResponse, scriptRows, adLines } from './lib/view.js';

const $ = (id) => document.getElementById(id);
const TONES = ['friendly', 'festive', 'premium', 'urgent'];
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };

for (const t of TONES) {
  const label = el('label', undefined, 'chip');
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'tone', value: t, checked: t === 'friendly' });
  label.append(input, ` ${t}`);
  $('tones').append(label);
}
for (const p of PLANS) {
  const li = el('li', undefined, 'plan');
  li.append(el('h3', p.name), el('p', `₹${p.price.toLocaleString('en-IN')} a month`, 'price'));
  const ul = el('ul');
  ul.append(el('li', `${p.generations} ad packs a month`), el('li', `${p.posters} posters`), el('li', p.videos ? `${p.videos} videos` : 'No video'));
  li.append(ul);
  $('plan-row').append(li);
}

const bilingual = (pair) => {
  const d = el('div', undefined, 'line');
  d.append(el('p', pair.te, 'te'), el('p', pair.en, 'en'));
  d.firstChild.lang = 'te';
  return d;
};

let lastAd = null;
function show(result) {
  const { ad } = result;
  lastAd = ad;
  $('result').hidden = false;
  $('usage').textContent = `${result.plan} plan: used ${result.used} of ${result.limit} ad packs this month.`;
  $('warnings').replaceChildren(...ad.warnings.map((w) => el('li', w)));
  const body = $('script').tBodies[0];
  body.replaceChildren(...scriptRows(ad).map((r) => {
    const tr = el('tr');
    tr.append(el('td', r.time), el('td', r.visual));
    const vo = el('td'); vo.append(bilingual(r.voiceover));
    const os = el('td'); os.append(bilingual(r.onscreen));
    tr.append(vo, os);
    return tr;
  }));
  const lines = adLines(ad);
  $('poster').replaceChildren(...lines.poster.map(bilingual));
  $('captions').replaceChildren(...lines.captions.map((c) => { const d = bilingual(c); d.append(el('p', c.hashtags.join(' '), 'tags')); return d; }));
  $('whatsapp').replaceChildren(...lines.whatsapp.map(bilingual));
  $('result').scrollIntoView({ behavior: 'smooth' });
}

$('download').addEventListener('click', () => {
  if (!lastAd) return;
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(lastAd, null, 2)], { type: 'application/json' }));
  a.download = 'ad.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('brief').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const form = new FormData(ev.target);
  $('problems').textContent = '';
  $('status').textContent = 'Writing your ad. This can take up to a minute.';
  $('go').disabled = true;
  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-access-code': form.get('access') || '' },
      body: JSON.stringify(formToRawBrief(form)),
    });
    const out = readAdResponse(res.status, await res.text());
    if (out.ok) { $('status').textContent = ''; show(out.result); }
    else { $('status').textContent = ''; $('problems').textContent = out.message; }
  } catch {
    $('status').textContent = '';
    $('problems').textContent = 'Could not reach the studio. Check your connection and try again.';
  } finally {
    $('go').disabled = false;
  }
});

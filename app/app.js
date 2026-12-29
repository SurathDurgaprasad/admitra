// Studio page. Free for everyone. Sends the brief to the API (api/generate) and shows the ad (same
// ad.json the CLI writes). With the visitor's own Claude key saved, the key goes with that request in
// the X-Anthropic-Key header and Claude writes the copy; without it the template engine does. When no
// API answers (GitHub Pages without apiBase in config.js), the template engine runs here in the browser.
// All text is inserted with textContent, never as HTML; the only markup set with innerHTML is the fixed
// poster artwork below, which holds no user text.
import { formToRawBrief } from './lib/brief-form.js';
import { readAdResponse, scriptRows, adLines } from './lib/view.js';
import { createKeyStore, looksLikeKey, aiHeaders, apiUrl } from './lib/key-store.js';

{
  const $ = (id) => document.getElementById(id);
  const TONES = ['friendly', 'festive', 'premium', 'urgent'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const isTe = (s) => /[\u0C00-\u0C7F]/.test(String(s || ''));
  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text !== undefined && text !== null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const say = (tag, text, cls) => { const e = el(tag, text, cls); e.lang = isTe(text) ? 'te' : 'en'; return e; };
  const form = $('brief');
  let lastAd = null;
  let busy = false;
  // What answers: 'api' (a server with the hosted API) or 'browser' (template engine in this page).
  let backend = 'unknown';
  let serverMode = 'template';
  let health = null; // the /api/health check, awaited before the first ad
  const apiBase = globalThis.ADMITRA_CONFIG?.apiBase || '';
  const keys = createKeyStore({ session: globalThis.sessionStorage, local: globalThis.localStorage });

  // ---------- form ----------
  for (const t of TONES) {
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'tone', id: `tone-${t}`, value: t, checked: t === 'friendly', defaultChecked: t === 'friendly' });
    const label = el('label', t[0].toUpperCase() + t.slice(1));
    label.htmlFor = input.id;
    $('tones').append(input, label);
  }
  if (matchMedia('(min-width: 901px)').matches) $('more').open = true;

  const SAMPLE = {
    business_name: 'Vennela Tiffins',
    offer: 'Free filter coffee with every breakfast plate this Sankranti week',
    audience: 'Office-goers and families in the neighbourhood',
    call_to_action: 'Visit us or call to order ahead',
    phone: '+91 90000 00012',
    length_seconds: '30',
    facts: 'Open from 6:30 AM\nIdli, dosa and pesarattu made fresh every morning\nParcel available',
    hashtags: 'VennelaTiffins SankrantiBreakfast',
  };
  const REQUIRED = [
    ['business_name', 'Add the business name.'],
    ['offer', 'Describe the offer in a line.'],
    ['audience', 'Say who the ad is for.'],
    ['call_to_action', 'Say what customers should do.'],
    ['phone', 'Add the phone number for orders.'],
  ];

  function showProblems(lead, text) {
    const box = $('problems');
    box.replaceChildren();
    if (!text) return;
    box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 7v6M12 16.5v.5"/></svg>';
    const msg = el('div');
    msg.append(el('b', lead), ` ${text}`);
    box.append(msg);
  }
  for (const [id] of REQUIRED) $(id).addEventListener('input', () => { if ($(id).value.trim()) $(id).removeAttribute('aria-invalid'); });

  // ---------- the live poster ----------
  // Fixed artwork only; picked by a keyword in the brief, so the board looks like the shop.
  const STEAM = '<g class="steam" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"><path pathLength="1" d="M75 62c-8-12 8-20 0-32s8-20 0-28"/><path pathLength="1" d="M110 58c-8-12 8-20 0-32s8-20 0-28"/><path pathLength="1" d="M145 62c-8-12 8-20 0-32s8-20 0-28"/></g>';
  const ART = {
    food: `<svg viewBox="0 0 220 230" aria-hidden="true">${STEAM}<ellipse cx="110" cy="96" rx="82" ry="38" fill="#fff4d6" stroke="#20160f" stroke-width="6"/><g fill="#eca028"><ellipse cx="82" cy="88" rx="9" ry="4"/><ellipse cx="122" cy="82" rx="9" ry="4"/><ellipse cx="146" cy="96" rx="9" ry="4"/><ellipse cx="98" cy="100" rx="9" ry="4" transform="rotate(-14 98 100)"/></g><path d="M118 92q10-14 22-8q-8 14-22 8z" fill="#2e7d4f"/><ellipse cx="110" cy="172" rx="104" ry="56" fill="#96462a" stroke="#20160f" stroke-width="7"/><path d="M38 150q22-16 50-18" fill="none" stroke="#c8704a" stroke-width="8" stroke-linecap="round"/><rect x="18" y="108" width="184" height="28" rx="13" fill="#e9cf9b" stroke="#20160f" stroke-width="6"/><path d="M20 172q90 44 180 0" fill="none" stroke="#f4b400" stroke-width="10"/><g fill="#fff"><circle cx="40" cy="182" r="7"/><circle cx="75" cy="194" r="7"/><circle cx="110" cy="198" r="7"/><circle cx="145" cy="194" r="7"/><circle cx="180" cy="182" r="7"/></g></svg>`,
    sweets: '<svg viewBox="0 0 220 230" aria-hidden="true"><path d="M28 120l26-62h112l26 62z" fill="#b5172f" stroke="#20160f" stroke-width="7" stroke-linejoin="round"/><g fill="#f39c12" stroke="#20160f" stroke-width="5"><circle cx="70" cy="128" r="24"/><circle cx="150" cy="128" r="24"/><circle cx="110" cy="122" r="26"/><circle cx="90" cy="92" r="22"/><circle cx="130" cy="92" r="22"/></g><g fill="#fff4d6"><circle cx="64" cy="122" r="3"/><circle cx="104" cy="114" r="3"/><circle cx="146" cy="120" r="3"/><circle cx="86" cy="86" r="3"/><circle cx="126" cy="86" r="3"/></g><rect x="20" y="138" width="180" height="78" rx="10" fill="#96462a" stroke="#20160f" stroke-width="7"/><path d="M20 164h180" stroke="#f4b400" stroke-width="10"/><g fill="#fff"><circle cx="56" cy="194" r="7"/><circle cx="110" cy="194" r="7"/><circle cx="164" cy="194" r="7"/></g></svg>',
    salon: '<svg viewBox="0 0 220 230" aria-hidden="true"><path d="M86 196h68l-10 22h-48z" fill="#96462a" stroke="#20160f" stroke-width="6" stroke-linejoin="round"/><rect x="114" y="168" width="12" height="30" fill="#20160f"/><ellipse cx="120" cy="96" rx="66" ry="80" fill="#f4b400" stroke="#20160f" stroke-width="7"/><ellipse cx="120" cy="96" rx="50" ry="64" fill="#cfe8e4" stroke="#20160f" stroke-width="5"/><path d="M92 62q14-14 30-14" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><g stroke="#20160f" stroke-width="6" stroke-linecap="round"><path d="M18 120l52 52M18 172l52-52"/></g><g fill="#b5172f" stroke="#20160f" stroke-width="5"><circle cx="20" cy="118" r="11"/><circle cx="20" cy="174" r="11"/></g></svg>',
    shop: '<svg viewBox="0 0 220 230" aria-hidden="true"><path d="M70 80c0-40 80-40 80 0" fill="none" stroke="#20160f" stroke-width="10"/><rect x="30" y="80" width="160" height="140" rx="16" fill="#96462a" stroke="#20160f" stroke-width="7"/><path d="M30 130h160" stroke="#f4b400" stroke-width="12"/><g fill="#fff"><circle cx="60" cy="170" r="8"/><circle cx="110" cy="170" r="8"/><circle cx="160" cy="170" r="8"/></g><path d="M150 78l40 8-8 34-40-8z" fill="#fff4d6" stroke="#20160f" stroke-width="5" stroke-linejoin="round"/><circle cx="156" cy="88" r="4" fill="#20160f"/></svg>',
  };
  const artFor = (text) => {
    const t = text.toLowerCase();
    if (/sweet|laddu|mithai|bakery|cake|halwa|jalebi/.test(t)) return ART.sweets;
    if (/salon|parlou?r|hair|beauty|spa|bridal|mehendi/.test(t)) return ART.salon;
    if (/tiffin|biryani|coffee|tea|meal|food|restaurant|hotel|mess|kitchen|dosa|idli|plate|curry|thali|breakfast|lunch|dinner/.test(t)) return ART.food;
    return ART.shop;
  };

  /** board = { name, nameEn, headline, ribbon, items[], label, phone, artText } */
  function paintBoard(board, { fresh = false } = {}) {
    const b = $('board');
    const brand = el('div', undefined, 'p-brand');
    brand.append(say('span', board.name, 'p-name'));
    if (board.nameEn && board.nameEn !== board.name) brand.append(say('span', board.nameEn, 'p-loc'));
    const head = say('p', board.headline, `p-head${board.headline.length > 90 ? ' longer' : board.headline.length > 44 ? ' long' : ''}`);
    const parts = [brand, head];
    if (board.ribbon) parts.push(say('p', board.ribbon, 'p-rib')); else parts.push(el('span'));
    const mid = el('div', undefined, 'p-mid');
    const items = el('ul', undefined, 'p-items');
    items.append(...board.items.slice(0, 3).map((t) => say('li', t)));
    const art = el('div', undefined, 'p-art');
    art.innerHTML = artFor(board.artText);
    mid.append(items, art);
    const foot = el('div', undefined, 'p-foot');
    foot.append(say('p', board.label), el('b', board.phone || ' '));
    parts.push(mid, foot);
    b.replaceChildren(...parts);
    if (fresh) { b.classList.remove('fresh'); void b.offsetWidth; b.classList.add('fresh'); }
  }

  function boardFromForm() {
    const raw = formToRawBrief(new FormData(form));
    const typed = ['business_name', 'offer', 'call_to_action', 'phone'].some((k) => raw[k]) || raw.facts.length;
    if (!typed) {
      return {
        sample: true, name: SAMPLE.business_name, headline: SAMPLE.offer, ribbon: SAMPLE.call_to_action,
        items: SAMPLE.facts.split('\n'), label: 'Call', phone: SAMPLE.phone, artText: `${SAMPLE.business_name} ${SAMPLE.offer}`,
      };
    }
    return {
      sample: false,
      name: raw.business_name_te || raw.business_name || 'Your business name',
      nameEn: raw.business_name_te ? raw.business_name : '',
      headline: raw.offer_te || raw.offer || 'Your offer goes here',
      ribbon: raw.call_to_action_te || raw.call_to_action,
      items: raw.facts.map((f) => f.te || f.en),
      label: 'Call',
      phone: raw.phone,
      artText: [raw.business_name, raw.offer, ...raw.facts.map((f) => f.en)].join(' '),
    };
  }

  function boardFromAd(ad) {
    const p = ad.poster;
    return {
      name: p.name.te, nameEn: p.name.en, headline: p.headline.te, ribbon: p.cta.te,
      items: p.facts.map((f) => f.te), label: p.callLabel.te, phone: p.phone,
      artText: [p.name.en, p.headline.en, ...p.facts.map((f) => f.en)].join(' '),
    };
  }

  function preview() {
    const board = boardFromForm();
    paintBoard(board);
    $('board-cap').textContent = board.sample
      ? 'Sample poster for a made-up tiffin centre. It fills in as you type.'
      : lastAd
        ? 'Preview of your edits. Press Write my ad for the Telugu version.'
        : 'Live preview from your brief. Press Write my ad for the Telugu version.';
  }
  form.addEventListener('input', preview);
  form.addEventListener('change', preview);

  // ---------- result tabs ----------
  const TABS = [['script', 'Script and storyboard'], ['poster', 'Poster lines'], ['captions', 'Captions'], ['whatsapp', 'WhatsApp lines']];
  for (const [id, label] of TABS) {
    const b = el('button', label);
    Object.assign(b, { type: 'button', id: `tab-${id}` });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', `panel-${id}`);
    $('tabs').append(b);
  }
  function selectTab(id) {
    for (const [t] of TABS) {
      const on = t === id;
      $(`tab-${t}`).setAttribute('aria-selected', String(on));
      $(`tab-${t}`).tabIndex = on ? 0 : -1;
      $(`panel-${t}`).classList.toggle('on', on);
    }
  }
  selectTab('script');
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) selectTab(b.id.slice(4)); });
  $('tabs').addEventListener('keydown', (e) => {
    const ids = TABS.map(([t]) => t);
    const i = ids.findIndex((t) => $(`tab-${t}`).getAttribute('aria-selected') === 'true');
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1 + ids.length, Home: 0, End: ids.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = ids[to % ids.length];
    selectTab(next);
    $(`tab-${next}`).focus();
  });

  /** A Telugu line with its English meaning underneath (hidden by the gloss switch). */
  const bilingual = (pair, cls = 'te') => {
    const d = el('div', undefined, 'line');
    d.append(say('p', pair.te, cls));
    if (pair.en && pair.en !== pair.te) d.append(say('p', pair.en, 'en'));
    return d;
  };

  function copyButton(label, text, selectEl) {
    const btn = el('button', 'Copy', 'copy');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Copy ${label}`);
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
        btn.classList.add('done');
        $('copy-status').textContent = `${label} copied.`;
      } catch {
        const r = document.createRange();
        r.selectNodeContents(selectEl);
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
        btn.textContent = 'Selected, copy it';
        $('copy-status').textContent = `Copy is blocked here. The ${label} text is selected so you can copy it yourself.`;
      }
      setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 2200);
    });
    return btn;
  }

  const who = (ad, where) => {
    const w = el('div', undefined, 'post-who');
    const name = ad.poster.name.en || 'A';
    w.append(el('span', name.trim().charAt(0).toUpperCase(), 'ava'));
    w.firstChild.setAttribute('aria-hidden', 'true');
    const t = el('span');
    t.append(el('b', name), el('small', where));
    w.append(t);
    return w;
  };

  function show(result) {
    const { ad } = result;
    lastAd = ad;
    $('result').hidden = false;
    $('result-h').textContent = `Your ad for ${ad.meta.businessName}`;
    $('usage').textContent = ad.meta.provider === 'anthropic'
      ? `Written by Claude${result.usedKey === 'yours' ? ' with your key' : ''}, then fact-checked against your brief.`
      : 'Written by AdMitra\'s Telugu templates, using only your brief.';
    $('warnings').replaceChildren(...ad.warnings.map((w) => el('li', w)));

    // script and storyboard
    const rows = scriptRows(ad);
    const scenes = ad.script.scenes;
    $('script-lede').textContent = `${ad.script.totalSec} second video in ${scenes.length} scenes. Each card shows what the camera sees, the voiceover and the words on screen.`;
    $('timeline').setAttribute('aria-label', `Where each scene falls in the ${ad.script.totalSec} seconds`);
    $('timeline').replaceChildren(...scenes.map((s, i) => {
      const li = el('li');
      li.style.flexGrow = String(s.durationSec);
      const a = el('a');
      a.href = `#scene-${i + 1}`;
      const b = el('b');
      b.append(el('span', 'Scene ', 'lbl'), String(i + 1));
      a.append(b, el('span', `${s.durationSec} s`));
      li.append(a);
      return li;
    }));
    $('script').replaceChildren(...rows.map((r, i) => {
      const card = el('article', undefined, 'frame');
      card.id = `scene-${i + 1}`;
      const top = el('div', undefined, 'frame-top');
      top.append(el('span', `Scene ${i + 1}, ${scenes[i].type}`), el('span', r.time));
      const shot = el('div', undefined, 'frame-shot');
      shot.append(el('span', r.visual));
      const line = el('div', undefined, 'frame-line');
      line.append(el('div', 'Voiceover', 'who'), bilingual(r.voiceover), el('div', 'On screen', 'who'), bilingual(r.onscreen));
      card.append(top, shot, line);
      return card;
    }));

    // poster, captions, WhatsApp
    const lines = adLines(ad);
    $('poster').replaceChildren(...lines.poster.map((p) => { const li = el('li'); li.append(bilingual(p)); return li; }));
    $('captions').replaceChildren(...[['Instagram', lines.captions[0]], ['Facebook', lines.captions[1]]].map(([title, c]) => {
      const wrap = el('div');
      const post = el('article', undefined, 'copyable post');
      const text = say('div', c.te, 'post-text');
      const tags = c.hashtags.join(' ');
      post.append(el('h3', title), copyButton(`${title} caption`, tags ? `${c.te}\n\n${tags}` : c.te, text), who(ad, 'Sponsored post'), text);
      if (tags) post.append(el('p', tags, 'tags'));
      wrap.append(post);
      if (c.en && c.en !== c.te) { const g = el('div', undefined, 'post-gloss'); g.append(say('p', c.en, 'en')); wrap.append(g); }
      return wrap;
    }));
    const n = lines.whatsapp.length;
    $('whatsapp-lede').textContent = `${n} short lines for a WhatsApp broadcast or status. Send only to customers who opted in.`;
    $('whatsapp').replaceChildren(...lines.whatsapp.map((w, i) => {
      const card = el('article', undefined, 'wa');
      card.setAttribute('aria-label', `WhatsApp line ${i + 1} of ${n}`);
      const bars = el('div', undefined, 'st-bars');
      bars.setAttribute('aria-hidden', 'true');
      bars.append(...lines.whatsapp.map((_, j) => el('i', undefined, j < i ? 'seen' : j === i ? 'now' : '')));
      const body = el('div', undefined, 'st-body');
      const te = say('span', w.te);
      body.append(te);
      if (w.en && w.en !== w.te) body.append(say('p', w.en, 'en'));
      card.append(bars, who(ad, `Line ${i + 1}`), body, copyButton(`WhatsApp line ${i + 1}`, w.te, te));
      return card;
    }));
    selectTab('script');

    paintBoard(boardFromAd(ad), { fresh: true });
    $('board-cap').textContent = 'Poster lines from your ad. Every Telugu line needs a native speaker\'s check before you post it.';
    const ready = $('ready');
    const p = el('p');
    p.append(el('b', 'Ad ready.'), ` ${scenes.length} scene script, poster lines, 2 captions and ${n} WhatsApp lines for ${ad.meta.businessName}.`);
    const go = el('a', 'See the ad', 'ready-go');
    go.href = '#result';
    ready.replaceChildren(p, go);
    $('status').textContent = `Ad ready for ${ad.meta.businessName}: ${scenes.length} scenes, 2 captions and ${n} WhatsApp lines.`;
  }

  $('gloss').addEventListener('change', (e) => document.body.classList.toggle('no-gloss', !e.target.checked));

  $('download').addEventListener('click', () => {
    if (!lastAd) return;
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(lastAd, null, 2)], { type: 'application/json' }));
    a.download = 'ad.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  // ---------- your Claude key ----------
  const usingKey = () => backend === 'api' && Boolean(keys.get());
  function paintEngine() {
    const saved = Boolean(keys.get());
    let label;
    let note;
    if (usingKey()) {
      label = 'Using your key';
      note = 'Claude writes the copy, then a fact check makes sure it only uses what is in your brief.';
    } else if (saved && backend === 'browser') {
      label = 'Template mode';
      note = 'This page has no AI server connected, so your key is not used here. AdMitra\'s Telugu templates write the copy.';
    } else if (backend === 'api' && serverMode === 'claude') {
      label = 'Claude mode';
      note = 'This studio\'s own key writes the copy. Add your Claude key to use your own account instead.';
    } else {
      label = 'Template mode';
      note = 'Add your Claude key for AI-written results. Until then AdMitra\'s Telugu templates write the copy, using only what is in your brief.';
    }
    $('engine').classList.toggle('on', usingKey());
    $('engine-label').textContent = label;
    $('engine-note').textContent = note;
    $('key-open').textContent = saved ? 'Change your Claude key' : 'Add your Claude key';
    $('key-state').textContent = saved
      ? `${label}. A key is saved ${keys.remembered() ? 'on this device' : 'in this tab until you close it'}.`
      : 'Template mode. No key saved.';
    $('key-remove').hidden = !saved;
  }

  const dialog = $('key-dialog');
  const keyInput = $('key-input');
  function keyError(text) {
    $('key-error').textContent = text;
    $('key-error').hidden = !text;
    if (text) keyInput.setAttribute('aria-invalid', 'true'); else keyInput.removeAttribute('aria-invalid');
  }
  function openKeys() {
    keyInput.value = ''; // never prefilled
    keyError('');
    $('key-remember').checked = keys.remembered();
    paintEngine();
    dialog.showModal();
    keyInput.focus();
  }
  for (const b of document.querySelectorAll('[data-open-key]')) b.addEventListener('click', openKeys);
  $('key-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { keyInput.value = ''; });
  keyInput.addEventListener('input', () => { if ($('key-error').textContent && looksLikeKey(keyInput.value)) keyError(''); });
  $('key-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = keyInput.value.trim();
    if (!value) { keyError('Paste your key first. It starts with sk-ant-.'); keyInput.focus(); return; }
    if (!looksLikeKey(value)) { keyError("That doesn't look like a Claude API key. Keys start with sk-ant- and have no spaces."); keyInput.focus(); return; }
    if (!keys.save(value, $('key-remember').checked)) { keyError('This browser would not store the key. Turn off private browsing or allow site storage, then try again.'); return; }
    dialog.close();
    paintEngine();
    $('status').textContent = backend === 'browser'
      ? 'Key saved. This page has no AI server connected, so the templates still write the copy.'
      : 'Key saved. Claude will write your next ad.';
  });
  $('key-remove').addEventListener('click', () => {
    keys.clear();
    dialog.close();
    paintEngine();
    $('status').textContent = 'Key removed from this browser. The templates write the copy now.';
  });

  // ---------- template engine in the browser (no API on this site) ----------
  let engine = null;
  const loadEngine = async () => {
    engine ??= Promise.all([import('./engine/generate.js'), import('./engine/brief-core.js')])
      .then(([g, b]) => ({ generateAd: g.generateAd, normalizeBrief: b.normalizeBrief, BriefError: b.BriefError }));
    return engine;
  };
  async function writeInBrowser(raw) {
    const { generateAd, normalizeBrief, BriefError } = await loadEngine();
    try {
      return { ok: true, result: { ad: await generateAd(normalizeBrief(raw)), usedKey: 'none' } };
    } catch (err) {
      if (err instanceof BriefError) return { ok: false, message: `Fix the brief and try again. ${err.problems.join('; ')}.` };
      return { ok: false, message: 'The ad mentioned something that is not in your brief, so it was not used. Add the fact to the brief or change the wording.' };
    }
  }

  // ---------- write the ad ----------
  async function writeAd() {
    const data = new FormData(form);
    const steps = [...$('making').querySelectorAll('li')];
    const tick = (i) => steps.forEach((li, j) => { li.classList.toggle('done', j < i); li.classList.toggle('now', j === i); });
    busy = true;
    showProblems('', '');
    $('go').disabled = true;
    $('go').setAttribute('aria-busy', 'true');
    $('go').textContent = 'Writing your ad';
    $('status').textContent = 'Writing your ad. This can take up to a minute.';
    $('ready').replaceChildren();
    $('making').hidden = false;
    if (matchMedia('(max-width: 900px)').matches) $('board-wrap').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
    let i = 0;
    tick(0);
    // The steps only show that work is going on; the last one waits for the studio's answer.
    if (health) await health;
    const claude = usingKey() || (backend === 'api' && serverMode === 'claude');
    const timer = setInterval(() => { if (i < steps.length - 1) tick(++i); }, claude ? 6000 : 400);
    try {
      let out;
      let status = 200;
      if (backend === 'api') {
        const res = await fetch(apiUrl(apiBase, 'api/generate'), {
          method: 'POST',
          headers: aiHeaders(usingKey() ? keys.get() : ''),
          body: JSON.stringify(formToRawBrief(data)),
          referrerPolicy: 'no-referrer',
        });
        status = res.status;
        out = readAdResponse(res.status, await res.text());
      } else {
        await wait(calm.matches ? 0 : 900);
        out = await writeInBrowser(formToRawBrief(data));
      }
      tick(steps.length);
      await wait(calm.matches ? 0 : 200);
      $('making').hidden = true;
      if (out.ok) show(out.result);
      else {
        $('status').textContent = '';
        showProblems('The ad was not written.', out.message);
        if (status === 400 && /API key/.test(out.message)) $('key-open').focus();
        preview();
      }
    } catch {
      $('making').hidden = true;
      $('status').textContent = '';
      showProblems('The ad was not written.', 'Could not reach the studio. Check your connection and try again.');
    } finally {
      clearInterval(timer);
      busy = false;
      $('go').disabled = false;
      $('go').removeAttribute('aria-busy');
      $('go').textContent = 'Write my ad';
    }
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (busy) return;
    const missing = REQUIRED.filter(([id]) => !$(id).value.trim());
    for (const [id] of REQUIRED) {
      if (missing.some(([m]) => m === id)) $(id).setAttribute('aria-invalid', 'true');
      else $(id).removeAttribute('aria-invalid');
    }
    if (missing.length) {
      showProblems('Almost there.', missing.map(([, m]) => m).join(' '));
      $(missing[0][0]).focus();
      return;
    }
    writeAd();
  });

  $('sample').addEventListener('click', () => {
    if (busy) return;
    for (const [k, v] of Object.entries(SAMPLE)) form.elements[k].value = v;
    $('tone-friendly').checked = true;
    $('more').open = true;
    showProblems('', '');
    preview();
    $('go').focus();
    $('status').textContent = 'Sample shop filled in. Press Write my ad.';
  });
  $('clear').addEventListener('click', () => {
    form.reset();
    for (const [id] of REQUIRED) $(id).removeAttribute('aria-invalid');
    showProblems('', '');
    $('status').textContent = '';
    preview();
    $('business_name').focus();
  });

  // ---------- start ----------
  paintBoard(boardFromForm(), { fresh: true });
  paintEngine();
  health = fetch(apiUrl(apiBase, 'api/health'), { referrerPolicy: 'no-referrer' })
    .then((r) => (r.ok ? r.json() : null))
    .then((h) => {
      if (h?.byok) { backend = 'api'; serverMode = h.mode; } else backend = 'browser';
    }, () => { backend = 'browser'; })
    .finally(paintEngine);
}

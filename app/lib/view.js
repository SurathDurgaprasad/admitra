// Pure helpers for the studio page (tested in test/app.test.js).

/** /api/generate may stream leading spaces before its JSON, and may report an error with status 200. */
export function readAdResponse(status, text) {
  let body;
  try { body = JSON.parse(String(text).trim()); } catch { return { ok: false, message: 'The studio sent an answer that could not be read. Try again.' }; }
  if (status >= 200 && status < 300 && body && body.ad) return { ok: true, result: body };
  const problems = Array.isArray(body?.problems) && body.problems.length ? ` ${body.problems.join('; ')}.` : '';
  return { ok: false, message: `${body?.error || 'Something went wrong. Try again.'}${problems}` };
}

const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

export function scriptRows(ad) {
  let t = 0;
  return ad.script.scenes.map((s) => {
    const row = { time: `${clock(t)} to ${clock(t + s.durationSec)}`, visual: s.visual, voiceover: s.voiceover, onscreen: s.onscreen };
    t += s.durationSec;
    return row;
  });
}

export function adLines(ad) {
  const p = ad.poster;
  return {
    poster: [p.name, p.headline, ...p.facts, p.cta, { te: `${p.callLabel.te} ${p.phone}`, en: `${p.callLabel.en} ${p.phone}` }],
    captions: [ad.captions.instagram, ad.captions.facebook],
    whatsapp: ad.whatsapp,
  };
}

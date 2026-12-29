// The visitor's own Claude API key, kept only in this browser.
// Not remembered: sessionStorage (gone when the tab closes). Remembered: localStorage.
// The key is read only to send it with the visitor's own AI request (header X-Anthropic-Key).
export const KEY_NAME = 'admitra.claudeKey';
export const KEY_HEADER = 'x-anthropic-key';

/** Same check as the API: printable ASCII with no spaces, 20 to 400 characters. */
export const looksLikeKey = (k) => /^[\x21-\x7e]{20,400}$/.test(String(k ?? '').trim());

const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };

export function createKeyStore({ session, local } = {}) {
  const clear = () => {
    safe(() => session?.removeItem(KEY_NAME));
    safe(() => local?.removeItem(KEY_NAME));
  };
  return {
    get: () => safe(() => session?.getItem(KEY_NAME), null) || safe(() => local?.getItem(KEY_NAME), null) || '',
    remembered: () => Boolean(safe(() => local?.getItem(KEY_NAME), null)),
    /** Returns false when the browser refuses to store it (private mode, storage off). */
    save(key, remember) {
      clear();
      const store = remember ? local : session;
      return safe(() => { store.setItem(KEY_NAME, String(key).trim()); return true; }, false);
    },
    clear,
  };
}

/** Headers for an AI request: the key goes only here, never in a URL or a log. */
export function aiHeaders(key) {
  const h = { 'content-type': 'application/json' };
  if (key) h[KEY_HEADER] = key;
  return h;
}

/** apiBase from config.js; empty means the same site, with a path relative to the page. */
export function apiUrl(apiBase, route) {
  const base = String(apiBase ?? '').trim().replace(/\/+$/, '');
  return base ? `${base}/${route}` : route;
}

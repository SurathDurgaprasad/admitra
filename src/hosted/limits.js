// A small in-memory rate limiter for the hosted studio: a sliding window per client address.
// The studio is free and needs no account, so this is the guard against one client flooding it.
// In memory only: each Node process (or each Cloudflare isolate) counts on its own, which is enough
// to stop a runaway script; it is not a quota. Addresses are kept only for the length of the window.

export const DEFAULT_LIMIT = 30; // ad packs per client per window
export const DEFAULT_WINDOW_MS = 60 * 60_000; // one hour
const MAX_CLIENTS = 10_000;

export function createRateLimiter({ limit = DEFAULT_LIMIT, windowMs = DEFAULT_WINDOW_MS, now = () => Date.now() } = {}) {
  const hits = new Map(); // client -> timestamps (ms), oldest first

  function prune(t) {
    for (const [client, times] of hits) {
      while (times.length && times[0] <= t - windowMs) times.shift();
      if (!times.length) hits.delete(client);
    }
  }

  return {
    /** Records one request; returns { ok, retryAfterSec }. */
    take(client) {
      const t = now();
      if (hits.size > MAX_CLIENTS) prune(t);
      const times = hits.get(client) ?? [];
      while (times.length && times[0] <= t - windowMs) times.shift();
      if (times.length >= limit) {
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((times[0] + windowMs - t) / 1000)) };
      }
      times.push(t);
      hits.set(client, times);
      return { ok: true, retryAfterSec: 0 };
    },
    /** Undoes the last take (a pack that failed on our side should not count). */
    giveBack(client) {
      const times = hits.get(client);
      if (times?.length) times.pop();
    },
    size: () => hits.size,
  };
}

/** The client address as the platform reports it (Cloudflare, Hugging Face / proxies), else "local". */
export function clientId(request) {
  const h = request.headers;
  const cf = h.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return h.get('x-real-ip')?.trim() || 'local';
}

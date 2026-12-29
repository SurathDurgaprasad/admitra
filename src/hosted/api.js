// Hosted studio API: free for everyone, no accounts. Runs on Node (src/hosted/node-server.js, used by
// the Docker image and the Render web service) and on Cloudflare Workers (worker/index.js).
//   GET  /api/health    -> { ok, byok, mode, model }   what runs when no key is sent; no secrets
//   POST /api/generate  -> { ad, usedKey }   one ad (same ad.json shape as the CLI)
//
// Bring your own key: when the request carries the header X-Anthropic-Key, Claude writes the copy with
// THAT key, for that request only. The key is never stored, logged or sent back. Without the header the
// template engine writes the copy. A server-wide ANTHROPIC_API_KEY is ignored here unless the host opts
// in with USE_SERVER_KEY=1, so a public demo never spends its owner's money.
// Copy always passes the fact guard. Rendering (PNG) is not done here: the hosted studio has no Chromium.
import { normalizeBrief, BriefError } from '../brief-core.js';
import { generateAd } from '../generate.js';
import { FactGuardError } from '../factGuard.js';
import { TemplateProvider } from '../providers/template.js';
import { AnthropicProvider, DEFAULT_MODEL } from '../providers/anthropic.js';
import { createRateLimiter, clientId, DEFAULT_LIMIT } from './limits.js';

export const BRIEF_BODY_MAX = 8192;
export const KEY_HEADER = 'x-anthropic-key';
const KEY_RE = /^[\x21-\x7e]{20,400}$/; // printable ASCII, no spaces; Anthropic keys start with sk-ant-
export const PAGES_ORIGIN = 'https://surathdurgaprasad.github.io';
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
  });

// Writing with Claude can take a minute. The response starts at once and sends a space every
// 15 seconds so phones and proxies keep the connection open; JSON allows leading whitespace.
// `redact` is applied to the final text as a last guard so a key can never travel back.
function slowJson(work, { intervalMs = 15_000, redact = (t) => t } = {}) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const tick = setInterval(() => writer.write(enc.encode(' ')).catch(() => {}), intervalMs);
  work()
    .then((body) => JSON.stringify(body), (err) => JSON.stringify({ error: publicMessage(err) }))
    // Stop the keep-alive as soon as the work is done, even if nobody reads the body any more.
    .finally(() => clearInterval(tick))
    .then((text) => writer.write(enc.encode(redact(text))))
    .then(() => writer.close())
    .catch(() => {});
  return new Response(readable, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

function publicMessage(err) {
  if (err instanceof FactGuardError) return 'The ad mentioned something that is not in your brief, so it was not used. Add the fact to the brief or change the wording.';
  return 'Something went wrong while writing the ad. Try again.';
}

/** Turns an SDK error into a short reason that never contains the key or the request. */
export function describeClaudeError(err) {
  const s = err?.status;
  if (s === 401) return 'Claude did not accept the API key';
  if (s === 403) return 'this API key is not allowed to use the model';
  if (s === 429) return 'this API key has reached its rate or spending limit';
  if (s === 529 || s === 503) return 'Claude is busy right now';
  if (typeof s === 'number') return `Claude answered with an error (HTTP ${s})`;
  const own = String(err?.message ?? '');
  if (own.startsWith('Anthropic provider:')) return own.slice('Anthropic provider:'.length).trim();
  return 'Claude could not be reached';
}

/** Wraps a Claude provider so any error it throws carries only a safe, short reason. */
function withSafeErrors(provider) {
  return {
    name: provider.name,
    model: provider.model,
    async generateCopy(brief, plan) {
      try {
        return await provider.generateCopy(brief, plan);
      } catch (err) {
        throw new Error(describeClaudeError(err));
      }
    },
  };
}

/** The origins allowed to call the API from a browser: the GitHub Pages site, localhost, and ALLOWED_ORIGINS. */
export function corsHeaders(request, env = {}) {
  const origin = request.headers.get('origin');
  if (!origin) return {};
  const extra = String(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
  const allowed = origin === PAGES_ORIGIN || LOCAL_ORIGIN.test(origin) || extra.includes(origin);
  if (!allowed) return { vary: 'Origin' };
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': `content-type, ${KEY_HEADER}`,
    'access-control-max-age': '600',
    vary: 'Origin',
  };
}

/**
 * env           ADMITRA_MODEL, RATE_LIMIT_PER_HOUR, ALLOWED_ORIGINS; ANTHROPIC_API_KEY only with USE_SERVER_KEY=1
 * providerFor   ({ apiKey, model }) -> provider; tests inject a fake Claude client here
 * limiter       createRateLimiter() result; one per API instance by default
 */
export function createHostedApi({ env = {}, providerFor, limiter, keepAliveMs } = {}) {
  const model = env.ADMITRA_MODEL || DEFAULT_MODEL;
  const serverKey = env.USE_SERVER_KEY === '1' && env.ANTHROPIC_API_KEY ? env.ANTHROPIC_API_KEY : null;
  const limits = limiter ?? createRateLimiter({ limit: Number(env.RATE_LIMIT_PER_HOUR) || DEFAULT_LIMIT });
  const makeProvider = providerFor ?? (({ apiKey, model: m }) => (apiKey ? new AnthropicProvider({ apiKey, model: m }) : new TemplateProvider()));

  async function generate(request) {
    const rawKey = request.headers.get(KEY_HEADER)?.trim() || '';
    if (rawKey && !KEY_RE.test(rawKey)) return json({ error: "That doesn't look like a Claude API key. Check it in the key settings, or remove it to use the templates." }, 400);

    const text = await request.text();
    if (new TextEncoder().encode(text).length > BRIEF_BODY_MAX) return json({ error: 'The brief is too long.' }, 413);
    let brief;
    try {
      brief = normalizeBrief(JSON.parse(text));
    } catch (err) {
      if (err instanceof BriefError) return json({ error: 'Fix the brief and try again.', problems: err.problems }, 400);
      return json({ error: 'The brief could not be read.' }, 400);
    }

    const who = clientId(request);
    const turn = limits.take(who);
    if (!turn.ok) {
      const minutes = Math.ceil(turn.retryAfterSec / 60);
      return json({ error: `That is a lot of ads in a short time. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` }, 429, { 'retry-after': String(turn.retryAfterSec) });
    }

    const apiKey = rawKey || serverKey;
    const base = makeProvider({ apiKey, model });
    const provider = apiKey ? withSafeErrors(base) : base;
    return slowJson(async () => {
      try {
        const ad = await generateAd(brief, { provider, strict: false });
        return { ad, usedKey: rawKey ? 'yours' : serverKey ? 'server' : 'none' };
      } catch (err) {
        limits.giveBack(who); // a pack that fails on our side does not count
        console.error('generate failed:', err?.name ?? 'Error');
        throw err;
      }
    }, { intervalMs: keepAliveMs, redact: (t) => (apiKey ? t.split(apiKey).join('[redacted]') : t) });
  }

  async function route(request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) return new Response(null, { status: 204 });
    if (url.pathname === '/api/health') {
      return json({ ok: true, byok: true, mode: serverKey ? 'claude' : 'template', model });
    }
    if (url.pathname === '/api/generate') {
      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      return generate(request);
    }
    return json({ error: 'Not found' }, 404);
  }

  return async function handle(request) {
    let res;
    try {
      res = await route(request);
    } catch (err) {
      console.error('hosted api error:', err?.name ?? 'Error');
      res = json({ error: 'Something went wrong. Try again.' }, 500);
    }
    for (const [k, v] of Object.entries(corsHeaders(request, env))) res.headers.set(k, v);
    return res;
  };
}

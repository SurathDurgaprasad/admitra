// Hosted studio API (ported from the cloud build's Worker onto this codebase's engine).
//   GET  /api/health    -> { mode, access }   which copy engine runs; no secrets
//   GET  /api/usage     -> this month's use for the access code in X-Access-Code
//   POST /api/generate  -> one ad (same ad.json shape as the CLI), counted against the plan
// The brief is the same JSON the CLI reads (business_name, offer, ..., *_te fields), validated by
// normalizeBrief; copy comes from the template engine, or from Claude when ANTHROPIC_API_KEY is set,
// and always passes the fact guard. Rendering (PNG) is not done here: Workers have no Chromium.
import { normalizeBrief, BriefError } from '../brief.js';
import { generateAd } from '../generate.js';
import { FactGuardError } from '../factGuard.js';
import { getProvider } from '../providers/index.js';
import { planById, PLANS } from '../../app/lib/plans.js';
import { ALL, CODE_LENGTH, normalizeCode, periods, sha256Hex } from './access.js';

export const BRIEF_BODY_MAX = 8192;
export const DEFAULT_DAILY_CAP = 200;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });

// Writing with Claude can take a minute. The response starts at once and sends a space every
// 15 seconds so phones and proxies keep the connection open; JSON allows leading whitespace.
function slowJson(work, { intervalMs = 15_000 } = {}) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const tick = setInterval(() => writer.write(enc.encode(' ')).catch(() => {}), intervalMs);
  work()
    .then((body) => JSON.stringify(body), (err) => JSON.stringify({ error: publicMessage(err) }))
    // Stop the keep-alive as soon as the work is done, even if nobody reads the body any more.
    .finally(() => clearInterval(tick))
    .then((text) => writer.write(enc.encode(text)))
    .then(() => writer.close())
    .catch(() => {});
  return new Response(readable, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}

function publicMessage(err) {
  if (err instanceof FactGuardError) return 'The ad mentioned something that is not in your brief, so it was not used. Add the fact to the brief or change the wording.';
  return 'Something went wrong while writing the ad. Try again.';
}

/**
 * deps.usage        usage store (d1Usage(env.DB) in the Worker), or null when the database is not set up
 * deps.env          ANTHROPIC_API_KEY, ADMITRA_MODEL, DAILY_GENERATION_CAP
 * deps.providerFor  (env) -> provider; defaults to Claude when a key is set, else the template engine
 * deps.now          () -> Date (tests)
 */
export function createHostedApi({ usage, env = {}, providerFor, now = () => new Date(), keepAliveMs } = {}) {
  const pickProvider = providerFor ?? ((e) => getProvider({ name: e.ANTHROPIC_API_KEY ? 'anthropic' : 'template', env: e }));

  async function customerFor(request) {
    const code = normalizeCode(request.headers.get('x-access-code'));
    if (code.length !== CODE_LENGTH) return null;
    const row = await usage.findCustomer(await sha256Hex(code));
    if (!row) return null;
    return { ...row, plan: planById(row.plan) ?? PLANS[0] };
  }

  async function generate(request) {
    if (!usage) return json({ error: 'The studio is not set up yet.' }, 503);
    const customer = await customerFor(request);
    if (!customer) return json({ error: "That access code isn't valid. Check it, or ask AdMitra for a new one." }, 401);

    const text = await request.text();
    if (new TextEncoder().encode(text).length > BRIEF_BODY_MAX) return json({ error: 'The brief is too long.' }, 413);
    let brief;
    try {
      brief = normalizeBrief(JSON.parse(text));
    } catch (err) {
      if (err instanceof BriefError) return json({ error: 'Fix the brief and try again.', problems: err.problems }, 400);
      return json({ error: 'The brief could not be read.' }, 400);
    }

    const { month, day } = periods(now());
    const cap = Number(env.DAILY_GENERATION_CAP) || DEFAULT_DAILY_CAP;
    if (!(await usage.take(ALL, day, cap))) return json({ error: "The studio has reached today's limit. Try again tomorrow." }, 429);
    if (!(await usage.take(customer.id, month, customer.plan.generations))) {
      await usage.giveBack(ALL, day);
      return json({ error: `You've used all ${customer.plan.generations} ad packs in your ${customer.plan.name} plan this month.` }, 429);
    }

    const provider = pickProvider(env);
    return slowJson(async () => {
      try {
        const ad = await generateAd(brief, { provider, strict: false });
        await usage.logGeneration({
          customerId: customer.id,
          provider: ad.meta.provider,
          model: ad.meta.model,
          inputTokens: provider.lastUsage?.input_tokens,
          outputTokens: provider.lastUsage?.output_tokens,
        });
        return { ad, used: await usage.used(customer.id, month), limit: customer.plan.generations, plan: customer.plan.name };
      } catch (err) {
        // A pack that fails does not count against the plan or the daily cap.
        await usage.giveBack(customer.id, month);
        await usage.giveBack(ALL, day);
        console.error('generate failed:', err?.name ?? 'Error');
        throw err;
      }
    }, keepAliveMs ? { intervalMs: keepAliveMs } : undefined);
  }

  return async function handle(request) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/api/health') {
        return json({ mode: env.ANTHROPIC_API_KEY ? 'claude' : 'template', access: 'code', database: Boolean(usage) });
      }
      if (url.pathname === '/api/usage') {
        if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
        if (!usage) return json({ error: 'The studio is not set up yet.' }, 503);
        const customer = await customerFor(request);
        if (!customer) return json({ error: "That access code isn't valid." }, 401);
        const { month } = periods(now());
        return json({ name: customer.name, plan: customer.plan.name, month, used: await usage.used(customer.id, month), limit: customer.plan.generations });
      }
      if (url.pathname === '/api/generate') {
        if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
        return await generate(request);
      }
      return json({ error: 'Not found' }, 404);
    } catch (err) {
      console.error('hosted api error:', err?.name ?? 'Error');
      return json({ error: 'Something went wrong. Try again.' }, 500);
    }
  };
}

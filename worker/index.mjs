// AdMitra on Cloudflare Workers.
//   Static studio: app/ (served by the assets binding)
//   GET  /api/health    -> mode and whether an access code is needed
//   GET  /api/usage     -> this month's use for the access code sent
//   POST /api/generate  -> one ad pack, counted against the customer's plan
//
// Secrets (set in the Cloudflare dashboard, never in wrangler.toml):
//   ANTHROPIC_API_KEY
import Anthropic from "@anthropic-ai/sdk";
import { cleanBrief, briefProblems, PLANS } from "../app/lib/prompts.js";
import { generatePack, GenerateError } from "../server/generate.mjs";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// Months and days follow India time, so a plan resets at midnight IST on the 1st.
function periods(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600_000).toISOString();
  return { month: ist.slice(0, 7), day: ist.slice(0, 10) };
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function customerFor(request, env) {
  const code = (request.headers.get("x-access-code") || "").replace(/[\s-]/g, "").toUpperCase();
  if (code.length < 12) return null;
  return env.DB.prepare("SELECT id, name, plan FROM customers WHERE code_hash = ? AND active = 1")
    .bind(await sha256(code)).first();
}

// Adds one to a counter only while it is under the limit. Returns false at the limit.
async function take(env, customerId, period, limit) {
  const row = await env.DB.prepare(
    `INSERT INTO usage (customer_id, period, generations) VALUES (?1, ?2, 1)
     ON CONFLICT (customer_id, period) DO UPDATE SET generations = generations + 1 WHERE generations < ?3
     RETURNING generations`,
  ).bind(customerId, period, limit).first();
  return Boolean(row);
}

async function giveBack(env, customerId, period) {
  await env.DB.prepare("UPDATE usage SET generations = generations - 1 WHERE customer_id = ? AND period = ? AND generations > 0")
    .bind(customerId, period).run();
}

async function used(env, customerId, month) {
  const row = await env.DB.prepare("SELECT generations FROM usage WHERE customer_id = ? AND period = ?").bind(customerId, month).first();
  return row?.generations ?? 0;
}

// Writing a pack can take a minute. The response starts at once and sends a space every
// 15 seconds, so phones and proxies keep the connection open; JSON allows leading spaces.
function slowJson(work) {
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const tick = setInterval(() => writer.write(enc.encode(" ")).catch(() => {}), 15_000);
  work()
    .then((body) => writer.write(enc.encode(JSON.stringify(body))))
    .catch((err) => {
      console.error(err);
      const message = err instanceof GenerateError ? err.message : "Something went wrong while writing the ad. Try again.";
      return writer.write(enc.encode(JSON.stringify({ error: message })));
    })
    .finally(() => { clearInterval(tick); writer.close().catch(() => {}); });
  return new Response(readable, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

async function generate(request, env) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: "The studio is not connected to Claude yet." }, 503);
  const customer = await customerFor(request, env);
  if (!customer) return json({ error: "That access code isn't valid. Check it, or ask AdMitra for a new one." }, 401);
  let raw;
  try { raw = JSON.parse((await request.text()).slice(0, 8192)); } catch { return json({ error: "The brief could not be read." }, 400); }
  const brief = cleanBrief(raw);
  const problems = briefProblems(brief);
  if (problems.length) return json({ error: problems.join(" ") }, 400);

  const plan = PLANS.find((p) => p.id === customer.plan) || PLANS[0];
  const { month, day } = periods();
  if (!(await take(env, "_all", day, Number(env.DAILY_GENERATION_CAP || 200)))) {
    return json({ error: "The studio has reached today's limit. Try again tomorrow." }, 429);
  }
  if (!(await take(env, customer.id, month, plan.generations))) {
    await giveBack(env, "_all", day);
    return json({ error: `You've used all ${plan.generations} ad packs in your ${plan.name} plan this month.` }, 429);
  }

  // ANTHROPIC_BASE_URL is only for local tests against a mock; leave it unset in production.
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined });
  const model = env.ADMITRA_MODEL || "claude-opus-5-6";
  return slowJson(async () => {
    try {
      const pack = await generatePack(client, brief, model);
      await env.DB.prepare("INSERT INTO generations (customer_id, model, input_tokens, output_tokens) VALUES (?, ?, ?, ?)")
        .bind(customer.id, pack.model, pack.usage?.input_tokens ?? null, pack.usage?.output_tokens ?? null).run();
      delete pack.usage;
      return { pack, used: await used(env, customer.id, month), limit: plan.generations };
    } catch (err) {
      // A failed pack does not count against the plan or the daily cap.
      await giveBack(env, customer.id, month);
      await giveBack(env, "_all", day);
      throw err;
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return json({ mode: env.ANTHROPIC_API_KEY ? "claude" : "demo", model: env.ADMITRA_MODEL || "claude-opus-5-6", access: "code" });
    }
    if (url.pathname === "/api/usage" && request.method === "GET") {
      const customer = await customerFor(request, env);
      if (!customer) return json({ error: "That access code isn't valid." }, 401);
      const plan = PLANS.find((p) => p.id === customer.plan) || PLANS[0];
      const { month } = periods();
      return json({ name: customer.name, plan: plan.name, month, used: await used(env, customer.id, month), limit: plan.generations });
    }
    if (url.pathname === "/api/generate") {
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      return generate(request, env);
    }
    if (url.pathname.startsWith("/api/")) return json({ error: "Not found" }, 404);
    return env.ASSETS.fetch(request);
  },
};

// AdMitra local and Docker server: serves the studio (app/) and turns a brief into an ad pack.
// Production on Cloudflare uses worker/index.mjs instead, which adds access codes and plan limits.
// This server has no customer accounts: keep it on localhost or behind your own login.
//
//   npm install && npm start            -> http://localhost:8787
//
// Credentials: `ant auth login` or ANTHROPIC_API_KEY. Without credentials the
// server runs in demo mode and the browser uses the built-in template drafts.

import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cleanBrief, briefProblems } from "../app/lib/prompts.js";
import { generatePack } from "./generate.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(here, "../app");
const PORT = Number(process.env.PORT || 8787);
const MODEL = process.env.ADMITRA_MODEL || "claude-opus-5-6";
const DEMO = process.env.ADMITRA_DEMO === "1";

let client = null;
if (!DEMO) {
  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    client = new Anthropic(); // resolves ANTHROPIC_API_KEY or an `ant auth login` profile
  } catch (err) {
    console.warn("Anthropic SDK not available, running in demo mode:", err.message);
  }
}

// A small per-IP limiter so one visitor cannot run up the API bill.
const hits = new Map();
function allowed(ip, perHour = 20) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  if (list.length >= perHour) return false;
  list.push(now);
  hits.set(ip, list);
  return true;
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".mp4": "video/mp4", ".json": "application/json", ".svg": "image/svg+xml" };

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readJson(req, limit = 8192) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error("Brief is too large."), { status: 413 });
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/api/health") return send(res, 200, { mode: client ? "claude" : "demo", model: client ? MODEL : null });

    if (url.pathname === "/api/generate" && req.method === "POST") {
      if (!client) return send(res, 503, { error: "Demo mode: no Claude credentials on the server." });
      const ip = req.socket.remoteAddress || "?";
      if (!allowed(ip)) return send(res, 429, { error: "Too many ad packs this hour. Try again later." });
      const brief = cleanBrief(await readJson(req));
      const problems = briefProblems(brief);
      if (problems.length) return send(res, 400, { error: problems.join(" ") });
      return send(res, 200, { pack: await generatePack(client, brief, MODEL) });
    }

    if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = path.resolve(APP_DIR, "." + rel);
    if (!file.startsWith(APP_DIR + path.sep)) return send(res, 403, { error: "Forbidden" });
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return send(res, 404, { error: "Not found" });
    return send(res, 200, await readFile(file), TYPES[path.extname(file)] || "application/octet-stream");
  } catch (err) {
    console.error(err);
    return send(res, err.status || 500, { error: err.status ? err.message : "Something went wrong while writing the ad. Try again." });
  }
});

server.listen(PORT, () => console.log(`AdMitra on http://localhost:${PORT} (${client ? "Claude: " + MODEL : "demo mode"})`));

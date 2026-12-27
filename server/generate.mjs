// One place that turns a cleaned brief into an ad pack with the Claude API.
// Used by server/server.mjs (Node, Docker) and worker/index.mjs (Cloudflare Workers).
import { buildRequest } from "../app/lib/prompts.js";

export class GenerateError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function generatePack(client, brief, model) {
  const req = buildRequest(brief, model);
  const response = await client.beta.messages.create({
    ...req,
    // If a safety classifier declines, the API reruns the request on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  if (response.stop_reason === "refusal") throw new GenerateError("The model declined this brief. Change the wording and try again.", 422);
  if (response.stop_reason === "schema_enforcement_failed") throw new GenerateError("The reply did not match the ad pack format. Try again.", 502);
  if (response.stop_reason !== "end_turn") throw new GenerateError(`Generation stopped early (${response.stop_reason}). Try again.`, 502);
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  let pack;
  try { pack = JSON.parse(text); } catch { throw new GenerateError("The reply could not be read. Try again.", 502); }
  return { ...pack, source: "claude", model: response.model, usage: response.usage };
}

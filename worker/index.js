// Optional: AdMitra on Cloudflare Workers (free plan, no database): the static studio in app/ plus the
// hosted API in src/hosted/api.js. Bindings (wrangler.toml): ASSETS (app/). Visitors bring their own
// Claude key; a server key is used only with USE_SERVER_KEY=1 (off by default).
// The studio page loads engine/*.js only when no API answers, which never happens here, so the Worker
// serves app/ as it is.
import { createHostedApi } from '../src/hosted/api.js';

let cached = null; // one API (and so one rate limiter) per isolate
const apiFor = (env) => {
  if (!cached || cached.env !== env) cached = { env, api: createHostedApi({ env }) };
  return cached.api;
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return apiFor(env)(request);
    return env.ASSETS.fetch(request);
  },
};

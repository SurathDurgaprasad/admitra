// AdMitra on Cloudflare Workers: the static studio in app/ plus the hosted API in src/hosted/api.js.
// Bindings (wrangler.toml): ASSETS (app/), DB (D1, migrations/). Secret: ANTHROPIC_API_KEY (optional;
// without it the template engine writes the copy).
import { createHostedApi } from '../src/hosted/api.js';
import { d1Usage } from '../src/hosted/access.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const api = createHostedApi({ usage: env.DB ? d1Usage(env.DB) : null, env });
      return api(request);
    }
    return env.ASSETS.fetch(request);
  },
};

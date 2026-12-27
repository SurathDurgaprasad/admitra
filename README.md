# AdMitra — AI ad studio for local businesses (MVP)

A shop owner types this week's offer and gets a Telugu ad pack:

- the idea and why it works
- a 30 second video script with a shot-by-shot storyboard (camera, line, sound)
- poster copy, rendered as a live HTML poster and as PNG files (1080×1350 post, 1080×1920 status)
- Instagram and Facebook captions with hashtags
- three WhatsApp status lines
- an English meaning beside every Telugu line, so the owner can check it

Plans shown on the landing page: Starter ₹1,499, Business ₹4,999, Premium ₹9,999 a month (proposed prices, quotas, no unlimited video).

The sample pack is for **Kesari Kunda Biryani, Ameerpet** — a fictional restaurant. `98XXX XXXXX` is a placeholder number. All artwork (the pot, the bag, the posters) is drawn in code and original.

## Layout

```
app/                    static studio + landing page (no build step)
  index.html styles.css app.js
  lib/prompts.js        brief cleaning, Claude system prompt, JSON schema, request builder
  lib/demo-generator.js template drafts for any brief when no API key is set
  lib/sample-pack.js    the hand-written Kesari Kunda pack and its English meanings
  assets/               rendered sample poster, status image and 15 s video
worker/index.mjs        Cloudflare Worker for production: access codes, monthly plan limits, Claude call
migrations/             D1 schema (customers, usage counters, token log)
wrangler.toml           Worker config (static assets from app/, D1 binding)
server/generate.mjs     the Claude call, shared by the Worker and the Node server
server/server.mjs       Node 22 server for local use or Docker (no customer accounts)
Dockerfile              container build of the Node server
scripts/new-customer.mjs  makes a customer access code and the SQL to add it
scripts/test-worker-local.sh  runs the Worker locally against a mock Claude API
scripts/render_assets.py  pack JSON -> poster PNG, status PNG, 15 s MP4 (Pillow + ffmpeg)
poster/fonts/           Baloo Tammudu 2 and Hind Guntur (SIL Open Font License)
sample-pack/            kesari-kunda-pack.json + the rendered files
tests/                  node --test checks: schema, templates, brief validation
```

## Run it

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm start        # http://localhost:8787
npm test
npm run test:worker   # Worker + local D1 + mock Claude API
```

Without credentials (or with `ADMITRA_DEMO=1`) the server runs in demo mode: the biryani sample is the fully written pack and any other brief gets a template draft built from hand-checked Telugu lines plus the owner's own words.

With credentials, `/api/generate` sends the brief to Claude (`claude-opus-5-6` by default, `ADMITRA_MODEL` to change) with:

- `output_config.format` set to the ad pack JSON schema, so the reply always renders;
- `effort: "medium"`;
- server-side refusal fallback (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`);
- the brief wrapped in `<brief>` tags and treated as data;
- a per-IP limit of 20 packs an hour.

Note: Claude Opus 5.6 needs the organization on 30-day data retention. Under zero data retention, set `ADMITRA_MODEL=claude-opus-5-5`.

Render a pack to images and video:

```bash
python3 scripts/render_assets.py sample-pack/kesari-kunda-pack.json sample-pack/
```

Pillow must be built with libraqm (Telugu shaping); the script stops with a message if it isn't.

## What it costs to run (estimates, December 2026)

| Item | Basis | Per unit |
|---|---|---|
| One ad pack (text) on Claude Opus 5.6 | ~2K input + ~8K output tokens (Telugu is token-heavy) at $4 / $20 per million | about $0.17 (~₹15) |
| Same on Claude Sonnet 5.6 | $2 / $10 per million | about $0.09 |
| Poster PNG + 15 s template video | Pillow + ffmpeg on your own server | CPU only |
| Telugu voice-over | Google Cloud TTS, $4–$30 per 1M characters, a 30 s script is ~400 characters | under $0.02 |
| AI-generated footage (real scenes with actors) | Veo 3.1 Fast 1080p at $0.12/s, assume 2 takes per finished second | about $7 per 30 s video |

At those rates a Business plan customer (10 packs with a few retries, 4 AI videos) costs roughly $35 a month (~₹3,000), and a Premium customer (20 packs, 8 videos) roughly $65 (~₹5,600). Starter with no AI video costs a few dollars. Video is the cost that matters: keep quotas fixed, or offer the template video by default and AI footage as an add-on.

Token counts are estimates; measure `response.usage` on real briefs before fixing prices. Video and TTS prices are vendor list prices as published in 2026 and can change.

## Going live

See [HOSTING-PLAN.md](HOSTING-PLAN.md): Cloudflare Workers + D1 (same stack as PelliVerse), the accounts to open, monthly costs and the deploy steps. Nothing is deployed yet.

## Known limits of the MVP

- Template drafts slot the owner's English words into Telugu lines; only Claude mode writes the whole ad in Telugu.
- The sample video is silent and built from text cards; it is not filmed footage.
- No accounts, payments or saved history; the last brief is kept in the browser only.

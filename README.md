# AdMitra

**A free, open-source studio that turns a shop's weekly offer into a Telugu ad pack: video script, storyboard, posters, captions and WhatsApp lines, each with its English meaning.**

<!-- add a screenshot here: docs/screenshot.png (the studio page with a written ad) -->

Live demo: coming soon (link placeholder)

AdMitra is for small local businesses in Andhra Pradesh and Telangana (tiffin centres, sweet shops,
salons, kirana stores) and for anyone who helps them advertise. You type a short brief in English, with
Telugu where you have it, and AdMitra writes:

1. **Ad script** in Telugu with an English meaning for every line: scene, visual, voiceover, on-screen text and duration. Durations always add up exactly to the requested length.
2. **Storyboard**: one 9:16 frame per scene as SVG and PNG, plus an HTML storyboard page with a timeline.
3. **Posters** as PNG at 1080x1080, 1080x1920 and 1200x628, rendered from HTML by headless Chromium so Telugu conjuncts are shaped correctly.
4. **Social captions** for Instagram and Facebook in Telugu and English, with hashtags.
5. **WhatsApp broadcast lines**: 3 to 5 short variants, each with an English meaning.
6. **Native-review checklist** (`review/review.html` with approve checkboxes and notes, plus `review/review.csv`). Every Telugu line is flagged "needs native-speaker review".

A **fact guard** rejects any number or claim (price, %, discount, "free", "best", guarantee and so on) that is not in the brief, whoever wrote the copy.

> **Telugu needs native review.** All Telugu in this repository (template phrases, sample briefs, test inputs and the generated examples) was machine-written and has not been checked by a native speaker. Every string is listed in [NATIVE_REVIEW.md](NATIVE_REVIEW.md) with its file, key, text, intended English meaning and the status "needs native-speaker review". Do not publish an ad until a native Telugu speaker has approved its lines in the review checklist.

All businesses and phone numbers in this repo are invented (`+91 90000 000XX`).

## Features

- **Free for everyone, no account.** The studio page writes an ad as soon as you press Write my ad.
- **Template mode with no key at all.** A deterministic Telugu phrase engine writes the copy, using only what is in your brief. It also runs right in the browser, so the GitHub Pages site works with no server.
- **Bring your own Claude key** for Claude-written copy, still fact-checked.
- **A live poster preview** that fills in as you type and switches to the Telugu poster lines once the ad is written.
- **Full kit on your computer**: the command line writes PNG posters, storyboard frames and the review checklist.
- **English meaning under every Telugu line**, so a shop owner can check what an ad says.

## Bring your own Claude key (BYOK) and privacy

Without a key, the studio is in **template mode**: AdMitra's templates write the copy and the page says
"Template mode: add your Claude key for AI-written results".

To have Claude write the copy, press **Claude key** at the top of the studio page and paste your own
Anthropic API key (get one at <https://platform.claude.com/settings/keys>).

- The key stays in your browser: in `sessionStorage` (forgotten when you close the tab) or, if you tick
  **Remember on this device**, in `localStorage`. **Remove key** deletes it from both.
- It is sent only with your own AI requests, in the `X-Anthropic-Key` header of `POST /api/generate`, and
  never in a URL. The server builds a Claude client from it for that one request and never stores, logs or
  returns it (tests check responses and logs for it).
- **Usage is billed to your own Anthropic account.** AdMitra itself costs nothing.
- The model is `claude-opus-5-5` (set `ADMITRA_MODEL` on the server to change it).
- The hosted studio ignores a server-wide `ANTHROPIC_API_KEY` unless its host sets `USE_SERVER_KEY=1`
  (off by default), so a public demo never spends its owner's money.
- On GitHub Pages with no API connected (see `app/config.js`), the template engine runs in the browser and
  a saved key is not used; the page says so.

## Run locally

Requirements: Node 22 or newer. Everything installs locally into `node_modules/`; nothing global.

```bash
git clone https://github.com/SurathDurgaprasad/admitra
cd admitra
npm install
```

### The studio page (same as the hosted demo)

```bash
node src/cli.js studio            # http://127.0.0.1:7860, Ctrl+C to stop  (or: npm run studio)
```

This serves `app/` and the API on one port. Nothing is written to disk. `--port` and `--host` change the
address (or set `PORT`).

### Command line: the full kit with PNGs

Rendering uses Playwright's Chromium. `playwright` is pinned to `1.62.1`; if no matching browser is
installed, run `npx playwright install chromium` once, or point `ADMITRA_CHROMIUM_PATH` at any
Chrome/Chromium executable. Admitra also falls back to the newest Chromium it finds in the Playwright cache.

```bash
# full kit with PNGs (about 5 seconds)
node src/cli.js generate --brief examples/vennela-tiffins.yaml --out outputs/vennela

# HTML/SVG only, no browser
node src/cli.js generate --brief test/fixtures/chinni-mobile.json --out outputs/chinni --no-render

# check a brief without generating
node src/cli.js validate --brief my-brief.yaml

# optional: let Claude draft the copy (needs ANTHROPIC_API_KEY in your shell; still fact-guarded)
node src/cli.js generate --brief my-brief.yaml --provider anthropic [--strict]
```

`npm run example` regenerates the committed sample in `examples/vennela-tiffins/`. Open its `index.html` to see everything.

Flags: `--no-render` skips Chromium; `--strict` makes the run fail when LLM copy breaks the fact guard (otherwise Admitra falls back to the template engine and records a warning); `--no-draft-tag` removes the small "needs native review" tag from posters (use only after review).

### Local web form that writes the full kit

```bash
node src/cli.js serve --port 3000     # http://127.0.0.1:3000, Ctrl+C to stop
```

The form binds to 127.0.0.1 only and writes results to `outputs/<business>-<timestamp>/`. It has no login,
so keep it on your own computer. `Dockerfile.kit` runs it in a container with Chromium inside.

### Brief format

YAML or JSON. Fields ending in `_te` and `facts[].te` are optional Telugu versions; when missing, the Telugu lines carry the English text and the ad gets a warning.

```yaml
business_name: Vennela Tiffins
business_name_te: వెన్నెల టిఫిన్స్
offer: Free filter coffee with every breakfast plate this Sankranti week
offer_te: ఈ సంక్రాంతి వారం ప్రతి బ్రేక్‌ఫాస్ట్ ప్లేట్‌తో ఫిల్టర్ కాఫీ ఉచితం
audience: Office-goers and families in the neighbourhood
tone: friendly            # friendly | festive | premium | urgent
length_seconds: 30        # whole seconds, 10 to 90
call_to_action: Visit us or call to order ahead
phone: "+91 90000 00012"
facts:                    # up to 6; plain strings or {en, te}
  - en: Open from 6:30 AM
    te: ఉదయం 6:30 నుండి తెరిచి ఉంటాం
hashtags: [VennelaTiffins]
```

### Output folder

| Path | What it is |
|------|------------|
| `index.html` | Overview with links and poster thumbnails |
| `script.md` | Scene table: time, duration, visual, Telugu voiceover and on-screen text with English meanings, review status |
| `storyboard/storyboard.html`, `frame-NN.svg/.png` | Storyboard page and per-scene 360x640 frames |
| `posters/poster-WxH.html/.png` | Posters at the three sizes |
| `captions.md`, `whatsapp.md` | Social captions and WhatsApp lines |
| `review/review.html`, `review/review.csv` | Native-review checklist |
| `ad.json` | Everything as data (brief, script, captions, WhatsApp, poster copy, warnings) |
| `render-report.json` | Font check, shaping probe and headline-fit results from Chromium |
| `assets/fonts/` | The bundled OFL fonts the HTML uses |

## Run tests

```bash
npm test     # node --test --test-concurrency=1 "test/*.test.js"
```

No network calls: the Anthropic client is a fake object injected into the provider. See [TESTING.md](TESTING.md)
for coverage, the latest run and known gaps.

## Deploy for free

No paid plan and no card are needed. Details and checks are in [HOSTING.md](HOSTING.md).

- **Front end on GitHub Pages.** `.github/workflows/pages.yml` runs `node scripts/build-pages.js`, which copies
  `app/` and the browser engine (`engine/`) into `_site/`, and deploys it on every push to `main` (and by hand).
  It skips the deploy while the repository is private. Turn on Pages with "Source: GitHub Actions" in the
  repository settings. Asset paths are relative, so it works under `/admitra/`.
- **API on a free Render web service** (Docker). `render.yaml` builds the `Dockerfile`, which runs
  `node src/cli.js studio` on Render's `$PORT` as a non-root user, with no secrets. See
  [Deploy the backend free on Render](#deploy-the-backend-free-on-render). Render serves the studio page too.
- **Connect the two:** set the repository variable `ADMITRA_API_BASE` to the Render address
  (`https://admitra.onrender.com`) and re-run the Pages workflow; it writes `apiBase` into `config.js`.
  The API allows calls from `https://surathdurgaprasad.github.io` and localhost; add other origins with
  `ALLOWED_ORIGINS`.
- **Optional: Cloudflare Workers** (free plan, no database): `npx wrangler@4 deploy` serves `app/` and the
  API from `worker/index.js`.

## Deploy the backend free on Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/SurathDurgaprasad/admitra)

1. Sign up at render.com with your GitHub account. No card is needed.
2. Press the button above, or in the Render dashboard choose **New > Blueprint**.
3. Pick this repository (`SurathDurgaprasad/admitra`). Render reads `render.yaml`: one free Docker web
   service named `admitra`, health check `/api/health`, `USE_SERVER_KEY=0`, no secrets.
4. Press **Apply**. The first build takes a few minutes; then
   `https://admitra.onrender.com/api/health` (your address may differ; Render shows it) answers
   `{"ok":true,"byok":true,"mode":"template","model":"claude-opus-5-5"}`.
5. Point the GitHub Pages front end at it: in this repository, Settings > Secrets and variables > Actions >
   Variables, set `ADMITRA_API_BASE` to that address, then re-run "Deploy studio to GitHub Pages" from the
   Actions tab.

Every push to `main` redeploys the service. Do not add `ANTHROPIC_API_KEY` on Render unless you want to pay
for visitors without a key, and even then it is used only with `USE_SERVER_KEY=1`.

Render's free plan, in plain words:

- **No card needed**, 512 MB memory and 0.1 CPU.
- **750 free hours a month** per Render workspace, shared by all your free services. A sleeping
  service uses none, so one demo fits easily.
- **It sleeps after 15 minutes without visitors** and takes about a minute to wake up on the next visit.
- **No disk that lasts**: files are lost on every restart, redeploy or sleep. AdMitra's studio writes no
  files, and the rate-limit counter simply starts again.
- **If the free hours run out**, Render pauses (suspends) free services until next month instead of
  charging, as long as no payment method is on the account. **Don't add a payment method if you want it
  to stay free.**

## Environment variables

All optional; see [.env.example](.env.example). Secrets are read from the environment only and never written to outputs.

| Variable | Where | Purpose |
|----------|-------|---------|
| `ANTHROPIC_API_KEY` | CLI, local web form | Enables `--provider anthropic`. The hosted studio ignores it unless `USE_SERVER_KEY=1`. |
| `USE_SERVER_KEY` | Hosted studio | `1` lets visitors without a key use `ANTHROPIC_API_KEY` (billed to the host). Default off. |
| `ADMITRA_MODEL` | All | Claude model (default `claude-opus-5-5`). |
| `ADMITRA_PROVIDER` | CLI | Default provider when `--provider` is not given (`template` or `anthropic`). |
| `ADMITRA_CHROMIUM_PATH` | CLI | Chrome/Chromium executable to use if Playwright's own build is missing. |
| `RATE_LIMIT_PER_HOUR` | Hosted studio | Ad packs per visitor address per hour, in memory (default 30). |
| `ALLOWED_ORIGINS` | Hosted studio | Extra browser origins allowed to call the API, comma separated. |
| `PORT` | Hosted studio | Port for `node src/cli.js studio` (default 7860; Render sets it, usually 10000). |

## Hosted API

| Route | Purpose |
|---|---|
| `GET /api/health` | `{ ok, byok: true, mode: "template" \| "claude", model }`; `mode` is what runs without a visitor key. No secrets |
| `POST /api/generate` | Body: a brief as JSON (same fields as the YAML above). Optional header `X-Anthropic-Key`. Answers `{ ad, usedKey: "yours" \| "server" \| "none" }` |

The brief goes through `normalizeBrief`, copy through `generateAd` and the fact guard, exactly as in the CLI.
If Claude fails (for example the key is refused), the templates write the ad and a warning says why. The
response starts at once and sends a space every 15 seconds while Claude writes, so phones keep the connection.
No PNGs here: the hosted studio has no Chromium.

## Project structure

```
brief.yaml/json or the studio form
        |
  src/brief-core.js   validate + normalise into bilingual fields {en, te, teSource} (no Node imports)
  src/brief.js        YAML/JSON file loading for the CLI
        |
  src/timing.js       scene plan; half-second largest-remainder allocation (sums exactly to length)
        |
  provider            src/providers/template.js (default, deterministic, phrase catalog in src/templates/phrases.js)
                      src/providers/anthropic.js (optional, @anthropic-ai/sdk, injectable client)
        |
  src/generate.js     shape validation, review flags, hashtags, poster copy (always verbatim from brief)
        |
  src/factGuard.js    rejects numbers / claim words not present in the brief (English + Telugu, Telugu digits)
        |
  src/pipeline.js     writes markdown, JSON, SVG, HTML; src/render/browser.js screenshots through Chromium
  src/review.js       review CSV + HTML checklist
  src/server.js       local web form that writes the full kit (node:http)
  src/cli.js          generate | validate | serve | studio
  src/hosted/         hosted studio: api.js (BYOK, CORS), limits.js (rate limit), node-server.js
  src/engine-files.js the engine files that also run in the browser
  worker/index.js     optional Cloudflare Worker entry: app/ static assets + /api/*
  app/                studio page; config.js (apiBase); app/lib holds code shared with src/ and the key store
  scripts/build-pages.js     builds the GitHub Pages site (_site/)
  scripts/native-review.js   builds NATIVE_REVIEW.md by scanning the project for Telugu
  render.yaml                Render Blueprint: the free Docker web service for the hosted studio
```

Provider interface: `{ name, generateCopy(brief, plan) -> { scenes[{visual, voiceover{te,en}, onscreen{te,en}}], captions{instagram, facebook}, whatsapp[{te,en}] } }`. Timings, hashtags, poster copy and review flags are never taken from a provider.

### Fact guard

Allowed numbers are the numbers that appear anywhere in the brief text (the phone number is removed first, in any grouping). Claim concepts (free, guarantee, best, No.1, cheapest, discount/off/sale, percent, price/₹, certified/award, genuine/original, scarcity like "limited"/"today only", speed like "instant", health claims) are allowed only if the brief itself uses that concept, in either language. Telugu digits are converted before checking. Template output is checked too, so a bad phrase in the catalog fails the build.

The guard is a keyword and number check, not an understanding of meaning; see Known gaps in [TESTING.md](TESTING.md).

### Fonts and Telugu shaping

Pillow and other simple rasterisers often break Telugu conjuncts (for example క్ష or స్త్రీ). Admitra never draws text itself: every poster and frame is HTML/SVG rendered by Chromium, whose HarfBuzz shaper handles Telugu correctly.

- **Display: Anek Telugu** (SIL OFL, `@fontsource/anek-telugu`, weights 600 and 800). Heavy, slightly condensed letterforms that read like hand-painted shop signboards, and they hold up at poster sizes.
- **Body: Noto Sans Telugu** (SIL OFL, `@fontsource/noto-sans-telugu`, weights 400 and 700). Broad conjunct coverage and good readability at small sizes.
- **Fallbacks:** Nirmala UI, then Gautami (Windows system fonts), then sans-serif.

The woff2 files are copied into each output's `assets/fonts/` (with the OFL notice), so results do not depend on installed fonts. Each render checks that a Telugu face actually loaded and runs a shaping probe (క్ష as one cluster must be narrower than its three parts drawn separately); results go to `render-report.json`.

### Design

The visual language borrows from a hand-painted Telugu shop board hung with a mango-leaf and marigold toran: haldi (turmeric) yellow boards with soot-black lettering, a soot name band carrying the toran, the call to action on a kumkum red ribbon, and a peacock-teal phone plate. A muggu (kolam) lattice stays as a quiet texture on the landscape poster's side panel. Headlines auto-shrink to fit their box, and the fit result is recorded. The colours live in `COLORS` in `src/render/html.js`.

The hosted studio page (`app/`) uses the same identity: the toran over a haldi hero, a live poster preview that fills in as you type and switches to the Telugu poster lines once the ad is written, and the ad laid out as storyboard cards, captions shown as posts and WhatsApp lines shown as phone statuses, each with a Copy button. Its type is Baloo Tammudu 2 (headings) and Hind Guntur (text), loaded from Google Fonts; both carry Telugu and Latin. The kits keep the bundled Anek Telugu and Noto Sans Telugu so they render offline. The free and open source band and the Claude key dialog reuse the peacock band and the soot-shadowed white boards; the run-it-yourself card is painted as a slate board.

## Contributing

Contributions are welcome, and the most useful one is a **native Telugu speaker's review**:
[NATIVE_REVIEW.md](NATIVE_REVIEW.md) lists every Telugu string with its intended meaning. See
[CONTRIBUTING.md](CONTRIBUTING.md) for how to run the project, the tests and what a good pull request looks like.

## Licence

[MIT](LICENSE), Copyright (c) 2026 Surath Durgaprasad. The bundled fonts (Anek Telugu, Noto Sans Telugu) are
under the SIL Open Font License; see `examples/vennela-tiffins/assets/fonts/OFL-NOTICE.txt`.

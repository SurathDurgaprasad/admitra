# Admitra: Telugu ad studio for small local businesses

Admitra turns a short brief (business name, offer, audience, tone, length, call to action, phone, facts) into a ready-to-review Telugu ad kit:

1. **Ad script** in Telugu with an English meaning for every line: scene, visual, voiceover, on-screen text and duration. Durations always add up exactly to the requested length.
2. **Storyboard**: one 9:16 frame per scene as SVG and PNG, plus an HTML storyboard page with a timeline.
3. **Posters** as PNG at 1080x1080, 1080x1920 and 1200x628, rendered from HTML by headless Chromium so Telugu conjuncts are shaped correctly.
4. **Social captions** for Instagram and Facebook in Telugu and English, with hashtags.
5. **WhatsApp broadcast lines**: 3 to 5 short variants, each with an English meaning.
6. **Native-review checklist** (`review/review.html` with approve checkboxes and notes, plus `review/review.csv`). Every Telugu line is flagged "needs native-speaker review".

Copy comes from a deterministic template engine by default. An optional Claude provider can draft the copy instead. Either way a **fact guard** rejects any number or claim (price, %, discount, "free", "best", guarantee and so on) that is not in the brief.

> **Telugu needs native review.** All Telugu in this repository (template phrases, sample briefs, test inputs and the generated examples) was machine-written and has not been checked by a native speaker. Every string is listed in [NATIVE_REVIEW.md](NATIVE_REVIEW.md) with its file, key, text, intended English meaning and the status "needs native-speaker review". Do not publish an ad until a native Telugu speaker has approved its lines in the review checklist.

All businesses and phone numbers in this repo are invented (`+91 90000 000XX`).

Two ways to run it:

- **On your computer** (CLI or local web form): the full kit above, PNGs included.
- **Hosted studio** for paying shops (carried over from the cloud build): a Cloudflare Worker serves `app/`
  (landing page, plans, studio form) and `/api/generate`, which checks the shop's **access code** and
  **monthly plan limit** (Starter ₹1,499, Business ₹4,999, Premium ₹9,999 a month; proposed prices) and
  returns the ad as `ad.json` (script, captions, WhatsApp lines, poster copy). No PNGs there: Workers have no
  Chromium. See [HOSTING-PLAN.md](HOSTING-PLAN.md).

## Setup

Requirements: Node 22 or newer (tested on Node 24, Windows 11; the test glob and the `node:sqlite` hosted-studio
tests need 22+). Everything installs locally into `node_modules/`; nothing global.

```bash
npm install
```

Rendering uses Playwright's Chromium. `playwright` is pinned to `1.62.1` because that version matches the Chromium build (revision 1234) already present in this machine's Playwright cache. On another machine, if no matching browser is installed, run `npx playwright install chromium` once, or point `ADMITRA_CHROMIUM_PATH` at any Chrome/Chromium executable. If the matching build is missing, Admitra also falls back to the newest Chromium it finds in the Playwright cache.

## Usage

### Command line

```bash
# full kit with PNGs (about 5 seconds)
node src/cli.js generate --brief examples/vennela-tiffins.yaml --out outputs/vennela

# HTML/SVG only, no browser
node src/cli.js generate --brief test/fixtures/chinni-mobile.json --out outputs/chinni --no-render

# check a brief without generating
node src/cli.js validate --brief my-brief.yaml

# optional: let Claude draft the copy (needs ANTHROPIC_API_KEY; still fact-guarded)
node src/cli.js generate --brief my-brief.yaml --provider anthropic [--strict]
```

`npm run example` regenerates the committed sample in `examples/vennela-tiffins/`. Open its `index.html` to see everything.

Flags: `--no-render` skips Chromium; `--strict` makes the run fail when LLM copy breaks the fact guard (otherwise Admitra falls back to the template engine and records a warning); `--no-draft-tag` removes the small "needs native review" tag from posters (use only after review).

### Web form

```bash
node src/cli.js serve --port 3000     # http://127.0.0.1:3000, Ctrl+C to stop
```

The form binds to 127.0.0.1 only (`--host` changes that; only use `0.0.0.0` inside a container whose port is
published to localhost, as the [Dockerfile](Dockerfile) does). Each English field has an optional Telugu field next to it; facts go one per line as `English | Telugu`. Results are written to `outputs/<business>-<timestamp>/` and linked from the result page.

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

### Hosted studio (Cloudflare Worker)

`worker/index.js` serves `app/` as static assets and sends `/api/*` to `src/hosted/api.js`:

| Route | Who | Purpose |
|---|---|---|
| `GET /api/health` | anyone | `{ mode: "template" \| "claude", access: "code", database }`, no secrets |
| `GET /api/usage` | shop (header `X-Access-Code`) | this month's packs used and the plan limit |
| `POST /api/generate` | shop (header `X-Access-Code`) | body = a brief as JSON (same fields as the YAML above); answers `{ ad, used, limit, plan }` |

The brief goes through `normalizeBrief`, copy through `generateAd` (template engine, or Claude when the
`ANTHROPIC_API_KEY` secret is set) and the fact guard, exactly as in the CLI. Limits: a monthly pack quota per
plan and a site-wide `DAILY_GENERATION_CAP`; a pack that fails is given back. The response starts at once and
sends a space every 15 seconds while Claude writes, so phones keep the connection. Make a customer with
`node scripts/new-customer.js "Shop name" starter|business|premium` (prints the code once and the SQL; only the
code's SHA-256 is stored). Deploy steps are in [HOSTING-PLAN.md](HOSTING-PLAN.md).

## Environment variables

All optional; see [.env.example](.env.example). Secrets are read from the environment only and never written to outputs.

| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_API_KEY` | Enables `--provider anthropic`. Without it the template engine is used. |
| `ADMITRA_MODEL` | Model for the Anthropic provider (default `claude-opus-5-5`). |
| `ADMITRA_PROVIDER` | Default provider when `--provider` is not given (`template` or `anthropic`). |
| `ADMITRA_CHROMIUM_PATH` | Chrome/Chromium executable to use if Playwright's own build is missing. |
| `DAILY_GENERATION_CAP` | Hosted studio only (`wrangler.toml`): site-wide ad packs per day, default 200. |

The hosted Worker reads `ANTHROPIC_API_KEY` as a Cloudflare secret and `ADMITRA_MODEL` from `wrangler.toml`.

## Architecture

```
brief.yaml/json or web form
        |
  src/brief.js        validate + normalise into bilingual fields {en, te, teSource}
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
  src/server.js       local web form (node:http)
  src/cli.js          generate | validate | serve
  src/hosted/         hosted studio API: access codes, plan limits, D1 usage store (api.js, access.js)
  worker/index.js     Cloudflare Worker entry: app/ static assets + /api/*
  app/                studio page; app/lib holds code shared with src/ (brief-form.js, plans.js, view.js)
  migrations/         D1 schema for customers, usage counters, token log
  scripts/native-review.js   builds NATIVE_REVIEW.md by scanning the project for Telugu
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

The hosted studio page (`app/`) uses the same identity: the toran over a haldi hero, a live poster preview that fills in as you type and switches to the Telugu poster lines once the ad is written, and the ad laid out as storyboard cards, captions shown as posts and WhatsApp lines shown as phone statuses, each with a Copy button. Its type is Baloo Tammudu 2 (headings) and Hind Guntur (text), loaded from Google Fonts; both carry Telugu and Latin. The kits keep the bundled Anek Telugu and Noto Sans Telugu so they render offline.

## Not carried over from the cloud build

The cloud build (`main` history) had its own generator with a different brief and pack format (price, MRP,
category, language, an "idea" section), a Pillow + ffmpeg renderer (`scripts/render_assets.py`) that made a
1080x1350 poster, a status image and a silent 15 s MP4, a hand-written Kesari Kunda Biryani sample pack, and a
live poster preview in the browser. They were left out because they are a second implementation of what this
engine does (template/Claude copy, Chromium rendering, which shapes Telugu conjuncts correctly) with its own
Telugu text. The 15 s video and the in-browser poster preview are the features worth porting later.

## Tests

`npm test`. See [TESTING.md](TESTING.md) for coverage, the latest run and known gaps. Tests make no network calls; the Anthropic client is a fake object injected into the provider.

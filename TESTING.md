# Testing

## How to run

```bash
npm install
npm test            # node --test --test-concurrency=1 "test/*.test.js"  (13 files, 81 tests)
```

Runs on Node's built-in test runner; no extra test framework. The render test (`test/pipeline.test.js`) starts headless Chromium through Playwright and takes about 3 seconds. The suite makes **no network calls**: the Anthropic provider is tested with a fake client object passed in as `client`, the web-form tests bind to `127.0.0.1` on a random port and close the server afterwards, and the CLI tests run with `ANTHROPIC_API_KEY` cleared.

## Run on 2026-12-29 (UI redesign, branch ui-redesign)

Same machine setup as the run below: Linux, Node v22.24.0, no `node_modules`, the same two local stand-ins
(`js-yaml` via PyYAML, `@fontsource/*` from the committed woff2 files), no Chromium.

```
node --test --test-concurrency=1 test/*.test.js   (with the stand-ins above)
ℹ tests 81
ℹ pass 80
ℹ fail 1
```

Same result as before the redesign: the one failure is the real Chromium render in `pipeline.test.js`.
`node --check` passes on every changed script. The studio page script (`app/app.js`) was also run once
against a stand-in DOM and a fake `/api/generate` backed by the real engine: empty-form messages, a refused
access code, a written ad (7 scenes, 7 poster lines, 2 captions, 5 WhatsApp lines), tab switching, Copy and
Download all ran without errors. Nothing was looked at in a real browser; the restyled posters and frames
were not rendered to PNG, so the committed sample PNGs still show the earlier design.

## Run on 2026-12-29 (after merging the cloud build's hosted studio)

Linux, Node v22.24.0, **no `node_modules`** (installs were not allowed in that session). To run the suite
anyway, two local stand-ins were used and not committed: `js-yaml` was replaced by a shim that parses YAML
with Python's PyYAML, and the two `@fontsource` packages were replaced by the woff2 files already committed
in `examples/vennela-tiffins/assets/fonts/` (found via `NODE_PATH`). There was no Chromium.

```
node --test --test-concurrency=1 test/*.test.js   (with the stand-ins above)
ℹ tests 81
ℹ pass 80
ℹ fail 1
```

The one failure is the real Chromium render in `pipeline.test.js` ("renders poster PNGs at exact sizes ..."),
which needs Playwright's browser. **Still to run after `npm install`:** the full `npm test` with the real
`js-yaml`, `@fontsource/*` and Playwright Chromium, so that `pipeline.test.js` renders for real.

New in this run:

| Test file | Tests | What it covers |
|-----------|-------|----------------|
| `hosted.test.js` | 15 | Access codes (format, normalising, SQL quoting); India-time periods; plans; `/api/generate` with the template engine counted against the plan; wrong, empty and deactivated codes refused; invalid, unreadable and oversized briefs refused and not counted; the monthly limit stops the 31st pack and gives back the daily counter; the site-wide daily cap; Claude path with a fake client logs token counts; a failing pack is given back; keep-alive spaces before valid JSON; health shows no secrets; Worker routing; `scripts/new-customer.js` output accepted by the API. The real D1 SQL (`migrations/0001_init.sql`, including `ON CONFLICT ... DO UPDATE ... WHERE ... RETURNING`) runs on `node:sqlite` |
| `app.test.js` | 4 | Studio form fields match `formToRawBrief` and the brief validates; no Telugu in `app/`; reading streamed and error responses; script rows and poster/caption/WhatsApp lines cover a generated ad |

Mutation check: letting the usage counter pass its limit made 2 hosted tests fail. Restored.
Manual smoke test: `worker/index.js` was run under Node with `app/` as the assets binding and `node:sqlite` as
D1. The page and its scripts returned 200, `/api/health` answered, a pack was generated with an access code
made by `scripts/new-customer.js`, and `/api/usage` showed 1 of 30.

Not run: `wrangler dev` / `wrangler deploy --dry-run` (no Wrangler), `docker build` (no Docker), and the studio
page in a real browser (no Chromium). The cloud build's `npm run test:worker` script (Wrangler + local D1 +
mock Claude server) was not carried over; `hosted.test.js` covers the same checks without Wrangler.

## Earlier run (before the merge)

Date: **2026-12-27**, Windows 11, Node v24.15.0, playwright 1.62.1 (Chromium revision 1234).

```
ℹ tests 62
ℹ suites 0
ℹ pass 62
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6076.4854
```

**62 passed, 0 failed, 0 skipped.**

| Test file | Tests | What it covers |
|-----------|-------|----------------|
| `brief.test.js` | 7 | YAML and JSON loading, Telugu fields kept, English fallback marked, required fields, length 10-90, tone, phone format, max 6 facts |
| `timing.test.js` | 5 | Durations sum exactly to the length for every length 10-90 with 0-6 facts; 2 s minimum, half-second steps; scene order; largest-remainder allocation |
| `factguard.test.js` | 10 | Numbers in brief allowed, invented numbers and rupee prices rejected; phone allowed in any grouping, other phones rejected; Telugu digits; claim words (best, free, guarantee, No.1, %) rejected in English and Telugu unless the brief uses them; nested-path reporting; timing fields ignored |
| `generate.test.js` | 9 | Script timings, Telugu + English + review flag on every line, determinism, template output passes the fact guard for 3 briefs x 4 tones, brief text used verbatim, captions with hashtags, 3-5 WhatsApp lines, warnings for English-only briefs, metadata |
| `providers.test.js` | 8 | Template is the default; Anthropic only with a key; request contents and JSON parsing (mocked); malformed JSON and refusal rejected; invented "50% off" rejected in strict mode; fallback to template with a warning otherwise; accepted LLM copy keeps deterministic timings; network errors fall back unless strict |
| `review.test.js` | 3 | Every Telugu line collected with meaning, id and status; CSV header, BOM and escaping; one approve checkbox per line; HTML escaping |
| `html.test.js` | 7 | Poster sizes; font stack and @font-face; poster HTML size, Telugu headline, phone and review tag; draft tag switch; 9:16 frame SVG with escaping; storyboard contents; no duplicated English on English-only posters |
| `pipeline.test.js` | 2 | All output files written without rendering; real Chromium render: exact PNG sizes (1080x1080, 1080x1920, 1200x628, 360x640 frames), Telugu font loaded, conjunct shaping probe, headline fits |
| `server.test.js` | 4 | Form fields served; POST builds an ad and links work; invalid brief returns 400 with reasons; path traversal refused |
| `cli.test.js` | 4 | `generate`, `validate` exit codes and messages, anthropic provider refused without key, `--help` |
| `native-review.test.js` | 3 | Every Telugu run in `src/`, `test/`, `scripts/`, sample briefs, README and TESTING appears in NATIVE_REVIEW.md; status text present; every row has an English meaning |

## Manual checks done (2026-12-27)

- Generated the committed sample: `npm run example` produced 7 scenes (30 s), 27 review lines, and reported "Telugu font loaded in Chromium: yes (Anek Telugu 600, Anek Telugu 800, Noto Sans Telugu 700)". `render-report.json` shows the shaping probe (cluster 38.2 px vs separate 125.3 px) and all three headlines fitting.
- Looked at all three poster PNGs and several frame PNGs: conjuncts such as ప్ర / క్రాం / బ్రేక్‌ఫాస్ట్ / ప్లేట్‌తో render as joined clusters; nothing clipped. Fixed two issues found this way: frame text overflowing the 360 px frame (wrap width reduced) and the phone plate wrapping awkwardly on the story poster.
- Looked at screenshots of the storyboard page, the review checklist and the web form (desktop width).
- Started `node src/cli.js serve` on port 3917, loaded the form, submitted an English-only brief with rendering on (HTTP 200, 23 review lines, 3 poster PNGs written), then stopped the server. Noticed English-only posters repeated the English line twice; fixed and added a test.
- Confirmed no Admitra node or Chromium processes were left running afterwards.

## Known gaps

- **The hosted Worker has not run on Cloudflare.** It was exercised under Node with fake bindings only. Bundling
  `src/brief.js` (which imports `node:fs` and `js-yaml`) and the Claude SDK needs `nodejs_compat`, which
  `wrangler.toml` sets; check with `npx wrangler@4 deploy --dry-run` before the first deploy.
- The hosted studio returns copy only (no PNG posters or video).

- **No native-speaker review has happened.** All Telugu (template phrases, sample briefs, generated lines) is machine-written and may be unnatural or wrong. This is the main risk; see NATIVE_REVIEW.md.
- **The fact guard is lexical.** It checks numbers and a fixed list of claim words/stems in English and Telugu. It cannot catch an invented claim phrased in words it does not know (for example a new superlative or a paraphrase in Telugu), and it allows a claim concept anywhere once the brief uses it anywhere. Spelled-out numbers ("fifty") are not detected. LLM output should therefore always go through native review too.
- **The Anthropic provider has never been called for real.** It is tested only with a mocked client (by design: no network in tests, no account used). The request uses `client.beta.messages.create` with server-side fallbacks as documented for the SDK version installed; a live call may surface API differences.
- When a brief has no Telugu fields, Telugu lines contain English text inside Telugu templates. Admitra does not translate or transliterate; it warns instead.
- Storyboard frame thumbnails truncate very long on-screen text after 7 lines (marked with an ellipsis); the full text is in `script.md` and the storyboard page.
- Hashtags are English/ASCII only.
- The web form was checked at desktop width only; the mobile layout exists (single column below 640 px) but was not screenshot-tested. No automated accessibility audit was run.
- `playwright` is pinned to 1.62.1 to match the Chromium already on this machine. With a newer playwright and a mismatched cached browser, `browser.close()` hung during development; the fallback launcher exists but is only exercised when the matching build is missing.
- No audio or video is produced (ffmpeg is not used); the script is for a human voiceover and editor.

## Run on Linux with packages installed (2026-12-29)

Node 24.24, Python 3.13, on a cloud machine with each project's listed packages installed.

`npm ci`, then `npm test`: 81 tests, 80 passed. The 1 failure is `test/pipeline.test.js` (poster and scene PNGs), which needs Playwright Chromium; browser downloads are blocked on that machine.

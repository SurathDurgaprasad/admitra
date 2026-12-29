# Hosting AdMitra for free

AdMitra is free and open source. Everything below runs on free tiers that need no card. Visitors who
want Claude-written copy bring their own Claude API key, so hosting a public demo costs the host nothing.

## What runs where

| Part | Free service | Notes |
|---|---|---|
| Studio page (`app/` + `engine/`) | GitHub Pages | Built by `.github/workflows/pages.yml` with `node scripts/build-pages.js`; no npm install. With no API connected, the template engine runs in the browser |
| API (`/api/health`, `/api/generate`) and the same page | Hugging Face Space, Docker SDK, CPU basic | `Dockerfile` runs `node src/cli.js studio` on port 7860 as uid 1000; no secrets in the image |
| Claude copy | The visitor's own Anthropic account | Key sent per request in `X-Anthropic-Key`, never stored. A server key is used only with `USE_SERVER_KEY=1` |
| PNG posters, storyboard frames, review checklist | Your own computer | `node src/cli.js generate ...`; the hosted studio has no Chromium |
| Optional instead of the Space | Cloudflare Workers Free plan | `npx wrangler@4 deploy` (`wrangler.toml`, `worker/index.js`); no database |

Abuse guard: the API allows 30 ad packs per visitor address per hour (`RATE_LIMIT_PER_HOUR`), counted in
memory, and refuses briefs over 8 KB. Nothing is stored: no accounts, no usage tables, no briefs.

## 1. GitHub Pages (the front end)

1. Make the repository public (Pages on a private repository needs a paid plan; until then the deploy
   job is skipped and the build still runs).
2. Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. Push to `main`, or run "Deploy studio to GitHub Pages" from the Actions tab.
4. The site appears at `https://surathdurgaprasad.github.io/admitra/`. Without an API it says
   "Template mode" and writes ads in the browser.

Try the build locally: `node scripts/build-pages.js` writes `_site/`; serve that folder with any static
server, or use `node src/cli.js studio`, which serves the same files.

## 2. Hugging Face Space (the API)

1. On huggingface.co, create a Space: SDK **Docker**, hardware **CPU basic** (free), any name
   (for example `admitra`).
2. Create a Hugging Face access token with write access (Settings > Access Tokens).
3. In this GitHub repository: Settings > Secrets and variables > Actions:
   - secret `HF_TOKEN` = that token,
   - variable `HF_SPACE` = `your-hf-name/admitra`.
4. Actions > "Deploy API to Hugging Face Space" > Run workflow. It pushes a copy of the repository with
   `hf-space/README.md` as the Space card (the `examples/` folder, which holds PNGs, is left out). The Space
   builds the `Dockerfile` and starts on port 7860. Without the secret or the variable, the workflow
   says so and exits without failing.
5. Check `https://your-hf-name-admitra.hf.space/api/health`: it answers
   `{"ok":true,"byok":true,"mode":"template","model":"claude-opus-5-5"}`.

Do not add `ANTHROPIC_API_KEY` to the Space unless you also want to pay for visitors without a key; even
then it is used only with the Space variable `USE_SERVER_KEY=1`.

## 3. Connect the page to the Space

Set the repository variable `ADMITRA_API_BASE` to `https://your-hf-name-admitra.hf.space` and run the
Pages workflow again. It writes `window.ADMITRA_CONFIG = { apiBase: "..." }` into `config.js`. The API
already allows browser calls from `https://surathdurgaprasad.github.io` and from localhost; a fork on
another Pages address sets `ALLOWED_ORIGINS` on its Space.

## Optional: Cloudflare Workers

The Worker serves `app/` and the API in one place, on the Free plan. Wrangler is not a dependency of this
repository; on your own machine:

```bash
npx wrangler@4 deploy --dry-run --outdir .wrangler/dryrun   # check the bundle
npx wrangler@4 deploy
```

The Free plan limits CPU time per request to 10 ms. Waiting on Claude does not count, but parsing a long
reply occasionally can; the page then shows an error and the visitor can try again.

## Run it in Docker on your own computer

```bash
docker build -t admitra .
docker run --rm -p 127.0.0.1:7860:7860 admitra            # studio page + API, http://127.0.0.1:7860

docker build -f Dockerfile.kit -t admitra-kit .            # local web form that writes PNG kits
docker run --rm -p 127.0.0.1:3000:3000 -v "$PWD/outputs:/srv/outputs" admitra-kit
```

(PowerShell: `-v "${PWD}/outputs:/srv/outputs"`.) Keep the kit form on 127.0.0.1: it writes files and has no login.

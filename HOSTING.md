# Hosting AdMitra for free

AdMitra is free and open source. Everything below runs on free tiers that need no card. Visitors who
want Claude-written copy bring their own Claude API key, so hosting a public demo costs the host nothing.

## What runs where

| Part | Free service | Notes |
|---|---|---|
| Studio page (`app/` + `engine/`) | GitHub Pages | Built by `.github/workflows/pages.yml` with `node scripts/build-pages.js`; no npm install. With no API connected, the template engine runs in the browser |
| API (`/api/health`, `/api/generate`) and the same page | Render free web service (Docker) | `render.yaml` builds `Dockerfile`, which runs `node src/cli.js studio` on `$PORT` as a non-root user; no secrets in the image |
| Claude copy | The visitor's own Anthropic account | Key sent per request in `X-Anthropic-Key`, never stored. A server key is used only with `USE_SERVER_KEY=1` |
| PNG posters, storyboard frames, review checklist | Your own computer | `node src/cli.js generate ...`; the hosted studio has no Chromium |
| Optional instead of Render | Cloudflare Workers Free plan | `npx wrangler@4 deploy` (`wrangler.toml`, `worker/index.js`); no database |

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

## 2. Render (the API)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/SurathDurgaprasad/admitra)

1. Sign up at render.com with your GitHub account. No card is needed.
2. Press the button above, or in the dashboard choose **New > Blueprint**, and pick this repository.
3. Render reads `render.yaml`: one web service, `runtime: docker`, `plan: free`, `Dockerfile` (the light
   image without Chromium), health check `/api/health`, auto-deploy on every commit to `main`, and the
   settings `USE_SERVER_KEY=0`, `ADMITRA_MODEL=claude-opus-5-5`, `RATE_LIMIT_PER_HOUR=30`. Press **Apply**.
4. Check `https://admitra.onrender.com/api/health` (Render shows your exact address): it answers
   `{"ok":true,"byok":true,"mode":"template","model":"claude-opus-5-5"}`.

Do not add `ANTHROPIC_API_KEY` on Render unless you also want to pay for visitors without a key; even
then it is used only with `USE_SERVER_KEY=1`.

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

The hosted studio needs no Chromium, so the light `Dockerfile` fits the free 512 MB. `Dockerfile.kit`
(Playwright + Chromium, PNG posters) stays for your own computer.

## 3. Connect the page to Render

Set the repository variable `ADMITRA_API_BASE` (Settings > Secrets and variables > Actions > Variables) to
`https://admitra.onrender.com` (your Render address) and run the Pages workflow again. It writes `window.ADMITRA_CONFIG = { apiBase: "..." }` into `config.js`. The API
already allows browser calls from `https://surathdurgaprasad.github.io` and from localhost; a fork on
another Pages address sets `ALLOWED_ORIGINS` on its Render service.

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

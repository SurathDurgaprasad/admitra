# AdMitra hosting plan

Carried over from the cloud build (plan dated Dec 27, 2026) and updated for this codebase. Prices were read
on vendor pages in December 2026; USD to INR assumed at about ₹85–90. Check again before paying.

## What runs where
| Part | Service | Notes |
|---|---|---|
| Studio page and plans (`app/`) | Cloudflare Workers static assets | Static requests are free |
| `/api/generate`, `/api/usage`, `/api/health` (`worker/index.js` → `src/hosted/api.js`) | Same Worker | Checks the access code and monthly limit, then writes the ad with this repo's engine (`src/generate.js`), fact guard included |
| Customers, monthly counters, token log | Cloudflare D1 (`migrations/0001_init.sql`) | Free plan: 5M rows read and 100K written a day, 5 GB |
| Ad copy | Template engine by default; Claude when the `ANTHROPIC_API_KEY` secret is set | Model from `ADMITRA_MODEL` (default `claude-opus-5-5`) |
| PNG posters and storyboard frames | Your own computer or the Docker image (`Dockerfile`) | Workers have no Chromium; the hosted studio returns the ad copy (`ad.json`) only |
| Payments | Razorpay payment links at first, Subscriptions later | 2% + 18% GST on the fee |
| Address | `admitra.<your-account>.workers.dev` to start, own domain later | HTTPS is automatic |

How a customer gets in: they pay, you run `node scripts/new-customer.js "Shop name" business` (or
`npm run new-customer -- "Shop name" business`), run the SQL it prints with
`npx wrangler@4 d1 execute admitra --remote --command "..."`, and send them the access code. Only a SHA-256 of
the code is stored. The studio shows "used X of Y ad packs this month" after each pack.

Guards against a surprise bill:
- each plan has a monthly pack limit (Starter and Business 30, Premium 60, revisions included);
- a site-wide cap of 200 packs a day (`DAILY_GENERATION_CAP` in `wrangler.toml`);
- a pack that fails is not counted (it is given back to the plan and the daily cap);
- every pack is logged in `generations` with the engine, model and token counts (no brief text).

## Monthly cost
| Item | First month, 1–5 customers | Notes |
|---|---|---|
| Cloudflare Workers Paid | $5 (~₹450) | Recommended once Claude is on: the Free plan's 10 ms CPU per request can be too little for a long reply. D1 is included |
| Claude API | ~₹15 per pack, so ~₹450 per customer at the full 30 packs | Estimate from the cloud build; the `generations` table records real token counts |
| Razorpay | ~₹118 on a ₹4,999 payment | 2% fee plus GST on the fee |
| Domain | ₹0 on workers.dev | ~₹600–900 a year for a .in when you want one |
| AI video | not in the hosted studio | Made by hand at first; Veo 3.1 Fast is about $7 per finished 30 s clip |

## Accounts to open (all by the owner, in this order)
1. **Claude API** in the Claude Console (only if you want Claude-written copy): add billing, create an API key,
   set a monthly limit there if offered. The daily cap above is the backstop.
2. **GitHub**: this private repository (exists).
3. **Cloudflare** (the same account as PelliVerse): connect this repository as a Worker, or deploy with Wrangler.
4. **Razorpay** (the same account as PelliVerse): KYC needs a live site with terms, privacy and refund pages.

## Deploy steps once the accounts exist
Wrangler is not a dependency of this repo; `npx wrangler@4` fetches it on the owner's machine. The commands
are the same in PowerShell, bash and zsh.

1. `npx wrangler@4 d1 create admitra`, put the printed id into `wrangler.toml` (`database_id`), then
   `npx wrangler@4 d1 migrations apply admitra --remote`.
2. Optional: `npx wrangler@4 secret put ANTHROPIC_API_KEY` (you type the key; it never goes through chat).
3. Check the build without deploying: `npx wrangler@4 deploy --dry-run --outdir .wrangler/dryrun`.
   Then `npx wrangler@4 deploy`, or let Cloudflare deploy from the repository.
4. `curl https://admitra.<your-account>.workers.dev/api/health` shows `mode` (`template` or `claude`) and
   `database: true`.
5. Make yourself an access code (above), write three real ads on a phone, and have a native speaker read the
   Telugu in each.
6. Add terms, privacy and refund pages, then send your first customers a Razorpay payment link.

## Local alternatives
- `node src/cli.js serve` (127.0.0.1 only, no login): full kit with PNGs on your own computer.
- Docker, same studio with Chromium inside:
  `docker build -t admitra .` then `docker run --rm -p 127.0.0.1:3000:3000 -v "$PWD/outputs:/srv/outputs" admitra`
  (PowerShell: `-v "${PWD}/outputs:/srv/outputs"`). Keep the port on 127.0.0.1: the form has no login.

## Not built yet
- Razorpay Subscriptions and its webhook, so access codes are made and paused automatically.
- Terms, privacy and refund pages.
- PNG posters and video in the hosted studio (today: CLI or Docker on your own machine).
- Saved history of a customer's packs.

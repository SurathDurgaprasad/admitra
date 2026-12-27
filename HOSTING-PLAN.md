# AdMitra hosting plan (Dec 27, 2026)

Same stack as PelliVerse, so one Cloudflare account, one GitHub account and one Razorpay account can serve both.
Prices read on vendor pages in December 2026. USD to INR assumed at about ₹85–90; check the day's rate.

## What runs where
| Part | Service | Notes |
|---|---|---|
| Studio page, poster, sample pack | Cloudflare Workers static assets (`app/`) | Static requests are free |
| `/api/generate`, `/api/usage` | Same Worker (`worker/index.mjs`) | Checks the customer's access code and monthly limit, then calls Claude |
| Customers, monthly counters, token log | Cloudflare D1 (`migrations/0001_init.sql`) | Free plan: 5M rows read and 100K written a day, 5 GB |
| Ad writing | Claude API, `claude-opus-5-6` | Key is a Worker secret, never in code or chat |
| Payments | Razorpay payment links at first, Subscriptions later | 2% + 18% GST on the fee |
| Address | `admitra.<your-account>.workers.dev` to start, own domain later | HTTPS is automatic |

How a customer gets in: they pay, you run `node scripts/new-customer.mjs "Shop name" business`, run the SQL it prints with `npx wrangler d1 execute admitra --remote --command "..."`, and send them the access code. Only a hash of the code is stored. The studio shows "used X of Y ad packs this month" after each pack.

Guards against a surprise bill:
- each plan has a monthly pack limit (Starter and Business 30, Premium 60, revisions included);
- a site-wide cap of 200 packs a day (`DAILY_GENERATION_CAP`);
- a pack that fails or is declined is not counted;
- the sample pack never calls the API.

## Monthly cost
| Item | First month, 1–5 customers | Notes |
|---|---|---|
| Cloudflare Workers Paid | $5 (~₹450) | Recommended: the Free plan's 10 ms CPU per request can be too little to read a long reply. D1 is included |
| Claude API | ~₹15 per pack, so ~₹450 per customer at the full 30 packs | Estimate; the `generations` table records real token counts per pack |
| Razorpay | ~₹118 on a ₹4,999 payment | 2% fee plus GST on the fee |
| Domain | ₹0 on workers.dev | ~₹600–900 a year for a .in when you want one |
| AI video | not in the hosted studio yet | Made by hand at first; Veo 3.1 Fast is about $7 per finished 30 s clip |

A Business customer at ₹4,999 costs roughly ₹600 a month to serve (API plus payment fee) before video, plus the shared ₹450 hosting.

## Accounts to open (all by you, in this order)
1. **Claude API** in the Claude Console: add billing, create an API key. Set a monthly limit there if your Console offers one; the daily cap above is the backstop.
2. **GitHub**: a private repository for AdMitra (or a folder in the one you open for PelliVerse). Connect it to Claude so I can push the code.
3. **Cloudflare** (the same account as PelliVerse): upgrade to Workers Paid, then connect the GitHub repository as a Worker.
4. **Razorpay** (the same account as PelliVerse): KYC needs a live site with terms, privacy and refund pages. Use test mode and payment links until it's approved.

## Deploy steps once the accounts exist (each waits for your yes)
1. Push the source to the private repository.
2. `npx wrangler d1 create admitra`, put the printed id into `wrangler.toml`, then `npx wrangler d1 migrations apply admitra --remote`.
3. In Cloudflare (Worker > Settings > Variables and secrets) add `ANTHROPIC_API_KEY` as a secret. You type it there; it never goes through chat.
4. Let Cloudflare deploy from the repository. Uncomment the `[limits] cpu_ms` lines once on Workers Paid.
5. Make yourself an access code, write three real ads on a phone, and read the Telugu in each.
6. Add terms, privacy and refund pages, then send your first customers a Razorpay payment link.

## Not built yet
- Razorpay Subscriptions and its webhook, so access codes are made and paused automatically.
- Terms, privacy and refund pages.
- Hosted video: today the 15 s video is rendered with `scripts/render_assets.py` on your own machine.
- Saved history of a customer's packs (today the browser keeps only the last brief).

## Checked locally
`npm test` (31 checks) and `npm run test:worker`, which runs the Worker with local D1 against a mock Claude API: wrong codes are refused, packs are counted, the monthly limit stops the 31st pack, and a declined or failed pack is given back. `wrangler deploy --dry-run` builds the Worker (about 1.5 MB before compression). Nothing has been deployed.

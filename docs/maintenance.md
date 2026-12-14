# Maintaining the public editions

Use Node 24, npm and Python 3.12 or later. Start in a clean checkout. The review step is important because a revised release can remove observations or change definitions.

## Refresh a release

Use a fresh cache for each vintage. Run from the repository root.

```sh
export ECONOMY_CACHE="$(mktemp -d)"
python3 scripts/sources/maps.py
python3 scripts/sources/trade.py
python3 scripts/sources/partners.py
python3 scripts/sources/products.py
python3 scripts/sources/transfers.py
python3 scripts/sources/supply.py
uv run --with numpy python scripts/sources/euro.py
node scripts/posters.mjs $(cut -d' ' -f3- scripts/sources/countries.txt | tr '[:upper:] ' '[:lower:]-')
npm test
npm ci --prefix scripts/video
node scripts/local-posters.mjs
npm run smoke
node scripts/audit.mjs
```

The maps command also refreshes annual data. Run `python3 scripts/sources/refresh.py` alone for indicator revisions. Supply and Eurostat scripts reuse the large input-output downloads. The trade script pauses between UN requests. It retries truncated responses by direction. Taiwan is handled separately using the Ministry of Finance report. Do not assign UN regional code 490 to Taiwan.

Inspect `git diff --stat`, compare the previous vintage and verify all changes against the direct sources before committing. Map generators replace their own editions. Hand-researched national maps require separate review. Rolling forward a reference year requires updating the period, local exchange rate, fiscal and survey releases, fixed Taiwan observations, route coverage, labels and tests together. Do not advance a year just by changing the label.

## Verification

`node scripts/check.mjs --daily` checks one of 30 rotating samples of external links. Without an option it checks all URLs. A request failure can mean bot filtering, throttling or an intermittent error. Check the source manually before replacing it. Run `node scripts/check.mjs --live` after deployment to verify every built URL against the published sitemap, HTTP status, canonical and indexing directives. Search-engine indexing remains a separate decision by the crawler.

`node scripts/audit.mjs` uses local Chromium and axe on a mobile viewport. It checks overflow, WCAG A/AA rules and a compressed HTML budget. Timings are local smoke measurements, not real-user Core Web Vitals.

## Checking published data

Compare the IMF inward direct investment positions with the previous end-of-year release. Eurostat investment flows can be negative. Keep reporting sides separate and retain Eurostat flags. Never add the household transfer and remittance series. The 2024 BACI product table uses HS 2022 chapters and reports current US dollars after conversion from thousands.

The daily job samples external links and checks every canonical page. The annual December job creates a patch for review. Check both jobs under GitHub Actions and inspect failures before merging any refreshed figures.

For field performance, filter Cloudflare Workers Logs for metric values LCP and INP (milliseconds) or CLS (unitless). Compute the 75th percentile separately for each metric and page category, using the same time window and recording the sample size. The performance endpoint skips page URLs and user identifiers. The observations depend on real traffic, browser support, privacy settings and log retention.

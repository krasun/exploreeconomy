# Adding a country

A country is three things: a **dataset** (numbers with sources), a **canvas** (layout and text that reference
those numbers by key) and one **image**. The research is most of the work; the build checks the rest.

Israel is the reference: `src/data/datasets/israel-2025.json`, `src/data/canvases/israel.json` and the raw notes in
`research/`. Reuse its figure keys wherever the concept is the same, so the canvas text can be copied and edited
instead of rewritten.

## Accounting conventions

Use positive deficits and surpluses. Store the signed surplus less borrowing as `government_net_lending`.
Separate current spending from total expenditure. A balance does not identify a lender or recipient.
Only direct money to a counterparty supported by the source. Mark annual amounts with `measure: "flow"`,
and outstanding positions with `measure: "stock"`. Stock connections use `kind: "stock"` and no amounts.
Use `kind: "detail"` for breakdowns. Do not include suppressed survey cells as measured zeros or full
exposure. Omit unreliable sectors from the scenario and explain the omission on their cards.

## Rules for the data

1. **One reference year.** Pick the latest year with complete *annual* national accounts and general-government
   fiscal data (usually the year before last). Record each figure’s observation period in `period`. Use `Multiple periods` for mixed periods and
   `Unspecified` only when the date cannot be established. Give the fiscal range in `referencePeriod`
   for non-calendar editions. Record known release status as `preliminary`, `revised` or `final`.
   Omit status if unknown. A new year is a new dataset file.
2. **Official open data first.** National statistics office, central bank, finance ministry, tax authority.
   International bodies (IMF, OECD, World Bank, Eurostat) are fine where they publish country data.
   Industry sources (VC reports, press) only when nothing official exists, marked `"tier": "industry"`.
3. **Older ratios only when labelled.** Structural ratios that are not published every year (input-output tables,
   spending split by type, survey shares) may come from an older year; put the year in the label or note
   (e.g. `mortgage_households_share_2023`, "CBS input-output table 2014").
4. **Nothing invented.** A flow or link between boxes needs a figure behind it. Anything computed here is
   `"derived": true` with the formula in `note`; if it rests on an assumption, also `"tier": "estimate"`.
5. **A direct URL per figure.** To the table, PDF or API series, not a home page. Note the table or page number.
6. **Record conflicts.** When sources disagree (two vintages, two definitions), pick one, say why in `note`, and
   add a line to the dataset's `caveats`.

## What to research

Collect these for the reference year. The key names in brackets are the Israel keys to reuse.

**Basics**
- GDP at current prices [`gdp_nominal`], mean population [`population_mean`], employed persons [`employed_persons`].
- Average exchange rate to the US dollar for the year, from the central bank's daily rates [`usdRate`, with
  `usdRateSource` and `usdRateBasis`].

**The five sectors and the flows between them** (households, businesses, government, banks, rest of the world)
- Compensation of employees: total, business sector, general government [`compensation_of_employees_*`].
- Private consumption [`private_consumption`]; social transfers to households and pension/insurance benefits
  [`social_transfers_to_households`, `nii_benefits`].
- Taxes: income tax on wages and on the self-employed, social contributions, corporate tax, VAT, total tax revenue,
  tax burden [`income_tax_on_wages`, `corporate_tax`, `vat`, `total_tax_revenue`, ...].
- Government purchases from businesses, consumption, investment, total spending and revenue, deficit, gross debt,
  domestic interest paid [`government_purchases_from_businesses`, `general_government_deficit`, ...].
- Exports and imports of goods and services, current account, FDI in and out [`exports_goods_services`, `fdi_into_israel`, ...].
- Household and business debt, bank credit, new mortgages, policy rate, private saving.
- Gross operating surplus (or a derived residual if not yet published).

**Budget by function** (`budget` group): spending by COFOG function (defence, education, health, welfare,
interest, economic affairs, public order, other) and, where published, each function split by type: wages,
purchases from businesses, transfers, imports [`budget_*`, `split_*`].

**Industries** (`industries` group): for each industry, value added, employment, average wage, wage bill and
bank credit [`va_*`, `emp_*`, `wage_*`, `wagebill_*`]. Plus the high-tech or ICT sector if the country tracks it.

**Trade** (`exports`, `imports` groups): main export and import categories (services vs goods, top products,
defence, tourism), and partner shares.

**Household spending** (`spending` group): private consumption by COICOP category [`cons_*`].

**Homes and mortgages** (`mortgages` group): home-ownership rate, households with a mortgage, average repayment,
mortgage debt, new mortgages and average loan, investor and builder credit.

**Ripple effects**: from the latest input-output table, per unit of final demand (consumption, government,
investment, exports) and for key industries: import content, domestic value-added share, compensation share,
jobs per million [`io_*`]. Fiscal multipliers from the central bank or finance ministry [`multiplier_*`].

**People**: for every box, how many people stand behind it (workers, households, borrowers). A box with money and
no people count is not finished.

**Optional: the AI impact lens** (see the Lenses section of the README)
- Share of jobs highly exposed to AI, by industry (IMF Selected Issues papers, OECD, central-bank studies), and the
  split between "likely helped" and "at risk of replacement".
- Capital raised by tech companies, the AI share, exits; firms using AI (statistics office business surveys).
- High-tech goods imports and income paid to foreign owners (balance of payments).
- A published range for AI's productivity effect, for the slider's context.

## Discovery and comparison data

Give the canvas a `tour` with a country-specific `title` and three existing card IDs in `nodes`.
The housing and trade guides use the `mortgages`, `exports` and `imports` groups. Pick the first cards
in these groups with the walkthrough in mind. The guides reuse the cards’ text and source references.

For comparison coverage, add `src/data/history/<slug>.json` with the World Bank ISO3 code and a
`years` object keyed by year. The series IDs, labels, units, release dates and query URLs live in
`src/data/indicators.json`. Use the same release across countries. Keep unavailable values as JSON null.

For partner coverage, extend `src/data/trade.json` in both directions. Match the UN Comtrade reporter
and partner codes for the reference year. Use annual HS TOTAL merchandise records with partner2 0,
customs C00 and transport mode 0. Capture primaryValue in USD for imports (M) and exports (X).
Check the response limit and request flows separately if the preview is truncated. Preserve each
reporter’s values and query URLs independently. Run `npm run build` after adding the map.

## Workflow

1. **Research** into `research/<slug>-data*.json`: raw notes with every candidate value, source, URL, vintage and
   conflict. Keep them in the repo; the dataset is distilled from them.
2. **Dataset** `src/data/datasets/<slug>-<year>.json`:
   ```jsonc
   {
     "year": 2025,
     "currency": { "code": "EUR", "symbol": "€", "name": "EUR" },  // symbol before amounts; name on the switch
     "usdRate": 0.92,                                              // local units per US dollar, the year's average
     "usdRateSource": "ECB reference rates, average of 2025 daily rates; https://...",
     "usdRateBasis": "the average of the ECB's daily reference rates in 2025",  // shown in About
     "figures": { ... },
     "caveats": [ ... ]
   }
   ```
   Money is in the local currency: `LCU_bn` (billions), `LCU_thousands`, `LCU_per_month`, `LCU_per_USD`,
   `LCU` (a single amount, e.g. a yearly wage), `LCU_per_hour`, `LCU_per_m2`, `LCU_per_m2_month`,
   `jobs_per_LCU_million` (`jobs_per_LCU_100m` or `jobs_per_LCU_bn` for yen- or won-sized currencies), or `USD_bn` for figures published in dollars (converted with `usdRate`). Other units:
   `percent`, `persons_thousands`, `persons_millions`, `count`, `count_thousands`, `ratio`, `years`, `pp_per_year`.
   Every money amount is shown in both currencies; the switch picks one.
3. **Canvas** `src/data/canvases/<slug>.json`: copy `israel.json`, set `slug`, `title`, `description`, `dataset`,
   and rewrite the text. Keep the five sectors; drop or add groups to match the data. Give each group a
   `"layout": { "side": "top" | "right" | "bottom" | "left", "cols": 3, "order": [...] }`, then run
   `python3 scripts/layout_groups.py src/data/canvases/<slug>.json` to size the groups, place them around the
   sectors and lay out their cards. Fill `about` with the main sources and plain-language caveats.
4. **Image**: `node scripts/og.mjs <slug> trade-<slug> supply-<slug>` draws the social previews into `public/og/` from the country's data (templates in the script). After `npm run build`, `node scripts/og.mjs guides` draws the five guide images into `public/og/guides/` from the same data as the guides.
   Until they exist the build warns and the page goes out without one.
5. **Name**: add the country's demonym (and any other names people search for, such as Holland) to
   `src/data/names.json`. The guides at `/<slug>/guides` are written from the data and need nothing else.
6. **Check**: `npm run build` fails on unknown figure keys, node ids and icons. Then on the dev server: click every
   box and flow (value, people, flows in and out, sources), switch NIS/USD, open About, try a phone width.
   The home page list, sitemap and text version pick the new canvas up on their own.

# Explore Economies

**[ExploreEconomy.com](https://ExploreEconomy.com)** shows how money moves through a country's economy:
between households, businesses, government, banks and the rest of the world, and down into the budget,
industries, trade, household spending and mortgages. Each map has a reference period. Sources include official statistics, industry data and estimates.
Figures link to sources and may use different observation periods.

Countries, each an interactive map of sectors and money flows:

- **Australia, FY 2024–25**: [ExploreEconomy.com/australia](https://ExploreEconomy.com/australia)
- **Austria, 2025**: [ExploreEconomy.com/austria](https://ExploreEconomy.com/austria)
- **Belgium, 2025**: [ExploreEconomy.com/belgium](https://ExploreEconomy.com/belgium)
- **Canada, 2025**: [ExploreEconomy.com/canada](https://ExploreEconomy.com/canada)
- **Denmark, 2025**: [ExploreEconomy.com/denmark](https://ExploreEconomy.com/denmark)
- **Estonia, 2025**: [ExploreEconomy.com/estonia](https://ExploreEconomy.com/estonia)
- **Finland, 2025**: [ExploreEconomy.com/finland](https://ExploreEconomy.com/finland)
- **France, 2025**: [ExploreEconomy.com/france](https://ExploreEconomy.com/france)
- **Germany, 2025**: [ExploreEconomy.com/germany](https://ExploreEconomy.com/germany)
- **Greece, 2025**: [ExploreEconomy.com/greece](https://ExploreEconomy.com/greece)
- **Ireland, 2025**: [ExploreEconomy.com/ireland](https://ExploreEconomy.com/ireland)
- **Israel, 2025**: [ExploreEconomy.com/israel](https://ExploreEconomy.com/israel)
- **Italy, 2025**: [ExploreEconomy.com/italy](https://ExploreEconomy.com/italy)
- **Japan, 2024**: [ExploreEconomy.com/japan](https://ExploreEconomy.com/japan)
- **Netherlands, 2025**: [ExploreEconomy.com/netherlands](https://ExploreEconomy.com/netherlands)
- **Norway, 2025**: [ExploreEconomy.com/norway](https://ExploreEconomy.com/norway)
- **Poland, 2025**: [ExploreEconomy.com/poland](https://ExploreEconomy.com/poland)
- **Portugal, 2025**: [ExploreEconomy.com/portugal](https://ExploreEconomy.com/portugal)
- **Singapore, 2025**: [ExploreEconomy.com/singapore](https://ExploreEconomy.com/singapore)
- **South Korea, 2025**: [ExploreEconomy.com/south-korea](https://ExploreEconomy.com/south-korea)
- **Spain, 2025**: [ExploreEconomy.com/spain](https://ExploreEconomy.com/spain)
- **Sweden, 2025**: [ExploreEconomy.com/sweden](https://ExploreEconomy.com/sweden)
- **Switzerland, 2025**: [ExploreEconomy.com/switzerland](https://ExploreEconomy.com/switzerland)
- **United Kingdom, 2025**: [ExploreEconomy.com/united-kingdom](https://ExploreEconomy.com/united-kingdom)
- **United States, 2025**: [ExploreEconomy.com/united-states](https://ExploreEconomy.com/united-states)

### Ways to explore

- Open a country, then choose **Explore** for its three-stop introduction, housing guide, trade guide, data and sources. The AI scenario is available only where the research supports it.
- Use `/<country>/read` for a readable guide and `/<country>/data` to search figure notes or download the complete country dataset in CSV and JSON.
- Compare two countries with `/compare?left=canada&right=united-states&year=2024`. The annual editions at `/<country>/history/<year>` use World Bank indicators from 2020 through 2025. These snapshots can differ from the national releases on each detailed map.
- Follow merchandise between two countries at `/trade/germany#france`. The page compares each side’s 2025 UN Comtrade record and links to the other country’s trade page. Services are excluded.
- Austria, Belgium and Finland are focused editions. They cover six groups with Eurostat data, including 2024 functional budgets. They omit industry ripple effects, detailed mortgage lending and the AI scenario.

### Canvas view

[![Canvas view: sectors of the Israeli economy and the money flowing between them](docs/screenshots/canvas.png)](https://ExploreEconomy.com/israel)

Click any box or flow for details, ripple effects and sources:

[![Canvas view with the Households panel open](docs/screenshots/canvas-panel.png)](https://ExploreEconomy.com/israel#node:households)

### AI impact

Background and findings: [AI and an economy built on technology](https://dmytrokrasun.com/posts/ai-and-an-economy-built-on-technology/).

The **AI impact** button tells a second story on the same map: how AI money moves through the economy.
The cards and flows that carry it stay lit and the rest fades. A panel walks through it in steps, each with
a *Show on map* button:

1. **Money in:** capital raised by Israeli tech and the share that went to core AI, exits (Wiz and others).
2. **Spreads:** high-tech wages, exports and taxes, including the tax on the Wiz sale.
3. **Leaks:** imported chips and servers, and profits of foreign-owned companies paid abroad.
4. **Jobs:** the share of jobs highly exposed to AI in each industry, with workers, wages and income tax.
5. **What if AI pays off:** a slider (0–5% more output in AI-exposed jobs) puts green "+₪" chips on the cards
   showing where the extra value added, wages, profits, tax and imports land.

Two cards exist only in this view (marked *AI*). Every figure has a source; non-official ones are marked
*Industry / secondary* (IVC, press reports) or *Estimate* (derived here, with the formula), and the slider is marked
*Scenario*, not a forecast. Links keep the view: [`/israel?view=ai&gain=2`](https://ExploreEconomy.com/israel?view=ai&gain=2).

[![AI impact view: AI funding, exposure of jobs by industry and the what-if slider](docs/screenshots/ai-impact.png)](https://ExploreEconomy.com/israel?view=ai)

## Verification

- `npm test` checks all datasets, builds the site and tests the generated maps, metadata and calculations.
- `npm run quality` prints a country report. Use `npm run --silent quality -- --json` to list the figure keys that still need period review.
- `npm run smoke` tests the last build in Chromium without contacting analytics or a running site.
  Install the existing browser tools with `npm ci --prefix scripts/video` and
  `(cd scripts/video && npx playwright install chromium)` first.

See [the methodology](https://exploreeconomy.com/methodology) for sources, periods, assumptions and corrections.

## Run it locally

A static [Astro](https://astro.build) site. Everything on the map comes from config files;
each country has a dataset of sourced figures and calculations.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```

Controls: drag to pan, trackpad scroll to pan, pinch / ctrl+scroll / mouse wheel to zoom, `+` `-` `0`
and arrow keys when the canvas is focused. Click a box or a flow label for details and sources.
Selections are kept in the URL hash (`#node:households`, `#edge:<id>`, `#group:budget`, `#sources`) so they can be linked.
A lens and its slider are kept in the query: `?view=ai&gain=2` (`#lens:ai` opens its panel).

## How it is organised

```
src/data/datasets/<name>.json   numbers: one file per reference year, every figure with its source URL
src/data/canvases/<slug>.json   layout and text: nodes, edges, labels — served at /<slug>/
src/lib/                        schema (zod), formatting, geometry, loader (build-time)
src/components/Canvas.astro     renders a canvas (nodes, SVG edges, panel contents)
src/scripts/canvas.ts           client-side pan / zoom / selection
src/scripts/lens.ts             lenses (AI impact): view switch, what-if slider and its maths
```

Each country is one canvas at `/<slug>` (e.g. `/israel`); the home page `/` lists every country. To add a country, follow [docs/adding-a-country.md](docs/adding-a-country.md): what to research, the data rules and the files to add.
Each page has a canonical URL on `https://ExploreEconomy.com` (the `site` in `astro.config.mjs`), Open Graph and
Twitter cards (`public/og/`), schema.org `Dataset` data (`src/lib/seo.ts`), a `sitemap.xml` and `robots.txt`, and a
visually hidden text version of the whole map (`src/components/TextVersion.astro`) for search engines and screen readers.
The build fails on schema errors, unknown node ids, unknown icons and unknown figure keys.

### Dataset

```jsonc
{
  "year": 2025,
  "currency": { "code": "ILS", "symbol": "₪", "name": "NIS" },
  "usdRate": 3.45,                         // local units per USD, the year's average; drives the USD switch
  "usdRateBasis": "the average of the Bank of Israel's daily rates in 2025",
  "figures": {
    "private_consumption": {
      "label": "Private consumption",
      "value": 990, "unit": "LCU_bn",      // LCU_bn (local currency) | USD_bn | percent | persons_thousands | ...
      "basis": "National accounts, current prices",
      "source": "CBS — National accounts", "url": "https://...",
      "note": "...", "derived": false,
      "period": "2025",
      "tier": "official"                   // official (default) | industry | estimate: shown as a badge in sources
    }
  },
  "caveats": ["..."]
}
```

Each dataset represents one edition. Record a separate observation period for each figure and explain differences in accounting basis. Start a new file for a new edition.

### Canvas

```jsonc
{
  "slug": "israel",
  "title": "...",
  "dataset": "israel-2024",
  "caption": "GDP {gdp}",
  "nodes": [
    { "id": "households", "title": "Households", "icon": "people", "tone": "blue",
      "x": 0, "y": 340, "w": 450, "h": 225,
      "summary": "{employed} people have jobs...",      // on the card
      "body": ["Longer paragraph for the panel"],
      "stats": [{ "label": "Employed", "value": "{employed}" }] }
  ],
  "edges": [
    { "from": "households:right@0.25", "to": "businesses:left@0.25",
      "label": ["spending", "{private_consumption}"],
      "note": "Shown in the panel", "both": false, "bend": 120, "labelAt": 0.5, "labelOffset": [0, 0] }
  ]
}
```

- Placeholders: `{key}` formats a figure. Money (`LCU_bn`, `USD_bn`, `LCU_thousands`, ...) is rendered in the dataset's currency and in USD, and the switch (default local, `?currency=usd` in the URL, remembered per browser) shows one; never hard-code currency amounts in text. `{key:raw}` prints the number.
- Endpoints: `"id"` (side picked automatically), `"id:side"`, or `"id:side@0.3"` (position along that side, 0–1).
- Icons: any [Lucide](https://lucide.dev/icons) name in kebab-case (`landmark`, `graduation-cap`, ...).
- Item cards: `"variant": "item"`, `"group": "<group id>"`, `"value": "{budget_defense}"` (big number) and
  `"share": "budget_defense/budget_total"` (share bar). `{a%b}` in any text prints a share as a percentage.
- Groups: `"groups": [{ "id", "title", "subtitle", "tone", "x", "y", "w", "h", "layout" }]` draw a frame behind item cards,
  appear as "jump to" buttons in the header, and can be edge endpoints (`#group:<id>` links zoom to them).
  `"layout": { "side": "left", "cols": 3, "order": [...] }` lets `scripts/layout_groups.py` place the group and its cards.
- Flow amounts: `"value": "key"` or `["key1","key2"]` (summed, money units), plus `"valueBack"` for two-way edges.
  Use `measure: "flow"` for each amount. Use `kind: "stock"` without an amount for outstanding balances.
  Selecting a box then scales its arrows by amount, badges each flow with its share, and badges neighbours with
  how much of their inflows/outflows involve the selected box. `"reveal": true` edges (e.g. a budget item split
  into wages / purchases / imports) are hidden until an endpoint is selected and are left out of the totals.
- People: `"people": "{emp_manufacturing} employed · {wage_manufacturing}"` adds a people line to a card and its panel.
- `"showFor": "from" | "to" | "both"` on a reveal edge chooses which endpoint's selection shows it (e.g. bank credit
  appears when an industry is selected, not as nine lines when Banks is selected; it is still listed in the Banks panel).
- Ripple effects: `"effects": [{ "label", "value", "note" }]` and `"effectsNote"` add a panel section
  (input-output ratios, multipliers).
- Edges: `"kind": "detail"` draws a dashed connector (sector to its breakdown) instead of a money flow; `label` is optional.
- Tones: `blue` (default), `violet`, `green`, `amber`, `red`, `gray`.

### Lenses

A lens is a second story told over the same map, switched on from a header button (the Israel canvas has one: AI impact).

```jsonc
"lenses": [{
  "id": "ai", "button": "AI impact", "buttonShort": "AI", "icon": "trending-up-down",
  "title": "AI in Israel's economy", "intro": ["..."],
  "highlight": { "nodes": ["households", "industries"], "edges": ["wages"] },   // stay lit; a group lights all its cards
  "overlays": { "i-trade": { "bar": "ai_exposure_trade", "barText": "{ai_exposed_persons_trade} jobs exposed",
                             "stats": [{ "label": "...", "value": "{...}" }], "body": ["..."] } },
  "steps": [{ "id": "in", "title": "Money in", "focus": ["ai-funding", "i-hightech"], "body": ["..."], "stats": [] }],
  "scenario": {
    "title": "What if AI pays off", "label": "Output gain in AI-exposed jobs", "max": 5, "step": 0.25,
    "sectors": [{ "node": "i-trade", "va": "va_trade", "exposure": "ai_exposure_trade", "wagebill": "wagebill_trade" }],
    "incomeTaxRate": ["income_tax_on_wages", "compensation_of_employees_total"],
    "corporateTaxRate": ["corporate_tax", "gross_operating_surplus_and_mixed_income"],
    "importContent": "io_import_content_industry_ict", "domesticValueAdded": "io_domestic_va_share_industry_ict",
    "targets": { "wages": "households", "tax": "government", "profits": "businesses", "imports": "ai-abroad" }
  },
  "method": ["How this is worked out, shown in the panel and in About"]
}]
```

- `"lens": "ai"` on a node or an edge shows it only while that lens is on; lens flows never change the base map's shares.
- Overlays replace a card's summary with a bar and a line of text while the lens is on, and add a section to its panel.
- The slider: extra value added = gain × exposure × the sector's value added; wages follow the sector's wage bill ÷
  value added, the rest is profit; taxes use the two average rates; imports = value added × import content ÷ domestic
  value added. `"overlap": true` shows a sector's chip but leaves it out of the totals (high-tech overlaps other industries).

`research/` holds the raw research notes the dataset was built from.

## License

[MIT](LICENSE). The license covers the code and the configs in this repository. The figures come from the sources linked next to each one, and those sources' own terms apply to the data.

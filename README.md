# Explore Economy

**[ExploreEconomy.com](https://ExploreEconomy.com)** shows how money moves through a country's economy:
between households, businesses, government, banks and the rest of the world, and down into the budget,
industries, trade, household spending and mortgages. Every number is from official open data for one year,
and every figure links to its source.

The first country is **Israel, 2025**:

- [ExploreEconomy.com/israel](https://ExploreEconomy.com/israel): the interactive map of sectors and money flows

### Canvas view

[![Canvas view: sectors of the Israeli economy and the money flowing between them](docs/screenshots/canvas.png)](https://ExploreEconomy.com/israel)

Click any box or flow for details, ripple effects and sources:

[![Canvas view with the Households panel open](docs/screenshots/canvas-panel.png)](https://ExploreEconomy.com/israel#node:households)

## Run it locally

A static [Astro](https://astro.build) site. Everything on the map comes from config files;
every number comes from one open-data dataset for a single reference year.

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```

Controls: drag to pan, trackpad scroll to pan, pinch / ctrl+scroll / mouse wheel to zoom, `+` `-` `0`
and arrow keys when the canvas is focused. Click a box or a flow label for details and sources.
Selections are kept in the URL hash (`#node:households`, `#edge:<id>`, `#group:budget`, `#sources`) so they can be linked.

## How it is organised

```
src/data/datasets/<name>.json   numbers: one file per reference year, every figure with its source URL
src/data/canvases/<slug>.json   layout and text: nodes, edges, labels — served at /<slug>/
src/lib/                        schema (zod), formatting, geometry, loader (build-time)
src/components/Canvas.astro     renders a canvas (nodes, SVG edges, panel contents)
src/scripts/canvas.ts           client-side pan / zoom / selection
```

Each country is one canvas at `/<slug>` (e.g. `/israel`); the home page `/` lists every country as a card with a preview image (`public/previews/<slug>.jpg`); to add a country, add a dataset, a canvas file and a preview image.
Each page has a canonical URL on `https://ExploreEconomy.com` (the `site` in `astro.config.mjs`), Open Graph and
Twitter cards (`public/og/`), schema.org `Dataset` data (`src/lib/seo.ts`), a `sitemap.xml` and `robots.txt`, and a
visually hidden text version of the whole map (`src/components/TextVersion.astro`) for search engines and screen readers.
The build fails on schema errors, unknown node ids, unknown icons and unknown figure keys.

### Dataset

```jsonc
{
  "year": 2024,
  "usdIlsRate": 3.7,                       // used for {key:usd}
  "figures": {
    "private_consumption": {
      "label": "Private consumption",
      "value": 990, "unit": "ILS_bn",      // ILS_bn | USD_bn | percent | persons_thousands | ...
      "basis": "National accounts, current prices",
      "source": "CBS — National accounts", "url": "https://...",
      "note": "...", "derived": false
    }
  },
  "caveats": ["..."]
}
```

Rule: a dataset holds one year only, on one accounting basis. A new year is a new dataset file;
point a canvas at it with `"dataset"`.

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

- Placeholders: `{key}` formats a figure. Money (`ILS_bn`, `USD_bn`, `ILS_thousands`) is rendered in both currencies and the header switch (default NIS, `?currency=usd` in the URL, remembered per browser) shows one; never hard-code `₪`/`$` amounts in text. `{key:raw}` prints the number.
- Endpoints: `"id"` (side picked automatically), `"id:side"`, or `"id:side@0.3"` (position along that side, 0–1).
- Icons: any [Lucide](https://lucide.dev/icons) name in kebab-case (`landmark`, `graduation-cap`, ...).
- Item cards: `"variant": "item"`, `"group": "<group id>"`, `"value": "{budget_defense}"` (big number) and
  `"share": "budget_defense/budget_total"` (share bar). `{a%b}` in any text prints a share as a percentage.
- Groups: `"groups": [{ "id", "title", "subtitle", "tone", "x", "y", "w", "h" }]` draw a frame behind item cards,
  appear as "jump to" buttons in the header, and can be edge endpoints (`#group:<id>` links zoom to them).
- Flow amounts: `"value": "key"` or `["key1","key2"]` (summed, money units), plus `"valueBack"` for two-way edges.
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

`research/` holds the raw research notes the dataset was built from.

## License

[MIT](LICENSE). The license covers the code and the configs in this repository. The figures come from the official sources linked next to each one, and those sources' own terms apply to the data.

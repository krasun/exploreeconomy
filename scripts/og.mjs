// Social preview images (1200×630) for every page, written to public/og/. Two templates in the site's look:
//   headline: eyebrow, title, line of text, optional figure cards (home, section pages, countries, locales)
//   ranking:  eyebrow, title, top five bars (trade partners, suppliers, world trade)
// Guides (guides/<slug>-<topic>) need a build first: they read dist/og/guides.json.
// Run: node scripts/og.mjs            (all)   ·   node scripts/og.mjs israel trade-israel   (by file name)
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { money } from '../src/lib/format.ts';
import { translations } from '../src/lib/languages.ts';

import sharp from 'sharp';
const { chromium } = createRequire(new URL('./video/package.json', import.meta.url))('playwright');
const json = path => JSON.parse(readFileSync(new URL('../src/data/' + path, import.meta.url), 'utf8'));
const font = file => 'data:font/woff2;base64,' + readFileSync(new URL('../node_modules/@fontsource-variable/' + file, import.meta.url)).toString('base64');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const count = n => Math.round(n).toLocaleString('en-US');
const people = m => (m >= 1000 ? (m / 1000).toFixed(2) + 'bn' : m >= 100 ? Math.round(m) + 'm' : m.toFixed(1) + 'm');
const usd = bn => money(bn, '$');
const perPerson = v => '$' + count(v);

// ---------- data ----------
const countries = readdirSync(new URL('../src/data/canvases', import.meta.url)).map(f => {
  const c = json('canvases/' + f);
  const ds = json('datasets/' + c.dataset + '.json');
  const F = ds.figures, g = F.gdp_nominal, p = F.population ?? F.population_mean;
  const gdp = g.unit === 'USD_bn' ? g.value : g.value / ds.usdRate;
  const pop = p.unit === 'persons_thousands' ? p.value / 1000 : p.value; // millions
  return { slug: c.slug, title: c.title, topic: c.tour?.title, year: ds.year, gdp, pop, figures: Object.keys(F).length };
}).sort((a, b) => a.title.localeCompare(b.title));
const name = Object.fromEntries(countries.map(c => [c.slug, c.title]));
const trade = json('trade.json'), supply = json('supply.json');
const years = [...new Set(countries.map(c => c.year))].sort();

// ---------- templates ----------
const css = `
@font-face{font-family:Geist;src:url(${font('geist/files/geist-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
@font-face{font-family:'Geist Mono';src:url(${font('geist-mono/files/geist-mono-latin-wght-normal.woff2')}) format('woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
html{width:1200px;height:630px}
body{width:1200px;height:630px;padding:64px 72px;display:flex;flex-direction:column;background:#fafafa;color:#171717;
  font:28px/1.4 Geist,-apple-system,'Segoe UI','Noto Sans','PingFang SC','Hiragino Sans',Arial,sans-serif;-webkit-font-smoothing:antialiased;
  background-image:linear-gradient(to right,rgba(0,0,0,.035) 1px,transparent 1px),linear-gradient(to bottom,rgba(0,0,0,.035) 1px,transparent 1px);
  background-size:48px 48px;background-position:-1px -1px}
.mono{font-family:'Geist Mono',ui-monospace,Menlo,monospace}
header{display:flex;justify-content:space-between;align-items:center;font-size:22px;color:#4d4d4d}
header b{color:#171717;font-weight:600;letter-spacing:-.01em}
.chip{font-size:18px;border:1px solid #e6e6e6;background:#fff;border-radius:999px;padding:6px 16px;color:#4d4d4d}
main{flex:1;display:flex;flex-direction:column;justify-content:center}
.eyebrow{font-size:20px;letter-spacing:.06em;text-transform:uppercase;color:#8f8f8f;margin-bottom:14px}
h1{font-size:88px;line-height:1.02;font-weight:650;letter-spacing:-.045em}
h1.long{font-size:72px}
p{margin-top:18px;color:#4d4d4d;max-width:940px}
.cards{display:flex;gap:20px;margin-top:40px}
.card{flex:1;background:#fff;border:1px solid #e6e6e6;border-radius:14px;padding:20px 24px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 4px 16px -2px rgba(0,0,0,.06)}
.card small{display:block;font-size:19px;color:#8f8f8f}
.card strong{display:block;font-size:40px;font-weight:600;letter-spacing:-.02em;margin-top:4px}
.bars{display:grid;grid-template-columns:auto 1fr auto;gap:12px 24px;align-items:center;margin-top:30px;font-size:24px}
.bars span{color:#4d4d4d}
.bars i{display:block;height:22px;border-radius:5px;background:#0072f5}
.bars i:not(:first-of-type){opacity:.75}
.bars em{font-style:normal;font-size:22px;text-align:right}
footer{display:flex;justify-content:space-between;font-size:18px;color:#8f8f8f}
[dir=rtl] .eyebrow{letter-spacing:0}
h1.question{font-size:56px;line-height:1.08}
.bars.tight{gap:8px 24px;margin-top:18px;font-size:23px}.bars.tight i{height:18px}
.sub{margin-top:20px;font-size:21px;color:#8f8f8f}
.pills{display:flex;flex-wrap:wrap;gap:14px;margin-top:40px}
.pills span{font-size:30px;background:#fff;border:1px solid #e6e6e6;border-radius:999px;padding:10px 26px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.pills span:first-child{background:#0072f5;border-color:#0072f5;color:#fff}`;

const frame = (o, body) => `<!doctype html><html lang="${o.lang ?? 'en'}" dir="${o.rtl ? 'rtl' : 'ltr'}"><meta charset="utf-8"><style>${css}</style>
<body><header><b>Explore Economies</b>${o.chip ? `<span class="chip mono">${esc(o.chip)}</span>` : ''}</header>
<main>${o.eyebrow ? `<div class="eyebrow mono">${esc(o.eyebrow)}</div>` : ''}<h1${o.question ? ' class="question"' : o.title.length > 18 ? ' class="long"' : ''}>${esc(o.title)}</h1>${body}</main>
<footer class="mono"><span>exploreeconomy.com</span><span>${esc(o.note ?? 'Every figure linked to its source')}</span></footer></body></html>`;

const headline = o => frame(o, `${o.text ? `<p>${esc(o.text)}</p>` : ''}${o.cards ? `<div class="cards">${o.cards.map(([k, v]) =>
  `<div class="card"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('')}</div>` : ''}`);

const ranking = o => {
  const peak = Math.max(...o.rows.map(r => r[1]));
  return frame(o, `<div class="bars">${o.rows.map(([k, v]) =>
    `<span>${esc(k)}</span><i style="width:${(100 * v / peak).toFixed(1)}%"></i><em class="mono">${esc(o.format(v))}</em>`).join('')}</div>`);
};

// ---------- pages ----------
const images = {};
const totalFigures = countries.reduce((s, c) => s + c.figures, 0);
images.home = headline({
  chip: years.join('–'), eyebrow: 'Follow the money', title: 'How money moves through an economy',
  cards: [['Economies', countries.length], ['Figures', count(totalFigures)], ['Trade links', count(Object.values(trade).reduce((s, t) => s + Object.keys(t.flows).length, 0))]],
});
images.compare = headline({
  chip: 'Compare', eyebrow: 'Side by side', title: 'Compare two economies',
  text: 'Output, trade, population and employment for any two countries in the same year, from World Bank indicators.',
});
images.guides = headline({
  chip: 'Guides', eyebrow: `Economy guides · ${countries.length} countries`, title: 'How does each country make money?',
  text: 'Income sources, type of economy, exports and imports, and the government budget, written from the data.',
});
images.methodology = headline({
  chip: 'Methodology', eyebrow: 'Methodology', title: 'How to read the maps',
  text: 'Sources, money flows, currency conversion and the AI scenarios, explained.',
});
const exports = Object.entries(trade).map(([s, t]) => [name[s], Object.values(t.flows).reduce((a, f) => a + (f.X ?? 0), 0)]);
images.network = ranking({
  chip: '2025', eyebrow: `World trade · ${countries.length} economies`, title: 'World trade network',
  rows: exports.sort((a, b) => b[1] - a[1]).slice(0, 5), format: v => usd(v / 1e9), note: 'Goods exports to economies on the site',
});

for (const c of countries) {
  images[c.slug] = headline({
    chip: String(c.year), eyebrow: `Economy · ${c.year}`, title: c.title, text: c.topic ?? 'Sectors and money flows',
    cards: [['GDP', usd(c.gdp)], ['Population', people(c.pop)], ['GDP per person', perPerson(c.gdp * 1000 / c.pop)]],
  });
  const flows = Object.entries(trade[c.slug]?.flows ?? {}).map(([s, f]) => [name[s], (f.X ?? 0) + (f.M ?? 0)]).filter(r => r[0] && r[1] > 0);
  images['trade-' + c.slug] = flows.length
    ? ranking({ chip: '2025', eyebrow: 'Trade partners · goods', title: c.title, rows: flows.sort((a, b) => b[1] - a[1]).slice(0, 5),
        format: v => usd(v / 1e9), note: 'Exports plus imports, US dollars' })
    : headline({ chip: '2025', eyebrow: 'Trade partners · goods', title: c.title, text: 'Goods exports and imports, compared with what partners report.' });
  if (supply[c.slug]) images['supply-' + c.slug] = ranking({
    chip: '2024', eyebrow: 'Suppliers · imported inputs', title: c.title,
    rows: Object.entries(supply[c.slug].flows).map(([s, f]) => [name[s] ?? s, f[0]]).sort((a, b) => b[1] - a[1]).slice(0, 5),
    format: v => money(v / 1000, '€'), note: 'Eurostat FIGARO 2024',
  });
}
for (const [lang, [language, directory, heading]] of Object.entries(translations)) images['locale-' + lang] = headline({
  lang, rtl: ['ar', 'he'].includes(lang), title: heading, text: directory, note: language,
});

// ---------- guides: drawn from dist/og/guides.json, which the build writes from the same data as the guides ----------
const guideData = new URL('../dist/og/guides.json', import.meta.url);
if (existsSync(guideData)) {
  for (const g of JSON.parse(readFileSync(guideData, 'utf8'))) {
    const o = { chip: g.chip, eyebrow: g.eyebrow, title: g.title, question: !g.file.endsWith('-guides'), note: 'Guide · every figure linked to its source' };
    const sub = g.text ? `<div class="sub mono">${esc(g.text)}</div>` : '';
    if (g.rows?.length) {
      const peak = Math.max(...g.rows.map(r => r[1]));
      images['guides/' + g.file] = frame(o, `${sub}<div class="bars tight">${g.rows.slice(0, 4).map(([k, v, label]) =>
        `<span>${esc(k)}</span><i style="width:${(100 * v / peak).toFixed(1)}%"></i><em class="mono">${esc(label)}</em>`).join('')}</div>`);
    } else if (g.pills?.length) {
      images['guides/' + g.file] = frame(o, `<div class="pills">${g.pills.map(p => `<span>${esc(p)}</span>`).join('')}</div>`);
    } else {
      images['guides/' + g.file] = headline({ ...o, cards: g.cards });
    }
  }
} else console.warn('No dist/og/guides.json: run npm run build first to draw the guide images.');

// ---------- render ----------
const only = process.argv.slice(2);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  mkdirSync('public/og/guides', { recursive: true });
  for (const [file, html] of Object.entries(images)) {
    if (only.length && !only.includes(file) && !(only.includes('guides') && file.startsWith('guides/'))) continue;
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    // 256-colour PNG: the flat palette loses nothing visible and the file is about a third of the size
    await sharp(await page.screenshot()).png({ palette: true, quality: 95, effort: 8 }).toFile(`public/og/${file}.png`);
  }
} finally { await browser.close(); }
console.log(`${only.length || Object.keys(images).length} images in public/og/`);
if (!existsSync('public/og/home.png')) process.exitCode = 1;

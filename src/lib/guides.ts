/**
 * Country guides: plain-language answers to the questions people search for ("how does X make money",
 * "what type of economy does X have"), written from each country's data. Nothing here is typed by hand per
 * country: every sentence is a template over the 2024 international series (src/data/history), the country's
 * map (canvas cards and their sourced figures) and the bilateral trade files. A sentence whose figure is
 * missing is left out.
 */
import names from '../data/names.json';
import indicators from '../data/indicators.json';
import { annual, seriesURL } from './annual';
import { canvases, type RenderCanvas, type RenderNode } from './load';
import { money } from './format';
import { trade } from './trade';
import { flows as productFlows, chapter } from './products';

/** The year of the international series the guides compare (the latest with near-complete coverage). */
export const YEAR = '2024';

export type TopicId = 'main-industries' | 'government-spending' | 'how-it-makes-money' | 'economy-type' | 'exports-and-imports' | 'government-budget';
export interface Topic { id: TopicId; short: string; question: (c: Country) => string; blurb: string }

export const topics: Topic[] = [
  { id: 'how-it-makes-money', short: 'How it makes money', question: c => `How does ${c.the} make money?`,
    blurb: 'Income sources: industries, exports, foreign income and remittances.' },
  { id: 'economy-type', short: 'Type of economy', question: c => `What type of economy does ${c.the} have?`,
    blurb: 'Income level, structure, openness and the size of government, with the rule behind each label.' },
  { id: 'exports-and-imports', short: 'Exports and imports', question: c => `What does ${c.the} export and import?`,
    blurb: 'Goods and services sold abroad, what is bought, the main partners and products.' },
  { id: 'government-budget', short: 'Government budget', question: c => `Where does ${c.theGen} government money come from and go?`,
    blurb: 'Revenue, spending, the deficit, debt and taxes.' },
  { id: 'main-industries', short: 'Main industries', question: c => `What are ${c.theGen} main industries?`,
    blurb: 'Compare output, jobs and productivity across sectors over time.' },
  { id: 'government-spending', short: 'Government spending', question: c => `How does ${c.theGen} government spend its money?`,
    blurb: 'Track public spending on health, education and government services.' },
];
export const topicsFor = (c: Country) => topics.filter(t =>
  t.id === 'main-industries' ? hasSeries(c, 'NV.IND.TOTL.CD') :
  t.id === 'government-spending' ? ['NE.CON.GOVT.ZS','SH.XPD.GHED.GD.ZS','SE.XPD.TOTL.GD.ZS'].some(k => hasSeries(c,k)) : true);
function hasSeries(c: Country, key: string) {
  return Object.entries(annual(c.slug).years).some(([year,row]) => year <= YEAR && row[key] != null);
}
export const topic = (id: string) => topics.find(t => t.id === id)!;

const ARTICLE = new Set(['netherlands', 'philippines', 'united-states', 'united-kingdom', 'united-arab-emirates']);

export interface Country {
  slug: string;
  title: string;
  /** "the Netherlands" in a sentence. */
  the: string;
  /** "The Netherlands" at the start of a sentence. */
  The: string;
  /** "the Netherlands’" / "Israel’s". */
  theGen: string;
  demonym: string;
  aliases: string[];
  data: RenderCanvas;
  iso: string;
  row: Record<string, number | null>;
}

const genitive = (s: string) => (s.endsWith('s') ? `${s}’` : `${s}’s`);

export const countries: Country[] = canvases.map(data => {
  const { slug, title } = data.canvas;
  const the = ARTICLE.has(slug) ? `the ${title}` : title;
  const n = (names as Record<string, { demonym: string; aliases: string[] }>)[slug] ?? { demonym: title, aliases: [] };
  const a = annual(slug);
  return {
    slug, title, the, The: the.replace(/^the /, 'The '), theGen: genitive(the), demonym: n.demonym, aliases: n.aliases,
    data, iso: a.iso, row: a.years[YEAR] ?? {},
  };
});
export const getCountry = (slug: string) => countries.find(c => c.slug === slug)!;

/* ---------- numbers ---------- */

export const v = (c: Country, key: string): number | null => {
  const x = c.row[key];
  return typeof x === 'number' && Number.isFinite(x) ? x : null;
};
/** A share of GDP from two current-dollar series. */
export const ofGdp = (c: Country, key: string) => {
  const a = v(c, key), g = v(c, 'NY.GDP.MKTP.CD');
  return a != null && g ? (a / g) * 100 : null;
};
const fmt = (x: number, d = 1) => x.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }).replace(/^-/, '−');
export const pc = (x: number | null, d = 1) => (x == null ? '—' : `${fmt(x, d)}%`);
export const usd = (x: number | null) => (x == null ? '—' : money(x / 1e9, '$'));
export const perPerson = (x: number | null) => (x == null ? '—' : `$${Math.round(x).toLocaleString('en-US')}`);
export const people = (x: number | null) => (x == null ? '—' : x >= 1e6 ? `${fmt(x / 1e6, 1)} million` : Math.round(x).toLocaleString('en-US'));

/** Source link for a World Bank / ILO series value. */
export const src = (c: Country, key: string) => seriesURL(c.iso, key, YEAR);
export const series = (key: string) => indicators[key as keyof typeof indicators];

/** Where a value sits among the economies with data: 1 = highest. */
export function rank(c: Country, get: (c: Country) => number | null) {
  const all = countries.map(x => ({ slug: x.slug, value: get(x) })).filter(x => x.value != null)
    .sort((a, b) => b.value! - a.value!);
  const i = all.findIndex(x => x.slug === c.slug);
  const sorted = all.map(x => x.value!);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
  return i < 0 ? null : { rank: i + 1, of: all.length, median };
}
export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'], m = n % 100;
  return n + (s[(m - 20) % 10] || s[m] || s[0]);
};
/** "4th of 78" */
export const place = (r: ReturnType<typeof rank>) => (r ? `${ordinal(r.rank)} of ${r.of}` : '');

/** Economies closest in GDP per person (log distance): the natural "compare with" set. */
export function peers(c: Country, n = 4): Country[] {
  const me = v(c, 'NY.GDP.PCAP.CD');
  if (me == null) return countries.filter(x => x.slug !== c.slug).slice(0, n);
  return countries.filter(x => x.slug !== c.slug && v(x, 'NY.GDP.PCAP.CD') != null)
    .map(x => ({ x, d: Math.abs(Math.log(v(x, 'NY.GDP.PCAP.CD')! / me)) }))
    .sort((a, b) => a.d - b.d).slice(0, n).map(p => p.x);
}

/* ---------- the map's own figures (national sources, the map's reference year) ---------- */

const fig = (c: Country, key: string) => c.data.dataset.figures[key];
/** A money figure from the map in local-currency billions. */
export function mapMoney(c: Country, key: string): number | undefined {
  const f = fig(c, key);
  if (!f) return undefined;
  if (f.unit === 'LCU_bn') return f.value;
  if (f.unit === 'USD_bn') return f.value * c.data.dataset.usdRate;
  return undefined;
}
export const mapPeriod = (c: Country) => String(c.data.dataset.referencePeriod?.label ?? c.data.dataset.year);

/** General-government revenue, spending, balance and debt from the map, as shares of the map's GDP. */
export function fiscal(c: Country) {
  const gdp = mapMoney(c, 'gdp_nominal');
  const rev = mapMoney(c, 'general_government_total_revenue');
  const exp = mapMoney(c, 'general_government_total_expenditure');
  const lend = fig(c, 'government_net_lending');
  const balance = lend ? (lend.unit === 'percent' ? (lend.value / 100) * (gdp ?? 0) : mapMoney(c, 'government_net_lending')) : undefined;
  const share = (x?: number) => (x != null && gdp ? (x / gdp) * 100 : null);
  const debtPct = fig(c, 'gross_public_debt_pct_gdp')?.value
    ?? (fig(c, 'debt')?.unit === 'percent' ? fig(c, 'debt').value : undefined)
    ?? share(mapMoney(c, 'gross_public_debt')) ?? null;
  return {
    gdp, rev, exp, balance,
    revPct: share(rev), expPct: share(exp), balancePct: share(balance), debtPct,
    keys: { rev: 'general_government_total_revenue', exp: 'general_government_total_expenditure', balance: 'government_net_lending' },
  };
}

/** Cards in the given map groups, in the map's order, that carry a value (lens-only cards excluded). */
export function cards(c: Country, groups: string[], limit = 10): RenderNode[] {
  return c.data.nodes.filter(n => n.group && groups.includes(n.group) && !n.lens && n.valueText).slice(0, limit);
}
export const groupOf = (c: Country, ids: string[]) => c.data.groups.find(g => ids.includes(g.id));
/** The first figure a card's value shows, for its source link. */
export const cardRef = (n: RenderNode) => n.value?.match(/\{([a-z0-9_]+)/)?.[1];

/* ---------- bilateral trade (only the economies on this site) ---------- */

export function partners(c: Country, flow: 'X' | 'M', n = 6) {
  const t = trade[c.slug];
  if (!t) return [];
  const total = Object.values(t.flows).reduce((s, f) => s + (f[flow] ?? 0), 0);
  return Object.entries(t.flows).filter(([, f]) => (f[flow] ?? 0) > 0)
    .sort((a, b) => b[1][flow]! - a[1][flow]!).slice(0, n)
    .map(([slug, f]) => ({ country: getCountry(slug), value: f[flow]!, share: total ? f[flow]! / total : 0 }));
}

/** Goods chapters traded with the other economies on this site, summed over partners (HS 2-digit, 2024). */
export function products(c: Country, n = 6, flow: 'X' | 'M' = 'X') {
  // BACI stores exporter → importer → chapter. Reverse the lookup for purchases.
  const byPartner = flow === 'X' ? Object.values(productFlows[c.slug] ?? {})
    : Object.values(productFlows).flatMap(row => row[c.slug] ? [row[c.slug]] : []);
  const sum = new Map<string, number>();
  for (const chapters of byPartner) for (const [code, value] of Object.entries(chapters)) sum.set(code, (sum.get(code) ?? 0) + value);
  const total = [...sum.values()].reduce((a, b) => a + b, 0);
  return [...sum].sort((a, b) => b[1] - a[1]).slice(0, n).map(([code, value]) => ({ code, name: chapter(code), value, share: total ? value / total : 0 }));
}

/* ---------- structure ---------- */

export function structure(c: Country) {
  const agr = v(c, 'NV.AGR.TOTL.CD'), ind = v(c, 'NV.IND.TOTL.CD'), srv = v(c, 'NV.SRV.TOTL.CD'), mfg = v(c, 'NV.IND.MANF.CD');
  const total = agr != null && ind != null && srv != null ? agr + ind + srv : null;
  const s = (x: number | null) => (x != null && total ? (x / total) * 100 : null);
  return { agr: s(agr), ind: s(ind), srv: s(srv), mfg: s(mfg) };
}
export function exportSplit(c: Country) {
  const all = v(c, 'BX.GSR.GNFS.CD'), services = v(c, 'BX.GSR.NFSV.CD');
  const goods = all != null && services != null ? all - services : null;
  return { all, services, goods, servicesShare: all && services != null ? (services / all) * 100 : null };
}
export function importSplit(c: Country) {
  const all = v(c, 'BM.GSR.GNFS.CD'), services = v(c, 'BM.GSR.NFSV.CD');
  const goods = all != null && services != null ? all - services : null;
  return { all, services, goods, servicesShare: all && services != null ? (services / all) * 100 : null };
}

/* ---------- economy type: labels, each with the rule that produced it ---------- */

/** `adj` labels go before "economy" ("a high-income, service-based economy"); others read as a clause ("has a large government"). */
export interface Trait { label: string; why: string; rule: string; href?: string; adj?: string; clause?: string }

/** World Bank income thresholds for fiscal 2026 (GNI per person, Atlas method, 2024 dollars). */
export const INCOME_THRESHOLDS = { low: 1135, lowerMiddle: 4495, upperMiddle: 13935 };
export const INCOME_URL = 'https://blogs.worldbank.org/en/opendata/world-bank-country-classifications-by-income-level-for-2025-2026';

export function income(c: Country) {
  const gni = v(c, 'gni');
  if (gni == null) return null;
  const t = INCOME_THRESHOLDS;
  return gni > t.upperMiddle ? 'high-income' : gni > t.lowerMiddle ? 'upper-middle-income' : gni > t.low ? 'lower-middle-income' : 'low-income';
}

export function traits(c: Country): Trait[] {
  const out: Trait[] = [];
  const gni = v(c, 'gni');
  const level = income(c);
  if (level && gni != null) out.push({
    label: level, adj: level, href: INCOME_URL,
    why: `GNI per person was ${perPerson(gni)} in ${YEAR}.`,
    rule: `World Bank fiscal-2026 bands: high income above $${INCOME_THRESHOLDS.upperMiddle.toLocaleString('en-US')}, upper-middle above $${INCOME_THRESHOLDS.lowerMiddle.toLocaleString('en-US')}, lower-middle above $${INCOME_THRESHOLDS.low.toLocaleString('en-US')}. The Bank uses its Atlas method; this guide uses current-dollar GNI, so an economy near a boundary can differ from the official list.`,
  });

  const s = structure(c);
  if (s.srv != null && s.agr != null && s.ind != null) {
    const why = `Services ${pc(s.srv)}, industry ${pc(s.ind)} and agriculture ${pc(s.agr)} of value added${s.mfg != null && v(c, 'NV.IND.TOTL.CD') ? `; manufacturing alone ${pc(ofGdp(c, 'NV.IND.MANF.CD'))} of GDP` : ''}.`;
    const rule = 'Service-based: services at least 70% of value added. Industry-heavy: industry (mining, manufacturing, utilities, construction) at least 35%. Farm-reliant: agriculture at least 15%.';
    const label = s.agr >= 15 ? 'farm-reliant' : s.ind >= 35 ? 'industry-heavy' : s.srv >= 70 ? 'service-based' : 'services-led, with a large industrial base';
    out.push({ label, adj: label.replace(/,.*/, ''), why, rule, href: src(c, 'NV.SRV.TOTL.CD') });
  }

  const fuel = v(c, 'TX.VAL.FUEL.ZS.UN'), ores = v(c, 'TX.VAL.MMTL.ZS.UN'), food = v(c, 'TX.VAL.FOOD.ZS.UN'), farm = v(c, 'TX.VAL.AGRI.ZS.UN'), mfgx = v(c, 'TX.VAL.MANF.ZS.UN');
  const rule = 'Share of merchandise exports. Oil and gas exporter: fuels at least 40%. Commodity exporter: fuels plus ores and metals at least 40%. Food exporter: food plus farm raw materials at least 40%. Manufactured-goods exporter: manufactures at least 70%.';
  if (fuel != null && fuel >= 40) out.push({ label: 'oil and gas exporter', clause: 'is an oil and gas exporter', why: `Fuels were ${pc(fuel)} of goods exports.`, rule, href: src(c, 'TX.VAL.FUEL.ZS.UN') });
  else if (fuel != null && ores != null && fuel + ores >= 40) out.push({ label: 'commodity exporter', clause: 'is a commodity exporter', why: `Fuels (${pc(fuel)}) and ores and metals (${pc(ores)}) were ${pc(fuel + ores)} of goods exports.`, rule, href: src(c, 'TX.VAL.MMTL.ZS.UN') });
  else if (food != null && food + (farm ?? 0) >= 40) out.push({ label: 'food exporter', clause: 'is a food exporter', why: `Food and farm raw materials were ${pc(food + (farm ?? 0))} of goods exports.`, rule, href: src(c, 'TX.VAL.FOOD.ZS.UN') });
  else if (mfgx != null && mfgx >= 70) out.push({ label: 'manufactured-goods exporter', clause: 'exports mostly manufactured goods', why: `Manufactures were ${pc(mfgx)} of goods exports.`, rule, href: src(c, 'TX.VAL.MANF.ZS.UN') });

  const x = v(c, 'NE.EXP.GNFS.ZS'), m = v(c, 'NE.IMP.GNFS.ZS');
  if (x != null && m != null) {
    const t = x + m;
    out.push({
      label: t >= 150 ? 'trade hub' : t >= 80 ? 'very open to trade' : t >= 50 ? 'open to trade' : 'mostly domestic',
      clause: t >= 150 ? 'is a trade hub' : t >= 80 ? 'is very open to trade' : t >= 50 ? 'is open to trade' : 'relies mostly on its domestic market',
      why: `Exports (${pc(x)}) plus imports (${pc(m)}) equal ${pc(t, 0)} of GDP, ${place(rank(c, y => (v(y, 'NE.EXP.GNFS.ZS') ?? NaN) + (v(y, 'NE.IMP.GNFS.ZS') ?? NaN) || null))} here.`,
      rule: 'Exports plus imports of goods and services as a share of GDP. Trade hub: 150% or more (re-exports and transit count twice). Very open: 80–150%. Open: 50–80%. Mostly domestic: under 50%.',
      href: src(c, 'NE.EXP.GNFS.ZS'),
    });
  }

  const f = fiscal(c);
  if (f.revPct != null) out.push({
    label: f.revPct >= 45 ? 'large government' : f.revPct >= 30 ? 'mid-sized government' : 'small government',
    clause: `has a ${f.revPct >= 45 ? 'large' : f.revPct >= 30 ? 'mid-sized' : 'small'} government sector`,
    why: `General-government revenue was ${pc(f.revPct)} of GDP in ${mapPeriod(c)}, ${place(rank(c, y => fiscal(y).revPct))} here.`,
    rule: 'Revenue of all levels of government, including social security, as a share of GDP. Large: 45% or more. Mid-sized: 30–45%. Small: under 30%. Oil revenue counts, so some exporters rank high without high taxes.',
    href: `/${c.slug}/read#fig-general_government_total_revenue`,
  });

  const cons = v(c, 'NE.CON.PRVT.ZS'), inv = v(c, 'NE.GDI.FTOT.ZS');
  if (inv != null && inv >= 30) out.push({ label: 'investment-led', adj: 'investment-led', why: `Fixed investment was ${pc(inv)} of GDP.`, rule: 'Gross fixed capital formation at least 30% of GDP.', href: src(c, 'NE.GDI.FTOT.ZS') });
  else if (cons != null && cons >= 60) out.push({ label: 'consumption-driven', adj: 'consumption-driven', why: `Household spending was ${pc(cons)} of GDP.`, rule: 'Household and nonprofit consumption at least 60% of GDP.', href: src(c, 'NE.CON.PRVT.ZS') });

  const rem = ofGdp(c, 'BX.TRF.PWKR.CD.DT');
  if (rem != null && rem >= 5) out.push({ label: 'remittance-supported', clause: 'relies on money sent home by workers abroad', why: `Money sent home by workers abroad equalled ${pc(rem)} of GDP.`, rule: 'Personal remittances received at least 5% of GDP.', href: src(c, 'BX.TRF.PWKR.CD.DT') });

  const net = ofGdp(c, 'NY.GSR.NFCY.CD');
  if (net != null && net <= -5) out.push({ label: 'large foreign ownership', clause: 'pays a large share of its income to foreign owners', why: `Net income paid abroad (profits, interest, wages) was ${pc(-net)} of GDP, so residents keep less than GDP suggests.`, rule: 'Net primary income from abroad at or below −5% of GDP.', href: src(c, 'NY.GSR.NFCY.CD') });
  else if (net != null && net >= 3) out.push({ label: 'earns from foreign assets', clause: 'earns income from foreign assets', why: `Net income from abroad added ${pc(net)} of GDP.`, rule: 'Net primary income from abroad at least 3% of GDP.', href: src(c, 'NY.GSR.NFCY.CD') });

  const tech = v(c, 'TX.VAL.TECH.MF.ZS'), rd = v(c, 'GB.XPD.RSDV.GD.ZS');
  if (tech != null && tech >= 25) out.push({ label: 'high-tech exporter', clause: 'is a high-tech exporter', why: `High-tech products were ${pc(tech)} of manufactured exports${rd != null ? `; research and development ${pc(rd)} of GDP` : ''}.`, rule: 'High-technology exports at least 25% of manufactured exports.', href: src(c, 'TX.VAL.TECH.MF.ZS') });
  return out;
}

/** "The Netherlands is a high-income, service-based economy. It is a trade hub and has a mid-sized government sector." */
export function typeSentence(c: Country) {
  const t = traits(c);
  const list = (xs: string[]) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0];
  const adjs = t.flatMap(x => x.adj ? [x.adj] : []), clauses = t.flatMap(x => x.clause ? [x.clause] : []);
  if (!adjs.length && !clauses.length) return `${c.The} is one of the economies covered on this site.`;
  const head = adjs.length ? `${c.The} is ${/^[aeiou]/.test(adjs[0]) ? 'an' : 'a'} ${adjs.join(', ')} economy.` : '';
  return [head, clauses.length && `${adjs.length ? 'It' : c.The} ${list(clauses)}.`].filter(Boolean).join(' ');
}

/** Breadcrumb + FAQ structured data for a guide page. */
export function guideLd(site: URL | undefined, path: string, crumbs: [string, string][], faq: [string, string][]) {
  const abs = (p: string) => (site ? new URL(p, site).href : p);
  return [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(p) })) },
    ...(faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', url: abs(path),
      mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : []),
  ];
}

/* ---------- chart data ---------- */

import type { Fmt, RankConfig, LineConfig, ScatterConfig } from './charts';

type Row = Record<string, number | null>;
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const share = (row: Row, part: string) => {
  const a = num(row['NV.AGR.TOTL.CD']), i = num(row['NV.IND.TOTL.CD']), s = num(row['NV.SRV.TOTL.CD']), p = num(row[part]);
  return a != null && i != null && s != null && p != null && a + i + s > 0 ? (p / (a + i + s)) * 100 : null;
};
const gdpShare = (row: Row, key: string) => {
  const a = num(row[key]), g = num(row['NY.GDP.MKTP.CD']);
  return a != null && g ? (a / g) * 100 : null;
};

/** Every measure a guide chart can show: a label, a format, a value per year from the annual series. */
export const measures: Record<string, { label: string; fmt: Fmt; year: (row: Row) => number | null; now?: (c: Country) => number | null }> = {
  gdppc: { label: 'GDP per person', fmt: 'usdpp', year: r => num(r['NY.GDP.PCAP.CD']) },
  gdp: { label: 'GDP', fmt: 'usd', year: r => num(r['NY.GDP.MKTP.CD']) },
  ppp: { label: 'GDP per person at purchasing power parity', fmt: 'usdpp', year: r => num(r['NY.GDP.PCAP.PP.CD']) },
  growth: { label: 'Real GDP growth', fmt: 'pct', year: r => num(r['NY.GDP.MKTP.KD.ZG']) },
  inflation: { label: 'Consumer price inflation', fmt: 'pct', year: r => num(r['FP.CPI.TOTL.ZG']) },
  unemployment: { label: 'Unemployment', fmt: 'pct', year: r => num(r['SL.UEM.TOTL.ZS']) },
  population: { label: 'Population', fmt: 'people', year: r => num(r['SP.POP.TOTL']) },
  services: { label: 'Services, % of value added', fmt: 'pct', year: r => share(r, 'NV.SRV.TOTL.CD') },
  industry: { label: 'Industry, % of value added', fmt: 'pct', year: r => share(r, 'NV.IND.TOTL.CD') },
  agriculture: { label: 'Agriculture, % of value added', fmt: 'pct', year: r => share(r, 'NV.AGR.TOTL.CD') },
  manufacturing: { label: 'Manufacturing, % of GDP', fmt: 'pct', year: r => gdpShare(r, 'NV.IND.MANF.CD') },
  exports: { label: 'Exports, % of GDP', fmt: 'pct', year: r => num(r['NE.EXP.GNFS.ZS']) },
  imports: { label: 'Imports, % of GDP', fmt: 'pct', year: r => num(r['NE.IMP.GNFS.ZS']) },
  openness: { label: 'Exports plus imports, % of GDP', fmt: 'pct', year: r => { const x = num(r['NE.EXP.GNFS.ZS']), m = num(r['NE.IMP.GNFS.ZS']); return x != null && m != null ? x + m : null; } },
  services_exports: { label: 'Services, % of exports', fmt: 'pct', year: r => { const a = num(r['BX.GSR.GNFS.CD']), s = num(r['BX.GSR.NFSV.CD']); return a && s != null ? (s / a) * 100 : null; } },
  current: { label: 'Current account, % of GDP', fmt: 'pct', year: r => gdpShare(r, 'BN.CAB.XOKA.CD') },
  remittances: { label: 'Remittances received, % of GDP', fmt: 'pct', year: r => gdpShare(r, 'BX.TRF.PWKR.CD.DT') },
  fdi: { label: 'Foreign direct investment inflows, % of GDP', fmt: 'pct', year: r => gdpShare(r, 'BX.KLT.DINV.CD.WD') },
  netincome: { label: 'Net income from abroad, % of GDP', fmt: 'pct', year: r => gdpShare(r, 'NY.GSR.NFCY.CD') },
  hightech: { label: 'High-tech, % of manufactured exports', fmt: 'pct', year: r => num(r['TX.VAL.TECH.MF.ZS']) },
  tax: { label: 'Tax revenue, % of GDP', fmt: 'pct', year: r => num(r['GC.TAX.TOTL.GD.ZS']) },
  govcons: { label: 'Government consumption, % of GDP', fmt: 'pct', year: r => num(r['NE.CON.GOVT.ZS']) },
  householdcons: { label: 'Household consumption, % of GDP', fmt: 'pct', year: r => num(r['NE.CON.PRVT.ZS']) },
  investment: { label: 'Fixed investment, % of GDP', fmt: 'pct', year: r => num(r['NE.GDI.FTOT.ZS']) },
  rd: { label: 'Research and development, % of GDP', fmt: 'pct', year: r => num(r['GB.XPD.RSDV.GD.ZS']) },
  education: { label: 'Public education spending, % of GDP', fmt: 'pct', year: r => num(r['SE.XPD.TOTL.GD.ZS']) },
  health: { label: 'Public health spending, % of GDP', fmt: 'pct', year: r => num(r['SH.XPD.GHED.GD.ZS']) },
  revenue: { label: 'Government revenue, % of GDP', fmt: 'pct', year: () => null, now: c => fiscal(c).revPct },
  spending: { label: 'Government spending, % of GDP', fmt: 'pct', year: () => null, now: c => fiscal(c).expPct },
  debt: { label: 'Gross public debt, % of GDP', fmt: 'pct', year: () => null, now: c => fiscal(c).debtPct },
};
const nowOf = (c: Country, key: string) => { const m = measures[key]; return m.now ? m.now(c) : m.year(c.row); };
const titles = () => Object.fromEntries(countries.map(x => [x.slug, x.title]));
const options = (keys: string[], ok: (k: string) => boolean) => keys.filter(ok).map(k => [k, measures[k].label] as [string, string]);

/** Ranking chart data: every economy with a value, for each measure. */
export function rankData(c: Country, keys: string[], topic = '') {
  const metrics: RankConfig['metrics'] = {};
  for (const k of keys) {
    if (nowOf(c, k) == null) continue;
    const values = Object.fromEntries(countries.map(x => [x.slug, nowOf(x, k)]).filter(([, v]) => v != null)) as Record<string, number>;
    if (Object.keys(values).length >= 10) metrics[k] = { label: measures[k].label, fmt: measures[k].fmt, values };
  }
  const config: RankConfig = { metrics, names: titles(), highlight: c.slug, peers: peers(c, 4).map(p => p.slug), href: `/{slug}/guides${topic ? '/' + topic : ''}` };
  return { config, options: options(keys, k => k in metrics), first: Object.keys(metrics)[0] };
}

/** Line chart data, 2010 onwards: this economy, its closest peers (for the comparison menu) and an optional pair. */
export function lineData(c: Country, keys: string[], pair?: Record<string, [string, string]>) {
  const a = annual(c.slug);
  const years = Object.keys(a.years).sort();
  const group = [c, ...peers(c, 6)];
  const metrics: LineConfig['metrics'] = {};
  for (const k of keys) {
    const mine = years.map(y => measures[k].year(a.years[y]));
    if (mine.filter(v => v != null).length < 3) continue;
    metrics[k] = { label: measures[k].label, fmt: measures[k].fmt, series: Object.fromEntries(group.map(g => [g.slug, years.map(y => measures[k].year(annual(g.slug).years[y] ?? {}))])) };
  }
  const pairs: LineConfig['pair'] = {};
  for (const [k, [other, label]] of Object.entries(pair ?? {})) if (metrics[k]) pairs[k] = { label, values: years.map(y => measures[other].year(a.years[y])) };
  const config: LineConfig = { years, metrics, names: titles(), highlight: c.slug, pair: pairs };
  const peerOptions: [string, string][] = [['', 'No comparison'], ...group.slice(1).map(p => [p.slug, p.title] as [string, string])];
  return { config, options: options(keys, k => k in metrics), first: Object.keys(metrics)[0], peerOptions };
}

/** Scatter data: GDP per person across, the chosen measure up. */
export function scatterData(c: Country, keys: string[], topic = '') {
  const x = Object.fromEntries(countries.map(p => [p.slug, v(p, 'NY.GDP.PCAP.CD')]).filter(([, val]) => val != null)) as Record<string, number>;
  const metrics: ScatterConfig['metrics'] = {};
  for (const k of keys) {
    const values = Object.fromEntries(countries.map(p => [p.slug, nowOf(p, k)]).filter(([, val]) => val != null)) as Record<string, number>;
    if (values[c.slug] != null && Object.keys(values).length >= 10) metrics[k] = { label: measures[k].label, fmt: measures[k].fmt, values };
  }
  const config: ScatterConfig = { x: { label: 'GDP per person (log scale)', values: x }, metrics, names: titles(), highlight: c.slug, peers: peers(c, 4).map(p => p.slug), href: `/{slug}/guides${topic ? '/' + topic : ''}` };
  return { config, options: options(keys, k => k in metrics), first: Object.keys(metrics)[0] };
}

/** One series 2010 onwards for a stat tile's sparkline. */
export function trend(c: Country, key: string) {
  const a = annual(c.slug);
  return Object.keys(a.years).sort().map(y => measures[key].year(a.years[y]));
}

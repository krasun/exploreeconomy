import type { Dataset, Figure } from './schema';

const group = (n: number, digits = 0) =>
  n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// Retain two significant digits below one percent, even for very small shares.
const precise = (v: number) => v.toLocaleString('en-US', {
  maximumSignificantDigits: Math.abs(v) < 0.1 ? 1 : Math.abs(v) < 1 ? 2 : 8,
});

/** A currency symbol before an amount: "₪612bn", "€1.2T", but "CHF 612bn" for letter codes. */
export const sym = (symbol: string) => (/^[A-Za-z]+$/.test(symbol) ? `${symbol} ` : symbol);

/** Money in billions → "₪612bn" / "₪1.62T" (trillions keep 2 decimals). */
export function money(bn: number, symbol: string) {
  const abs = Math.abs(bn);
  const sign = bn < 0 ? '−' : '';
  const s = sym(symbol);
  if (abs >= 1000) return `${sign}${s}${group(abs / 1000, 2)}T`;
  if (abs >= 100) return `${sign}${s}${group(abs)}bn`;
  if (abs >= 1) return `${sign}${s}${group(abs, 1)}bn`;
  if (abs >= 0.001) return `${sign}${s}${group(abs * 1e3)}m`;
  if (abs >= 0.000001) return `${sign}${s}${group(abs * 1e6)}k`;
  return `${sign}${s}${precise(abs * 1e9)}`;
}

/** What the formatter needs from a dataset to print money. */
export type CurrencyInfo = Pick<Dataset, 'currency' | 'usdRate'>;

export type FormatMode = 'default' | 'usd' | 'raw';

/*
 * Currency: every money amount is emitted in BOTH currencies as a marker
 * "\uE000<local>\uE001<USD>\uE002". toHtml() turns it into two spans and the page shows one of them,
 * depending on the local / USD switch. toText() picks one for plain-text places (aria-labels).
 */
const M0 = '\uE000', M1 = '\uE001', M2 = '\uE002';
const MARK = /\uE000([^\uE001]*)\uE001([^\uE002]*)\uE002/g;
export const both = (local: string, usd: string) => `${M0}${local}${M1}${usd}${M2}`;

/** A local-currency amount in billions, in both currencies. */
export const dualMoney = (bn: number, ds: CurrencyInfo) => both(money(bn, ds.currency.symbol), money(bn / ds.usdRate, '$'));

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toHtml(s: string): string {
  return escapeHtml(s).replace(MARK, (_, local: string, usd: string) =>
    `<span class="cur"><span class="cur-local">${local}</span><span class="cur-usd">${usd}</span></span>`);
}

export function toText(s: string, currency: 'local' | 'usd' = 'local'): string {
  return s.replace(MARK, (_, local: string, usd: string) => (currency === 'local' ? local : usd));
}

export { pct };

/** A single amount in currency units (a wage, a price per m²): cents below 100, whole units above. */
const smallMoney = (v: number) => group(v, Math.abs(v) < 100 && v % 1 ? 2 : 0);

export function formatFigure(fig: Figure, ds: Dataset, mode: FormatMode = 'default'): string {
  const { value, unit } = fig;
  if (mode === 'raw') return String(value);
  const L = sym(ds.currency.symbol);
  switch (unit) {
    // money is always shown in both currencies; the page switch picks one (":usd" is kept for old configs)
    case 'LCU_bn':
      return dualMoney(value, ds);
    case 'USD_bn':
      return dualMoney(value * ds.usdRate, ds);
    case 'percent':
    case 'percent_gdp':
      if (Math.abs(value) < 1) return `${precise(value)}%`;
      {
        // one decimal like the rest of the site (26.4%); whole numbers stay whole (33%) and quarter points keep
        // two decimals, as policy rates are set that way (4.25%)
        const quarter = Math.abs(value * 4 - Math.round(value * 4)) < 1e-9 && Math.round(value * 100) % 10 !== 0;
        const digits = Number.isInteger(value) ? 0 : quarter ? 2 : 1;
        return `${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace(/^-/, '−')}%`;
      }
    case 'persons_thousands':
      return value >= 1000 ? `${group(value / 1000, 2)} million` : `${group(value)}k`;
    case 'persons_millions':
      return `${group(value, 2)} million`;
    case 'LCU_thousands':
      {
        const k = (v: number, s: string) => (v >= 1000 ? `${s}${group(v / 1000, 2)}m` : `${s}${group(v)}k`);
        return both(k(value, L), k(value / ds.usdRate, '$'));
      }
    case 'jobs_per_LCU_million':
      return both(`${group(value, 1)} jobs per ${L}1m`, `${group(value * ds.usdRate, 1)} jobs per $1m`);
    // high-denomination currencies (yen, won): per 1m of local currency would round to 0.1
    case 'jobs_per_LCU_100m':
      return both(`${group(value, 1)} jobs per ${L}100m`, `${group((value * ds.usdRate) / 100, 1)} jobs per $1m`);
    case 'jobs_per_LCU_bn':
      return both(`${group(value, 1)} jobs per ${L}1bn`, `${group((value * ds.usdRate) / 1000, 1)} jobs per $1m`);
    case 'LCU':
      return both(`${L}${smallMoney(value)}`, `$${smallMoney(value / ds.usdRate)}`);
    case 'LCU_per_hour':
      return both(`${L}${smallMoney(value)} an hour`, `$${smallMoney(value / ds.usdRate)} an hour`);
    case 'LCU_per_m2':
      return both(`${L}${smallMoney(value)}/m²`, `$${smallMoney(value / ds.usdRate)}/m²`);
    case 'LCU_per_m2_month':
      return both(`${L}${smallMoney(value)}/m² a month`, `$${smallMoney(value / ds.usdRate)}/m² a month`);
    case 'ratio':
      return `${value < 0 ? '−' : ''}${group(Math.abs(value), 1)}×`;
    // These series use source-year dollars. The map exchange rate can be from another year.
    case 'USD/month':
      return `$${smallMoney(value)}/mo`;
    case 'USD/person':
      return `$${smallMoney(value)}/person`;
    case 'LCU_per_month':
      return both(`${L}${group(value)}/mo`, `$${group(value / ds.usdRate)}/mo`);
    case 'count_thousands':
      return value >= 1000 ? `${group(value / 1000, 2)} million` : `${group(value)}k`;
    case 'count':
      return group(value);
    case 'pp_per_year':
      return `${group(value, 1)} pp a year`;
    case 'years':
      return `${group(value, 1)} years`;
    case 'LCU_per_USD':
      return `${L}${group(value, 2)}`;
    default:
      // free-text units (TWh, children per woman): keep two decimals for small values such as 0.75
      return `${group(value, value % 1 ? (Math.abs(value) < 10 ? 2 : 1) : 0)} ${unit}`;
  }
}

const PLACEHOLDER = /\{([a-z0-9_]+)(?::(usd|raw))?\}/g;
const SHARE = /\{([a-z0-9_]+)%([a-z0-9_]+)\}/g;
/** {amount*percent}: an amount times a percentage figure, e.g. benefits × import content of consumption. */
const PRODUCT = /\{([a-z0-9_]+)\*([a-z0-9_]+)\}/g;

/** part / total as a number between 0 and 1. */
export function ratio(part: string, total: string, ds: Dataset, where: string): number {
  const a = ds.figures[part], b = ds.figures[total];
  if (!a || !b) throw new Error(`[canvas] Unknown figure in share "${part}/${total}" in ${where}`);
  if (a.unit !== b.unit) throw new Error(`[canvas] Share "${part}/${total}" mixes units ${a.unit} and ${b.unit} in ${where}`);
  if (!b.value) throw new Error(`[canvas] Zero denominator "${total}" in ${where}`);
  return a.value / b.value;
}

const pct = (r: number) => Math.abs(r) < 0.01
  ? `${precise(r * 100)}%`
  : `${(r * 100).toLocaleString('en-US', { maximumFractionDigits: Math.abs(r) < 0.1 ? 1 : 0 })}%`;

/** Replace "{key}" / "{key:usd}" with formatted dataset figures. Throws on unknown keys so typos fail the build. */
export function fill(template: string, ds: Dataset, where: string): string {
  return template
    .replace(SHARE, (_, a: string, b: string) => pct(ratio(a, b, ds, where)))
    .replace(PRODUCT, (_, a: string, b: string) => {
      const fa = ds.figures[a], fb = ds.figures[b];
      if (!fa || !fb) throw new Error(`[canvas] Unknown figure in "{${a}*${b}}" in ${where}`);
      if (fb.unit !== 'percent') throw new Error(`[canvas] "{${a}*${b}}": second figure must be a percent (${where})`);
      return formatFigure({ ...fa, value: (fa.value * fb.value) / 100 }, ds);
    })
    .replace(PLACEHOLDER, (_, key: string, mode?: FormatMode) => {
    const fig = ds.figures[key];
    if (!fig) throw new Error(`[canvas] Unknown figure "{${key}}" in ${where}`);
    return formatFigure(fig, ds, mode ?? 'default');
  });
}

/** Figure keys referenced by a template. */
export function refs(template: string): string[] {
  return [
    ...[...template.matchAll(PLACEHOLDER)].map((m) => m[1]),
    ...[...template.matchAll(SHARE)].flatMap((m) => [m[1], m[2]]),
    ...[...template.matchAll(PRODUCT)].flatMap((m) => [m[1], m[2]]),
  ];
}

/** One annual indicator value in its unit: $ amounts, people, $ per person, or a plain number/percentage. */
export function display(v: number | null, unit: string) {
  if (v == null) return '—';
  if (unit === 'USD') return money(v / 1e9, '$');
  if (unit === 'people') return v.toLocaleString('en-US');
  if (unit === 'USD/person') return '$' + Math.round(v).toLocaleString('en-US');
  // a typographic minus, as on the maps (−0.77%, not -0.77%)
  return v.toLocaleString('en-US', {maximumFractionDigits: 2}).replace(/^-/, '−') + (unit.includes('%') ? '%' : '');
}

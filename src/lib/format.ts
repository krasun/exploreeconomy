import type { Dataset, Figure } from './schema';

const group = (n: number, digits = 0) =>
  n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Money in billions → "₪612bn" / "₪1.62T" (trillions keep 2 decimals). */
function money(bn: number, symbol: string) {
  const abs = Math.abs(bn);
  const sign = bn < 0 ? '−' : '';
  if (abs >= 1000) return `${sign}${symbol}${group(abs / 1000, 2)}T`;
  if (abs >= 100) return `${sign}${symbol}${group(abs)}bn`;
  return `${sign}${symbol}${group(abs, 1)}bn`;
}

export type FormatMode = 'default' | 'usd' | 'raw';

/*
 * Currency: every money amount is emitted in BOTH currencies as a marker
 * "\uE000<NIS>\uE001<USD>\uE002". toHtml() turns it into two spans and the page shows one of them,
 * depending on the NIS / USD switch. toText() picks one for plain-text places (aria-labels).
 */
const M0 = '\uE000', M1 = '\uE001', M2 = '\uE002';
const MARK = /\uE000([^\uE001]*)\uE001([^\uE002]*)\uE002/g;
const both = (ils: string, usd: string) => `${M0}${ils}${M1}${usd}${M2}`;

/** An NIS-billion amount in both currencies. */
export const dualMoney = (bn: number, ds: Dataset) => both(money(bn, '₪'), money(bn / ds.usdIlsRate, '$'));

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toHtml(s: string): string {
  return escapeHtml(s).replace(MARK, (_, ils: string, usd: string) =>
    `<span class="cur"><span class="cur-ils">${ils}</span><span class="cur-usd">${usd}</span></span>`);
}

export function toText(s: string, currency: 'ils' | 'usd' = 'ils'): string {
  return s.replace(MARK, (_, ils: string, usd: string) => (currency === 'ils' ? ils : usd));
}

export { pct };

export function formatFigure(fig: Figure, ds: Dataset, mode: FormatMode = 'default'): string {
  const { value, unit } = fig;
  if (mode === 'raw') return String(value);
  switch (unit) {
    // money is always shown in both currencies; the page switch picks one (":usd" is kept for old configs)
    case 'ILS_bn':
      return dualMoney(value, ds);
    case 'USD_bn':
      return dualMoney(value * ds.usdIlsRate, ds);
    case 'percent':
    case 'percent_gdp':
      // keep a second decimal only when the source has one (e.g. a 4.25% policy rate)
      {
      const twoDecimals = Math.abs(value * 4 - Math.round(value * 4)) < 1e-9 && Math.round(value * 100) % 10 !== 0; // quarter points, e.g. a 4.25% rate
      return `${group(value, twoDecimals ? 2 : 1)}%`;
    }
    case 'persons_thousands':
      return value >= 1000 ? `${group(value / 1000, 2)} million` : `${group(value)}k`;
    case 'persons_millions':
      return `${group(value, 2)} million`;
    case 'ILS_thousands':
      {
        const k = (v: number, sym: string) => (v >= 1000 ? `${sym}${group(v / 1000, 2)}m` : `${sym}${group(v)}k`);
        return both(k(value, '₪'), k(value / ds.usdIlsRate, '$'));
      }
    case 'jobs_per_ILS_million':
      return both(`${group(value, 1)} jobs per ₪1m`, `${group(value * ds.usdIlsRate, 1)} jobs per $1m`);
    case 'ratio':
      return `${value < 0 ? '−' : ''}${group(Math.abs(value), 1)}×`;
    case 'ILS_per_month':
      return both(`₪${group(value)}/mo`, `$${group(value / ds.usdIlsRate)}/mo`);
    case 'count_thousands':
      return value >= 1000 ? `${group(value / 1000, 2)} million` : `${group(value)}k`;
    case 'count':
      return group(value);
    case 'pp_per_year':
      return `${group(value, 1)} pp a year`;
    case 'years':
      return `${group(value, 1)} years`;
    case 'ILS_per_USD':
      return `₪${group(value, 2)}`;
    default:
      return `${group(value, value % 1 ? 1 : 0)} ${unit}`;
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
  return a.value / b.value;
}

const pct = (r: number) => `${(r * 100).toFixed(r < 0.1 ? 1 : 0)}%`;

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

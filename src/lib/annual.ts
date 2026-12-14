import indicators from '../data/indicators.json';
import { money } from './format';
export const metrics = Object.entries(indicators);
export type Annual = { iso: string; years: Record<string, Record<string, number | null>> };
const files = import.meta.glob<Annual>('../data/history/*.json', { eager: true, import: 'default' });
export const annual = (slug: string) => files[`../data/history/${slug}.json`];
export function display(v: number | null, unit: string) {
  if (v == null) return '—';
  if (unit === 'USD') return money(v / 1e9, '$');
  if (unit === 'people') return v.toLocaleString('en-US');
  if (unit === 'USD/person') return '$' + Math.round(v).toLocaleString('en-US');
  return v.toLocaleString('en-US', {maximumFractionDigits: 2}) + '%';
}
export const seriesURL = (iso: string, code: string, year: string) =>
  `https://api.worldbank.org/v2/country/${iso}/indicator/${code}?date=${year}&format=json`;

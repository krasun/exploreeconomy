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
  return v.toLocaleString('en-US', {maximumFractionDigits: 2}) + (unit.includes('%') ? '%' : '');
}
const imf:Record<string,string> = {'NY.GDP.MKTP.CD':'NGDPD','SP.POP.TOTL':'LP','NY.GDP.PCAP.CD':'NGDPDPC','NY.GDP.MKTP.KD.ZG':'NGDP_RPCH','SL.UEM.TOTL.ZS':'LUR'};
export function seriesURL(iso:string,code:string,year:string) {
  if (iso==='TWN' && imf[code]) return 'https://www.imf.org/external/datamapper/api/v1/'+imf[code]+'/TWN';
  if (code==='gni') code='NY.GNP.MKTP.CD';
  if (!code.includes('.')) return indicators[code as keyof typeof indicators].url;
  return 'https://data.worldbank.org/indicator/'+code+'?locations='+iso+'&start='+year+'&end='+year;
}

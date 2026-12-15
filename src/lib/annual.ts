import regions from '../data/regions.json';
import indicators from '../data/indicators.json';
import { display } from './format';
export { display };
export const metrics = Object.entries(indicators);
export type Annual = { iso: string; years: Record<string, Record<string, number | null>> };
const files = import.meta.glob<Annual>('../data/history/*.json', { eager: true, import: 'default' });
export const annual = (slug: string) => files[`../data/history/${slug}.json`];
const imf:Record<string,string> = {'NY.GDP.MKTP.CD':'NGDPD','SP.POP.TOTL':'LP','NY.GDP.PCAP.CD':'NGDPDPC','NY.GDP.MKTP.KD.ZG':'NGDP_RPCH','SL.UEM.TOTL.ZS':'LUR'};
export function seriesURL(iso:string,code:string,_year:string) {
  if (iso==='TWN' && imf[code]) return 'https://www.imf.org/external/datamapper/api/v1/'+imf[code]+'/TWN';
  if(code==='wealth')return 'https://wid.world/bulk_download/WID_data_'+regions[iso as keyof typeof regions]+'.csv';
  if (code==='gni') code='NY.GNP.MKTP.CD';
  return indicators[code as keyof typeof indicators].url;
}

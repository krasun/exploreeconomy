import raw from '../data/trade.json';
import { money } from './format';
interface Reporter {
  code: number|null;
  partnerSources?: Record<string,string>;
  sources: { M:string; X:string };
  flows: Record<string,{ M:number|null; X:number|null }>;
}
export const trade: Record<string, Reporter> = raw;
export const dollars = (v: number|null) => v == null ? 'Unavailable' : money(v / 1e9, '$');
export function source(from:string,to:string,flow:'M'|'X') {
  if (trade[from].code===null) return trade[from].partnerSources?.[to] ?? trade[from].sources[flow];
  if (trade[to].code===null) return undefined;
  const url = new URL(trade[from].sources[flow]);
  url.searchParams.set('partnerCode', String(trade[to].code));
  url.searchParams.set('flowCode',flow);
  return url.href;
}

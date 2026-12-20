import type { Language } from './guideWords';

export function amount(n: number, lang: Language) {
  return n.toLocaleString(lang, {
    style: 'currency',
    currency: 'USD',
    notation: Math.abs(n) >= 1e6 ? 'compact' : 'standard',
    maximumFractionDigits: Math.abs(n) >= 1e6 ? 1 : 0,
  });
}

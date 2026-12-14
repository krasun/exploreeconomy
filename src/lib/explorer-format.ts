/** English compact amounts in the site's own style: $58.04k, $4.53T, $1.2bn (Intl gives $58.04K, $1.2B). */
const enCompact = (s: string) => s.replace(/(\d)K\b/, '$1k').replace(/(\d)M\b/, '$1m').replace(/(\d)B\b/, '$1bn');

export const formatExplorer = (v: number | null, i: number, lang: string) => {
  if (v == null) return '—';
  const en = lang.startsWith('en');
  if (i === 0) return en && Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })} million` : v.toLocaleString(lang);
  if ([1, 2, 3, 10, 11, 21, 22, 23].includes(i)) {
    const s = v.toLocaleString(lang, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
    return en ? enCompact(s) : s;
  }
  return (v / 100).toLocaleString(lang, { style: 'percent', maximumFractionDigits: 2 });
};

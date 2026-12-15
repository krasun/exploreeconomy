/**
 * What each guide's social image shows, computed from the same data as the guide. scripts/og.mjs reads this file
 * from dist/ after a build and draws public/og/guides/<slug>-<topic>.png from it.
 */
import type { APIRoute } from 'astro';
import { countries, topics, v, pc, usd, perPerson, rank, place, structure, traits, fiscal, mapPeriod, partners, cards, groupOf, cardRef, mapMoney, YEAR } from '../../lib/guides';
import { money } from '../../lib/format';

type Image = { file: string; eyebrow: string; title: string; chip: string; text?: string; rows?: [string, number, string][]; cards?: [string, string][]; pills?: string[] };

export const GET: APIRoute = () => {
  const images: Image[] = [];
  for (const c of countries) {
    const s = structure(c), f = fiscal(c), ds = c.data.dataset;
    const dollars = (bn: number) => money(bn / ds.usdRate, '$');
    const cardRows = (groups: string[]) => {
      const g = groupOf(c, groups);
      const rows = g ? cards(c, [g.id], 12).map(n => [n.title, cardRef(n) ? mapMoney(c, cardRef(n)!) : undefined] as const) : [];
      return rows.length >= 3 && rows.every(r => r[1] != null && r[1] >= 0)
        ? [...rows].sort((a, b) => b[1]! - a[1]!).slice(0, 5).map(([t, a]) => [t, a!, dollars(a!)] as [string, number, string]) : undefined;
    };
    const sectorRows = s.srv != null ? ([['Services', s.srv], ['Industry', s.ind!], ['Manufacturing', s.mfg ?? 0], ['Agriculture', s.agr!]] as [string, number][])
      .filter(r => r[1] > 0).map(([t, x]) => [t, x, pc(x)] as [string, number, string]) : undefined;
    const pcRank = rank(c, y => v(y, 'NY.GDP.PCAP.CD'));
    const base = { chip: String(YEAR) };

    images.push({ ...base, file: `${c.slug}-guides`, eyebrow: `${c.demonym} economy · key facts`, title: c.title,
      cards: ([
        ['GDP per person', v(c, 'NY.GDP.PCAP.CD') != null ? perPerson(v(c, 'NY.GDP.PCAP.CD')) : null, place(pcRank)],
        ['GDP', v(c, 'NY.GDP.MKTP.CD') != null ? usd(v(c, 'NY.GDP.MKTP.CD')) : null, place(rank(c, y => v(y, 'NY.GDP.MKTP.CD')))],
        ['Real growth', v(c, 'NY.GDP.MKTP.KD.ZG') != null ? pc(v(c, 'NY.GDP.MKTP.KD.ZG')) : null, ''],
      ] as [string, string | null, string][]).filter(r => r[1]).map(([k, val, r]) => [r ? `${k} · ${r}` : k, val!]) });

    const t = Object.fromEntries(topics.map(x => [x.id, x.question(c)]));
    images.push({ ...base, file: `${c.slug}-how-it-makes-money`, eyebrow: `${c.title} · income sources`, title: t['how-it-makes-money'],
      rows: cardRows(['industries']) ?? sectorRows,
      chip: cardRows(['industries']) ? mapPeriod(c) : String(YEAR),
      text: cardRows(['industries']) ? 'Largest industries by value added' : 'Share of value added' });

    images.push({ ...base, file: `${c.slug}-economy-type`, eyebrow: `${c.title} · type of economy`, title: t['economy-type'],
      pills: traits(c).map(x => x.label).slice(0, 6) });

    const buyers = partners(c, 'X', 5);
    images.push({ ...base, file: `${c.slug}-exports-and-imports`, eyebrow: `${c.title} · trade`, title: t['exports-and-imports'],
      rows: buyers.length >= 3 ? buyers.map(p => [p.country.title, p.value, usd(p.value)]) : cardRows(['exports']),
      chip: buyers.length >= 3 ? '2025' : mapPeriod(c),
      text: buyers.length >= 3 ? 'Largest buyers of its goods on this site' : 'Exports' });

    const budget = cardRows(['budget']);
    images.push({ ...base, file: `${c.slug}-government-budget`, eyebrow: `${c.title} · public finances`, title: t['government-budget'],
      chip: mapPeriod(c), rows: budget, text: budget ? 'Largest spending areas' : undefined,
      cards: budget ? undefined : ([['Revenue', f.revPct], ['Spending', f.expPct], ['Debt', f.debtPct]] as [string, number | null][])
        .filter(r => r[1] != null).map(([k, x]) => [`${k}, % of GDP`, pc(x)]) });
  }
  return new Response(JSON.stringify(images), { headers: { 'Content-Type': 'application/json' } });
};

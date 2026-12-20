import { annual, seriesURL } from './annual';
import { translations } from './languages';
import { fiscal, YEAR, type Country, type TopicId } from './guides';
import { guideWords, type Language } from './guideWords';
import regions from '../data/regions.json';

export function countryName(c: Country, lang: Language) {
  return lang === 'en'
    ? c.title
    : new Intl.DisplayNames(lang, { type: 'region' }).of(regions[c.iso as keyof typeof regions])!;
}
export function amount(n: number, lang: Language) {
  return n.toLocaleString(lang, {
    style: 'currency',
    currency: 'USD',
    notation: Math.abs(n) >= 1e6 ? 'compact' : 'standard',
    maximumFractionDigits: Math.abs(n) >= 1e6 ? 1 : 0,
  });
}
export function report(c: Country, lang: Language, topic?: TopicId) {
  const w = guideWords(lang);
  const labels = lang === 'en' ? [] : translations[lang].slice(6);
  const data = annual(c.slug).years;
  const years = Object.keys(data)
    .filter((y) => y <= YEAR)
    .sort();
  const pct = (value: number) => (value / 100).toLocaleString(lang, { style: 'percent', maximumFractionDigits: 2 });
  const series = (label: string, key: string, format = (n: number) => pct(n)) => {
    const values = years.map((year) => ({ year, value: data[year][key] })).filter((r) => r.value != null);
    return {
      label,
      href: seriesURL(c.iso, key, YEAR),
      points: values.map(({ year, value }) => ({ year, text: format(value!), value: value! })),
    };
  };
  const usd = (n: number) => amount(n, lang);
  type Row = ReturnType<typeof series>;
  const groups: { title: string; rows: Row[]; link?: TopicId }[] = [];
  function group(title: string, rows: Row[], link?: TopicId) {
    const available = rows.filter((r) => r.points.length);
    if (available.length) groups.push({ title, rows: available, link });
  }
  const sectors = ['SRV', 'IND', 'AGR'].map((code, i) => ({ code, label: [w.srv, w.ind, w.agr][i] }));
  const output = sectors.map(({ label, code }) => series(label, `NV.${code}.TOTL.CD`, usd));
  const jobs = sectors.map(({ label, code }) => series(label, `SL.${code}.EMPL.ZS`));
  const f = fiscal(c);
  function national(label: string, key: string, value: number | null | undefined): Row {
    const fig = c.data.dataset.figures[key];
    return {
      label,
      href: `/${c.slug}/read#fig-${key}`,
      points:
        fig && value != null ? [{ year: String(fig.period ?? c.data.dataset.year), value, text: pct(value) }] : [],
    };
  }
  switch (topic) {
    case 'main-industries':
      group(w.sectors, [...output, series(w.mfg, 'NV.IND.MANF.CD', usd)], 'how-it-makes-money');
      group(w.jobs, jobs, 'economy-type');
      group(
        w.productivity,
        sectors.map(({ label, code }) => series(label, `NV.${code}.EMPL.KD`, usd)),
        'exports-and-imports',
      );
      break;
    case 'government-spending':
      group(
        w.share,
        [
          series(w.health, 'SH.XPD.GHED.GD.ZS'),
          series(w.edu, 'SE.XPD.TOTL.GD.ZS'),
          series(w.consumption, 'NE.CON.GOVT.ZS'),
        ],
        'government-budget',
      );
      group(w.costs, [
        series(w.pay, 'GC.XPN.COMP.ZS'),
        series(w.purchases, 'GC.XPN.GSRV.ZS'),
        series(w.transfers, 'GC.XPN.TRFT.ZS'),
        series(w.interest, 'GC.XPN.INTP.ZS'),
      ]);
      break;
    case 'government-budget':
      group(
        w.share,
        [
          national(w.revenue, f.keys.rev, f.revPct),
          national(w['government-spending'], f.keys.exp, f.expPct),
          national(w.balance, f.keys.balance, f.balancePct),
          national(
            w.debt,
            ['gross_public_debt_pct_gdp', 'debt', 'gross_public_debt'].find((k) => c.data.dataset.figures[k]) ?? '',
            f.debtPct,
          ),
        ],
        'government-spending',
      );
      group(w.trend + ' · ' + w.share, [series(w.taxes, 'GC.TAX.TOTL.GD.ZS'), series(w.consumption, 'NE.CON.GOVT.ZS')]);
      break;
    case 'exports-and-imports':
      group(
        w.purchases,
        [series(w.exports, 'BX.GSR.GNFS.CD', usd), series(w.imports, 'BM.GSR.GNFS.CD', usd)],
        'how-it-makes-money',
      );
      group(w.srv, [series(labels[10], 'BX.GSR.NFSV.CD', usd), series(labels[11], 'BM.GSR.NFSV.CD', usd)]);
      break;
    case 'how-it-makes-money':
      group(w.sectors, output, 'main-industries');
      group(
        w['how-it-makes-money'],
        [
          series(w.exports, 'BX.GSR.GNFS.CD', usd),
          series(w.primary, 'BX.GSR.FCTY.CD', usd),
          series(w.remittances, 'BX.TRF.PWKR.CD.DT', usd),
        ],
        'exports-and-imports',
      );
      group(w.facts, [series(labels[2], 'NY.GDP.PCAP.CD', usd), series(labels[9], 'labour')], 'economy-type');
      break;
    case 'economy-type':
      group(
        w.facts,
        [series(labels[3], 'gni', usd), series(labels[2], 'NY.GDP.PCAP.CD', usd), series(labels[9], 'labour')],
        'how-it-makes-money',
      );
      group(w.jobs, jobs, 'main-industries');
      group(
        w.share,
        [
          series(w.exports, 'NE.EXP.GNFS.ZS'),
          series(w.imports, 'NE.IMP.GNFS.ZS'),
          series(w.consumption, 'NE.CON.GOVT.ZS'),
        ],
        'exports-and-imports',
      );
      break;
    default:
      group(
        w.facts,
        [
          series(labels[1], 'NY.GDP.MKTP.CD', usd),
          series(labels[2], 'NY.GDP.PCAP.CD', usd),
          series(labels[0], 'SP.POP.TOTL', (n) => n.toLocaleString(lang)),
          series(labels[4], 'NY.GDP.MKTP.KD.ZG'),
          series(labels[5], 'FP.CPI.TOTL.ZG'),
          series(labels[6], 'SL.UEM.TOTL.ZS'),
        ],
        'how-it-makes-money',
      );
  }
  const latest = groups
    .flatMap((g) => g.rows)
    .slice(0, 2)
    .map((r) => {
      const p = r.points.at(-1)!;
      return `${r.label} ${p.text} (${p.year})`;
    });
  // Compare all three sectors in a common year, even if one series ends earlier.
  const common = years.filter((y) => sectors.every((s) => data[y][`NV.${s.code}.TOTL.CD`] != null)).at(-1);
  if (common && topic === 'main-industries') {
    const sorted = sectors
      .map((s) => ({ ...s, value: data[common][`NV.${s.code}.TOTL.CD`]! }))
      .sort((a, b) => b.value - a.value);
    const total = sorted.reduce((sum, s) => sum + s.value, 0);
    if (total > 0)
      latest.splice(0, 2, `${w.dominant} (${common}) — ${sorted[0].label} · ${pct((sorted[0].value / total) * 100)}`);
  }
  const summary = latest.join(' · ');
  const shares = topic === 'government-spending' || topic === 'government-budget';
  return { groups, summary: shares ? w.share + ' · ' + summary : summary };
}

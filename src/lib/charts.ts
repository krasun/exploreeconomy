/**
 * Guide charts as SVG strings. Pure functions with no DOM, so the build renders the first frame into the page
 * (readable without JavaScript) and src/scripts/guide-charts.ts re-renders the same chart at the reader's width
 * and on every control change. Palette: one blue for the economy the page is about, grays for everything else.
 */

export const BLUE = '#0072f5';
export const PEER = '#737373';
export const OTHER = '#d4d4d4';
export const INK = '#171717';
export const AXIS = '#666666';
export const GRID = '#ececec';
/** Parts of a whole, in order: the blue, then a gray ramp (the site's palette has no other hues). */
export const PARTS = ['#0072f5', '#404040', '#8a8a8a', '#c4c4c4', '#e3e3e3'];

export type Fmt = 'pct' | 'usd' | 'usdpp' | 'people' | 'pp';

export function format(v: number | null | undefined, f: Fmt): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const minus = (s: string) => s.replace(/^-/, '−');
  const n = (x: number, d: number) => x.toLocaleString('en-US', { maximumFractionDigits: d });
  switch (f) {
    case 'pct': return minus(`${n(v, Math.abs(v) < 10 ? 1 : 0)}%`);
    case 'pp': return minus(`${n(v, 1)} pp`);
    case 'usdpp': return minus(`$${n(Math.round(v), 0)}`);
    case 'people': return v >= 1e9 ? `${n(v / 1e9, 2)}bn` : v >= 1e6 ? `${n(v / 1e6, 1)}m` : n(v, 0);
    case 'usd': {
      const a = Math.abs(v), s = v < 0 ? '−' : '';
      return a >= 1e12 ? `${s}$${n(a / 1e12, 2)}T` : a >= 1e9 ? `${s}$${n(a / 1e9, a >= 1e11 ? 0 : 1)}bn` : `${s}$${n(a / 1e6, 0)}m`;
    }
  }
}
/** Axis ticks: short. */
function tick(v: number, f: Fmt) {
  if (f === 'usd') { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e12 ? `$${+(a / 1e12).toFixed(1)}T` : a >= 1e9 ? `$${Math.round(a / 1e9)}bn` : `$${Math.round(a / 1e6)}m`); }
  if (f === 'usdpp') return v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v}`;
  if (f === 'people') return v >= 1e6 ? `${Math.round(v / 1e6)}m` : String(v);
  return format(v, f === 'pp' ? 'pp' : 'pct').replace(/\.0%/, '%');
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Tooltip payload: value first, then label lines. Read with textContent on the client. */
const tip = (value: string, ...lines: string[]) => esc(JSON.stringify([value, ...lines]));

function niceTicks(min: number, max: number, count = 4) {
  if (min === max) { max = min + 1; }
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)!;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toPrecision(12));
  return out;
}
/** Bar path with a 4px (or smaller) rounded data end and a square baseline end. */
function bar(x: number, y0: number, w: number, y1: number) {
  const up = y1 < y0, h = Math.abs(y1 - y0), r = Math.min(4, w / 2, h);
  if (h < 0.5) return '';
  return up
    ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
    : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}

/* ---------- ranking: every economy as a column, this one in blue ---------- */

export interface RankConfig {
  metrics: Record<string, { label: string; fmt: Fmt; values: Record<string, number> }>;
  names: Record<string, string>;
  highlight: string;
  peers: string[];
  /** link pattern, "{slug}" replaced */
  href: string;
}
export function rankChart(cfg: RankConfig, state: { metric: string }, width = 640): string {
  const m = cfg.metrics[state.metric];
  const rows = Object.entries(m.values).sort((a, b) => b[1] - a[1]);
  const H = 230, top = 30, bottom = 22, left = 4, right = 4;
  const plotW = width - left - right, slot = plotW / rows.length;
  const vals = rows.map(r => r[1]);
  const min = Math.min(0, ...vals), max = Math.max(0, ...vals);
  const y = (v: number) => top + (H - top - bottom) * (1 - (v - min) / (max - min || 1));
  const median = vals[Math.floor(vals.length / 2)];
  const gap = slot >= 6 ? 2 : 1, bw = Math.max(1.5, slot - gap);
  const me = rows.findIndex(r => r[0] === cfg.highlight);
  let marks = '';
  rows.forEach(([slug, v], i) => {
    const x = left + i * slot;
    const color = slug === cfg.highlight ? BLUE : cfg.peers.includes(slug) ? PEER : OTHER;
    marks += `<a href="${esc(cfg.href.replace('{slug}', slug))}" data-tip="${tip(format(v, m.fmt), `${i + 1}. ${cfg.names[slug]}`, m.label)}" aria-label="${esc(`${i + 1}. ${cfg.names[slug]}: ${format(v, m.fmt)}`)}">`
      + `<rect x="${x}" y="${top - 10}" width="${slot}" height="${H - top + 10}" fill="transparent"/>`
      + `<path d="${bar(x + gap / 2, y(0), bw, y(v))}" fill="${color}"/></a>`;
  });
  const meX = left + me * slot + slot / 2;
  const meV = rows[me]?.[1];
  const anchor = meX < width * 0.2 ? 'start' : meX > width * 0.8 ? 'end' : 'middle';
  const my0 = y(median);
  let ly = Math.min(y(meV), y(0)) - 8;
  if (Math.abs(ly - (my0 - 5)) < 16) ly = Math.min(ly, my0 - 22);
  const label = me >= 0 ? `<text x="${meX}" y="${ly}" text-anchor="${anchor}" class="c-strong">${esc(cfg.names[cfg.highlight])} ${esc(format(meV, m.fmt))}</text>` : '';
  const my = y(median);
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="${esc(`${m.label}: ${cfg.names[cfg.highlight]} ranks ${me + 1} of ${rows.length}`)}">`
    + `<line x1="${left}" x2="${width - right}" y1="${y(0)}" y2="${y(0)}" stroke="${GRID}"/>`
    + marks
    + `<line x1="${left}" x2="${width - right}" y1="${my}" y2="${my}" stroke="${AXIS}" stroke-width="1.5" stroke-dasharray="6 4" pointer-events="none"/>`
    + `<text x="${width - right}" y="${my - 5}" text-anchor="end" class="c-axis">Median ${esc(format(median, m.fmt))}</text>`
    + label
    + `<text x="${left}" y="${H - 5}" class="c-axis">Highest</text><text x="${width - right}" y="${H - 5}" text-anchor="end" class="c-axis">Lowest · ${rows.length} economies</text>`
    + `</svg>`;
}

/* ---------- line: 2010–2025, this economy and an optional comparison ---------- */

export interface LineConfig {
  years: string[];
  metrics: Record<string, { label: string; fmt: Fmt; series: Record<string, (number | null)[]> }>;
  names: Record<string, string>;
  highlight: string;
  /** Second line of the same economy (e.g. imports beside exports), keyed by metric. */
  pair?: Record<string, { label: string; values: (number | null)[] }>;
}
export function lineChart(cfg: LineConfig, state: { metric: string; peer?: string }, width = 640): string {
  const m = cfg.metrics[state.metric];
  const H = 250, top = 16, bottom = 26, left = 52, right = 92;
  const lines: { name: string; values: (number | null)[]; color: string; main: boolean }[] = [
    { name: cfg.names[cfg.highlight], values: m.series[cfg.highlight] ?? [], color: BLUE, main: true },
  ];
  const pair = cfg.pair?.[state.metric];
  if (pair) lines.push({ name: pair.label, values: pair.values, color: INK, main: false });
  if (state.peer && m.series[state.peer]) lines.push({ name: cfg.names[state.peer], values: m.series[state.peer], color: PEER, main: false });
  const all = lines.flatMap(l => l.values).filter((v): v is number => v != null);
  if (!all.length) return `<svg viewBox="0 0 ${width} 60" width="${width}" height="60"><text x="0" y="30" class="c-axis">No observations for this series.</text></svg>`;
  const ticks = niceTicks(Math.min(m.fmt === 'usdpp' || m.fmt === 'usd' || m.fmt === 'people' ? 0 : Math.min(0, ...all), ...all), Math.max(...all));
  const lo = ticks[0], hi = ticks.at(-1)!;
  const n = cfg.years.length;
  const x = (i: number) => left + (width - left - right) * (i / (n - 1));
  const y = (v: number) => top + (H - top - bottom) * (1 - (v - lo) / (hi - lo || 1));
  let grid = '';
  for (const t of ticks) grid += `<line x1="${left}" x2="${width - right}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? '#c9c9c9' : GRID}"/><text x="${left - 8}" y="${y(t) + 4}" text-anchor="end" class="c-axis">${esc(tick(t, m.fmt))}</text>`;
  const every = width < 420 ? 5 : width < 560 ? 3 : 2;
  cfg.years.forEach((yr, i) => { if (i % every === 0 || i === n - 1) grid += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="c-axis">${yr}</text>`; });
  let paths = '', ends = '';
  const used: number[] = [];
  for (const l of [...lines].reverse()) {
    let d = '', pen = false;
    l.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
    paths += `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="${l.main ? 2.5 : 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const last = l.values.map((v, i) => [v, i] as const).filter(([v]) => v != null).at(-1);
    if (last) {
      let ly = y(last[0]!);
      while (used.some(u => Math.abs(u - ly) < 14)) ly += 14;
      used.push(ly);
      ends += `<circle cx="${x(last[1])}" cy="${y(last[0]!)}" r="4" fill="${l.color}" stroke="#fff" stroke-width="2"/>`
        + `<text x="${x(last[1]) + 9}" y="${ly + 4}" class="${l.main ? 'c-strong' : 'c-axis'}">${esc(format(last[0], m.fmt))}</text>`;
    }
  }
  const data = esc(JSON.stringify({ years: cfg.years, fmt: m.fmt, left, right, top, bottom, H, lo, hi, lines: lines.map(l => ({ name: l.name, color: l.color, values: l.values })) }));
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" data-line="${data}" aria-label="${esc(`${m.label}, ${cfg.years[0]}–${cfg.years.at(-1)}: ${lines.map(l => l.name).join(', ')}`)}">`
    + grid + paths + ends + `<g class="c-cross"></g><rect x="${left}" y="${top}" width="${width - left - right}" height="${H - top - bottom}" fill="transparent" class="c-hit"/></svg>`;
}

/* ---------- scatter: GDP per person (log) against another measure, every economy a dot ---------- */

export interface ScatterConfig {
  x: { label: string; values: Record<string, number> };
  metrics: Record<string, { label: string; fmt: Fmt; values: Record<string, number> }>;
  names: Record<string, string>;
  highlight: string;
  peers: string[];
  href: string;
}
export function scatterChart(cfg: ScatterConfig, state: { metric: string }, width = 640): string {
  const m = cfg.metrics[state.metric];
  const H = Math.round(Math.min(380, Math.max(280, width * 0.6))), top = 14, bottom = 34, left = 48, right = 14;
  const pts = Object.keys(m.values).filter(s => cfg.x.values[s] > 0).map(s => ({ s, xv: cfg.x.values[s], yv: m.values[s] }));
  const xs = pts.map(p => Math.log10(p.xv));
  const x0 = Math.floor(Math.min(...xs) * 2) / 2, x1 = Math.ceil(Math.max(...xs) * 2) / 2;
  const ticks = niceTicks(Math.min(0, ...pts.map(p => p.yv)), Math.max(...pts.map(p => p.yv)));
  const lo = ticks[0], hi = ticks.at(-1)!;
  const X = (v: number) => left + (width - left - right) * ((Math.log10(v) - x0) / (x1 - x0 || 1));
  const Y = (v: number) => top + (H - top - bottom) * (1 - (v - lo) / (hi - lo || 1));
  let grid = '';
  for (const t of ticks) grid += `<line x1="${left}" x2="${width - right}" y1="${Y(t)}" y2="${Y(t)}" stroke="${GRID}"/><text x="${left - 8}" y="${Y(t) + 4}" text-anchor="end" class="c-axis">${esc(tick(t, m.fmt))}</text>`;
  for (const v of [1000, 2000, 5000, 10000, 20000, 50000, 100000]) {
    const lv = Math.log10(v);
    if (lv < x0 || lv > x1) continue;
    if (width < 420 && [2000, 20000].includes(v)) continue;
    grid += `<line x1="${X(v)}" x2="${X(v)}" y1="${top}" y2="${H - bottom}" stroke="${GRID}"/><text x="${X(v)}" y="${H - bottom + 16}" text-anchor="middle" class="c-axis">${tick(v, 'usdpp')}</text>`;
  }
  grid += `<text x="${width - right}" y="${H - 4}" text-anchor="end" class="c-axis">${esc(cfg.x.label)} →</text>`;
  const order = [...pts].sort((a, b) => (a.s === cfg.highlight ? 1 : 0) - (b.s === cfg.highlight ? 1 : 0) || (cfg.peers.includes(a.s) ? 1 : 0) - (cfg.peers.includes(b.s) ? 1 : 0));
  let dots = '', labels = '';
  for (const p of order) {
    const me = p.s === cfg.highlight, peer = cfg.peers.includes(p.s);
    const cx = X(p.xv), cy = Y(p.yv);
    dots += `<a href="${esc(cfg.href.replace('{slug}', p.s))}" data-tip="${tip(format(p.yv, m.fmt), cfg.names[p.s], `${cfg.x.label}: ${format(p.xv, 'usdpp')}`)}" aria-label="${esc(`${cfg.names[p.s]}: ${format(p.yv, m.fmt)}`)}">`
      + `<circle cx="${cx}" cy="${cy}" r="12" fill="transparent"/><circle cx="${cx}" cy="${cy}" r="${me ? 6 : 4.5}" fill="${me ? BLUE : peer ? PEER : OTHER}" stroke="#fff" stroke-width="2"/></a>`;
    if (me || peer) {
      const end = cx > width - 120;
      labels += `<text x="${cx + (end ? -10 : 10)}" y="${cy + 4}" text-anchor="${end ? 'end' : 'start'}" class="${me ? 'c-strong' : 'c-axis'}" pointer-events="none">${esc(cfg.names[p.s])}</text>`;
    }
  }
  return `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img" aria-label="${esc(`${m.label} against ${cfg.x.label} for ${pts.length} economies`)}">${grid}${dots}${labels}</svg>`;
}

/* ---------- sparkline for a stat tile ---------- */

export function sparkline(values: (number | null)[], width = 120, height = 32): string {
  const vs = values.filter((v): v is number => v != null);
  if (vs.length < 2) return '';
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const x = (i: number) => 3 + (width - 6) * (i / (values.length - 1));
  const y = (v: number) => 3 + (height - 6) * (1 - (v - lo) / (hi - lo || 1));
  let d = '', pen = false;
  values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
  const last = values.map((v, i) => [v, i] as const).filter(([v]) => v != null).at(-1)!;
  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true"><path d="${d}" fill="none" stroke="#a3a3a3" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${x(last[1])}" cy="${y(last[0]!)}" r="3" fill="${BLUE}"/></svg>`;
}

export const renderers = { rank: rankChart, line: lineChart, scatter: scatterChart } as const;
export type ChartKind = keyof typeof renderers;

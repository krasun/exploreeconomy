import { canvasSchema, datasetSchema, type Canvas, type CanvasGroup, type CanvasNode, type Dataset, type Figure } from './schema';
import { anchor, bounds, curve, pointAt, type BoxItem, type Point } from './geometry';
import { fill, formatFigure, pct, ratio, refs } from './format';

const canvasFiles = import.meta.glob<{ default: unknown }>('../data/canvases/*.json', { eager: true });
const datasetFiles = import.meta.glob<{ default: unknown }>('../data/datasets/*.json', { eager: true });

const baseName = (path: string) => path.split('/').pop()!.replace(/\.json$/, '');

function parseOrThrow<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: unknown[] } } }, value: unknown, file: string): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new Error(`[canvas] Invalid ${file}:\n${JSON.stringify(r.error.issues, null, 2)}`);
  return r.data;
}

export const datasets: Record<string, Dataset> = Object.fromEntries(
  Object.entries(datasetFiles).map(([p, m]) => [baseName(p), parseOrThrow(datasetSchema, m.default, p)]),
);

const SIZE = { sector: { w: 470, h: 220 }, item: { w: 300, h: 196 } } as const;

export interface RenderEdge {
  id: string;
  from: string;
  to: string;
  kind: 'flow' | 'detail';
  d: string;
  tone: string;
  both: boolean;
  lines: string[];
  note?: string;
  label?: Point;
  refs: string[];
  reveal: boolean;
  showFor?: 'both' | 'from' | 'to';
  /** NIS bn, from → to. */
  amount?: number;
  /** NIS bn, to → from (two-way edges). */
  amountBack?: number;
}

/** One money flow seen from a node: which edge, the other side, how much and its share of the node's total. */
export interface FlowShare { edge: string; other: string; amount: number; share: number }

/** What to show when a node is selected: its flows with shares, and how much each neighbour depends on it. */
export interface Impact {
  out: FlowShare[];
  in: FlowShare[];
  totalOut: number;
  totalIn: number;
  /** neighbour id → share of the neighbour's inflows that come from the selected node */
  dependsOn: { node: string; amount: number; share: number }[];
  /** neighbour id → share of the neighbour's outflows that go to the selected node */
  feeds: { node: string; amount: number; share: number }[];
}

export interface RenderNode extends Omit<CanvasNode, 'w' | 'h'> {
  w: number;
  h: number;
  summaryText: string;
  valueText?: string;
  peopleText?: string;
  shareRatio?: number;
  shareText?: string;
  shareOf?: string;
  bodyText: string[];
  statsText: { label: string; value: string }[];
  effectsText: { label: string; value: string; note?: string }[];
  effectsNoteText?: string;
  refs: string[];
  incoming: RenderEdge[];
  outgoing: RenderEdge[];
  groupTitle?: string;
  impact: Impact;
}

export interface RenderGroup extends CanvasGroup { members: string[] }

export interface SourceRow extends Figure { key: string; name: string; formatted: string }

export interface RenderCanvas {
  canvas: Canvas;
  dataset: Dataset;
  caption?: string;
  groups: RenderGroup[];
  nodes: RenderNode[];
  edges: RenderEdge[];
  bounds: { x: number; y: number; w: number; h: number };
  sources: SourceRow[];
}

function resolve(canvas: Canvas, file: string): RenderCanvas {
  const ds = datasets[canvas.dataset];
  if (!ds) throw new Error(`[canvas] ${file}: dataset "${canvas.dataset}" not found in src/data/datasets`);

  const sized = canvas.nodes.map((n) => ({ ...n, w: n.w ?? SIZE[n.variant].w, h: n.h ?? SIZE[n.variant].h }));
  const boxes = new Map<string, BoxItem>();
  for (const b of [...sized, ...canvas.groups]) {
    if (boxes.has(b.id)) throw new Error(`[canvas] ${file}: duplicate id "${b.id}" (nodes and groups share one namespace)`);
    boxes.set(b.id, b);
  }
  const groupById = new Map(canvas.groups.map((g) => [g.id, g]));
  const nodeById = new Map(sized.map((n) => [n.id, n]));
  const toneOf = (id: string) => nodeById.get(id)?.tone ?? groupById.get(id)?.tone ?? 'blue';

  const amountOf = (keys: string | string[] | undefined, where: string): number | undefined => {
    if (!keys) return undefined;
    return (Array.isArray(keys) ? keys : [keys]).reduce((sum, k) => {
      const f = ds.figures[k];
      if (!f) throw new Error(`[canvas] Unknown figure "${k}" in value of ${where}`);
      if (f.unit === 'ILS_bn') return sum + f.value;
      if (f.unit === 'USD_bn') return sum + f.value * ds.usdIlsRate;
      throw new Error(`[canvas] value "${k}" in ${where} must be money (ILS_bn/USD_bn), got ${f.unit}`);
    }, 0);
  };

  const edges: RenderEdge[] = canvas.edges.map((e, i) => {
    const a = anchor(e.from, e.to, boxes);
    const b = anchor(e.to, e.from, boxes);
    const c = curve(a, b, e.bend);
    const lines = Array.isArray(e.label) ? e.label : [e.label];
    const where = `${file} edge ${a.node}→${b.node}`;
    const p = pointAt(c, e.labelAt);
    const fromTone = toneOf(a.node), toTone = toneOf(b.node);
    return {
      id: e.id ?? `${a.node}--${b.node}-${i}`,
      from: a.node,
      to: b.node,
      kind: e.kind,
      d: c.d,
      tone: e.tone ?? (e.kind === 'detail' ? 'gray' : fromTone !== 'blue' ? fromTone : toTone),
      both: e.both,
      lines: lines.map((l) => fill(l, ds, where)),
      note: e.note ? fill(e.note, ds, where) : undefined,
      label: lines.length ? { x: p.x + e.labelOffset[0], y: p.y + e.labelOffset[1] } : undefined,
      refs: [...lines, e.note ?? ''].flatMap(refs).concat([e.value ?? [], e.valueBack ?? []].flat()),
      reveal: e.reveal,
      showFor: e.showFor,
      amount: amountOf(e.value, where),
      amountBack: amountOf(e.valueBack, where),
    };
  });

  /* ---------- flow shares ---------- */
  // Directed money flows. Revealed (detail-split) edges are excluded from the totals so the same money is not counted twice.
  type Directed = { edge: RenderEdge; from: string; to: string; amount: number };
  const directed: Directed[] = edges.flatMap((e) => [
    ...(e.amount !== undefined ? [{ edge: e, from: e.from, to: e.to, amount: e.amount }] : []),
    ...(e.amountBack !== undefined ? [{ edge: e, from: e.to, to: e.from, amount: e.amountBack }] : []),
  ]);
  const base = directed.filter((d) => !d.edge.reveal);
  const sum = (xs: Directed[]) => xs.reduce((a, d) => a + d.amount, 0);
  const totalIn = (id: string) => sum(base.filter((d) => d.to === id));
  const totalOut = (id: string) => sum(base.filter((d) => d.from === id));

  /** `own` = the node's own total (e.g. a budget item's size), used as denominator so shares match the card. */
  function impactOf(id: string, own?: number): Impact {
    // A node whose own flows are all "reveal" edges (e.g. a budget item) is measured against those.
    const mine = directed.filter((d) => d.from === id || d.to === id);
    const useReveal = mine.length > 0 && mine.every((d) => d.edge.reveal);
    const pool = useReveal ? mine : mine.filter((d) => !d.edge.reveal);
    const outs = pool.filter((d) => d.from === id), ins = pool.filter((d) => d.to === id);
    const tOut = Math.max(sum(outs), own ?? 0), tIn = sum(ins);
    const share = (xs: Directed[], t: number, side: 'to' | 'from') =>
      xs.map((d) => ({ edge: d.edge.id, other: d[side], amount: d.amount, share: t ? d.amount / t : 0 }))
        .sort((a, b) => b.amount - a.amount);
    const agg = (xs: Directed[], side: 'to' | 'from', total: (n: string) => number) => {
      const m = new Map<string, number>();
      for (const d of xs) m.set(d[side], (m.get(d[side]) ?? 0) + d.amount);
      return [...m].map(([node, amount]) => ({ node, amount, share: total(node) ? amount / total(node) : 0 }))
        .filter((x) => x.share > 0).sort((a, b) => b.share - a.share);
    };
    return {
      out: share(outs, tOut, 'to'),
      in: share(ins, tIn, 'from'),
      totalOut: tOut,
      totalIn: tIn,
      dependsOn: agg(outs, 'to', totalIn),
      feeds: agg(ins, 'from', totalOut),
    };
  }

  const nodes: RenderNode[] = sized.map((n) => {
    const where = `${file} node ${n.id}`;
    if (n.group && !groupById.has(n.group)) throw new Error(`[canvas] ${where}: unknown group "${n.group}"`);
    const [part, total] = n.share?.split('/') ?? [];
    const r = n.share ? ratio(part, total, ds, where) : undefined;
    const texts = [n.summary, n.value ?? '', n.people ?? '', ...n.body, ...n.stats.map((s) => s.value),
      ...n.effects.flatMap((e) => [e.value, e.note ?? '']), n.effectsNote ?? ''];
    return {
      ...n,
      summaryText: fill(n.summary, ds, where),
      valueText: n.value ? fill(n.value, ds, where) : undefined,
      peopleText: n.people ? fill(n.people, ds, where) : undefined,
      shareRatio: r,
      shareText: r === undefined ? undefined : pct(r),
      shareOf: total ? (ds.figures[total].label ?? total) : undefined,
      bodyText: n.body.map((t) => fill(t, ds, where)),
      statsText: n.stats.map((s) => ({ label: s.label, value: fill(s.value, ds, where) })),
      effectsText: n.effects.map((e) => ({ label: e.label, value: fill(e.value, ds, where), note: e.note ? fill(e.note, ds, where) : undefined })),
      effectsNoteText: n.effectsNote ? fill(n.effectsNote, ds, where) : undefined,
      refs: [...texts.flatMap(refs), ...(n.share ? [part, total] : [])],
      incoming: edges.filter((e) => e.kind === 'flow' && !e.reveal && (e.to === n.id || (e.both && e.from === n.id))),
      outgoing: edges.filter((e) => e.kind === 'flow' && !e.reveal && (e.from === n.id || (e.both && e.to === n.id))),
      groupTitle: n.group ? groupById.get(n.group)!.title : undefined,
      impact: impactOf(n.id, amountOf(n.flowsOf, where)),
    };
  });

  const used = new Set([...nodes.flatMap((n) => n.refs), ...edges.flatMap((e) => e.refs)]);
  const sources: SourceRow[] = Object.entries(ds.figures)
    .filter(([k]) => used.has(k))
    .map(([key, f]) => ({
      ...f,
      key,
      name: f.label ?? key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
      formatted: formatFigure(f, ds),
    }));

  const pad = 40;
  const labelBoxes: Point[] = edges.flatMap((e) => e.label ? [
    { x: e.label.x - 120, y: e.label.y - 30 },
    { x: e.label.x + 120, y: e.label.y + 30 },
  ] : []);
  const b = bounds([...sized, ...canvas.groups], labelBoxes);
  return {
    canvas,
    dataset: ds,
    caption: canvas.caption ? fill(canvas.caption, ds, `${file} caption`) : undefined,
    groups: canvas.groups.map((g) => ({ ...g, members: sized.filter((n) => n.group === g.id).map((n) => n.id) })),
    nodes,
    edges,
    bounds: { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 },
    sources,
  };
}

export const canvases: RenderCanvas[] = Object.entries(canvasFiles)
  .map(([p, m]) => resolve(parseOrThrow(canvasSchema, m.default, p), p))
  .sort((a, b) => a.canvas.slug.localeCompare(b.canvas.slug));

export const getCanvas = (slug: string) => canvases.find((c) => c.canvas.slug === slug);

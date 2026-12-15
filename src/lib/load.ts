import { canvasSchema, datasetSchema, type Canvas, type CanvasGroup, type CanvasNode, type Dataset, type Figure, type Lens } from './schema';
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
  kind: 'flow' | 'detail' | 'stock';
  d: string;
  tone: string;
  both: boolean;
  lines: string[];
  note?: string;
  label?: Point;
  refs: string[];
  reveal: boolean;
  showFor?: 'both' | 'from' | 'to';
  /** Local currency, bn, from → to. */
  amount?: number;
  /** Local currency, bn, to → from (two-way edges). */
  amountBack?: number;
  /** Shown only while this lens is on. */
  lens?: string;
  /** Lenses that keep this flow lit. */
  inLens: string[];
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
  /** Lenses that keep this card lit. */
  inLens: string[];
}

type Stat = { label: string; value: string; note?: string };

/** Numbers the what-if slider needs on the client (local currency bn and plain ratios). */
export interface ScenarioPayload {
  max: number;
  step: number;
  sectors: { node: string; va: number; exposure: number; wageShare: number; overlap: boolean }[];
  incomeTaxRate: number;
  corporateTaxRate: number;
  coverage: number;
  importsPerVa: number;
  targets: { wages: string; tax: string; profits: string; imports: string };
  currency: { code: string; symbol: string; name: string };
  usdRate: number;
}

export interface RenderLens {
  id: string;
  button: string;
  buttonShort?: string;
  icon?: string;
  title: string;
  intro: string[];
  post?: { title: string; url: string };
  overlays: Record<string, { barRatio?: number; barText?: string; stats: Stat[]; body: string[] }>;
  steps: { id: string; title: string; focus: string[]; body: string[]; stats: Stat[] }[];
  scenario?: { title: string; label: string; body: string[]; note?: string; payload: ScenarioPayload };
  method: string[];
  refs: string[];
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
  lenses: RenderLens[];
}

export function resolve(canvas: Canvas, file: string, ds: Dataset = datasets[canvas.dataset]): RenderCanvas {
  if (!ds) throw new Error(`[canvas] ${file}: dataset "${canvas.dataset}" not found in src/data/datasets`);

  const sized = canvas.nodes.map((n) => ({ ...n, w: n.w ?? SIZE[n.variant].w, h: n.h ?? SIZE[n.variant].h }));
  const boxes = new Map<string, BoxItem>();
  for (const b of [...sized, ...canvas.groups]) {
    if (boxes.has(b.id)) throw new Error(`[canvas] ${file}: duplicate id "${b.id}" (nodes and groups share one namespace)`);
    boxes.set(b.id, b);
  }
  const groupById = new Map(canvas.groups.map((g) => [g.id, g]));
  const nodeById = new Map(sized.map((n) => [n.id, n]));
  const toneOf = (id: string) => nodeById.get(id)?.tone ?? groupById.get(id)?.tone ?? 'accent';

  const amountOf = (keys: string | string[] | undefined, where: string): number | undefined => {
    if (!keys) return undefined;
    return (Array.isArray(keys) ? keys : [keys]).reduce((sum, k) => {
      const f = ds.figures[k];
      if (!f) throw new Error(`[canvas] Unknown figure "${k}" in value of ${where}`);
      if (f.measure === 'stock' || f.measure === 'balance') throw new Error(`[canvas] Stock or balance "${k}" cannot be an annual flow in ${where}`);
      if (f.value < 0) throw new Error(`[canvas] Negative directed amount "${k}" in ${where}`);
      if (f.unit === 'LCU_bn') return sum + f.value;
      if (f.unit === 'USD_bn') return sum + f.value * ds.usdRate;
      throw new Error(`[canvas] value "${k}" in ${where} must be money (LCU_bn/USD_bn), got ${f.unit}`);
    }, 0);
  };

  const edges: RenderEdge[] = canvas.edges.map((e, i) => {
    const a = anchor(e.from, e.to, boxes);
    const b = anchor(e.to, e.from, boxes);
    const c = curve(a, b, e.bend);
    const lines = Array.isArray(e.label) ? e.label : [e.label];
    const where = `${file} edge ${a.node}→${b.node}`;
    if (e.kind !== 'flow' && (e.value || e.valueBack)) throw new Error(`[canvas] Non-flow amount in ${where}`);
    if (e.valueBack && !e.both) throw new Error(`[canvas] Reverse amount without two-way arrow in ${where}`);
    const p = pointAt(c, e.labelAt);
    const fromTone = toneOf(a.node), toTone = toneOf(b.node);
    return {
      id: e.id ?? `${a.node}--${b.node}-${i}`,
      from: a.node,
      to: b.node,
      kind: e.kind,
      d: c.d,
      tone: e.tone ?? (e.kind !== 'flow' ? 'faint' : fromTone !== 'accent' ? fromTone : toTone),
      both: e.both,
      lines: lines.map((l) => fill(l, ds, where)),
      note: e.note ? fill(e.note, ds, where) : undefined,
      label: lines.length ? { x: p.x + e.labelOffset[0], y: p.y + e.labelOffset[1] } : undefined,
      refs: [...lines, e.note ?? ''].flatMap(refs).concat([e.value ?? [], e.valueBack ?? []].flat()),
      reveal: e.reveal,
      showFor: e.showFor,
      amount: amountOf(e.value, where),
      amountBack: amountOf(e.valueBack, where),
      lens: e.lens,
      inLens: [],
    };
  });

  if (new Set(edges.map((e) => e.id)).size !== edges.length) throw new Error(`[canvas] Duplicate edge id in ${file}`);

  /* ---------- flow shares ---------- */
  // Directed money flows. Revealed (detail-split) edges are excluded from the totals so the same money is not counted twice.
  type Directed = { edge: RenderEdge; from: string; to: string; amount: number };
  const directed: Directed[] = edges.flatMap((e) => [
    ...(e.amount !== undefined ? [{ edge: e, from: e.from, to: e.to, amount: e.amount }] : []),
    ...(e.amountBack !== undefined ? [{ edge: e, from: e.to, to: e.from, amount: e.amountBack }] : []),
  ]);
  // lens-only flows tell a separate story: they never change the shares of the base map
  const base = directed.filter((d) => !d.edge.reveal && !d.edge.lens);
  const sum = (xs: Directed[]) => xs.reduce((a, d) => a + d.amount, 0);
  const totalIn = (id: string) => sum(base.filter((d) => d.to === id));
  const totalOut = (id: string) => sum(base.filter((d) => d.from === id));

  /** `own` = the node's own total (e.g. a budget item's size), used as denominator so shares match the card. */
  function impactOf(id: string, own?: number): Impact {
    // A node whose own flows are all "reveal" edges (e.g. a budget item) is measured against those.
    const isLensNode = !!nodeById.get(id)?.lens;
    const mine = directed.filter((d) => (d.from === id || d.to === id) && (isLensNode || !d.edge.lens));
    const useReveal = mine.length > 0 && mine.every((d) => d.edge.reveal || d.edge.lens);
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
      inLens: [],
    };
  });

  /* ---------- lenses ---------- */
  // Reuse each card's sourced text so the walkthrough and map stay in sync.
  function guide(id: string, title: string, ids: string[], intro: string): Lens {
    const steps = ids.map(key => {
      const n = nodeById.get(key);
      if (!n) throw new Error(`[canvas] Missing guide card ${key} in ${file}`);
      return { id: key, title: n.title, focus: [key], body: [n.summary, ...n.body.slice(0, 1)],
        stats: n.value ? [{ label: n.title, value: n.value }] : n.stats.slice(0, 2) };
    });
    const links = edges.filter(e => !e.reveal && !e.lens && (ids.includes(e.from) || ids.includes(e.to)));
    return { id, title, button: title, icon: 'compass', intro: [intro], steps, method: [], overlays: {},
      highlight: { nodes: ids, edges: links.map(e => e.id) } };
  }
  const guides: Lens[] = [];
  if (canvas.tour) guides.push(guide('tour', canvas.tour.title, canvas.tour.nodes, `Explore ${canvas.title} in three stops. Choose a step to find its card on the map.`));
  for (const [id, title, group, anchor, intro] of [
    Object.hasOwn(ds.figures,'detail_wealth')
      ? ['housing', 'Household finances', 'mortgages', 'households', 'Compare the household indicators available here. Check the reference year and whether each measure covers people, households or adults.']
      : ['housing', 'Homes and borrowing', 'mortgages', 'households', 'Start with household finances, then examine occupancy and lending. Check whether the unit is people, households or homes.'],
    ['trade', 'Exports and imports', 'exports', 'rest-of-world', 'Follow sales abroad and purchases from overseas. Goods and services use different statistical definitions.'],
  ]) {
    const parts = sized.filter(n => n.group === group && !n.lens).slice(0, 3);
    if (id === 'trade') parts.push(...sized.filter(n => n.group === 'imports' && !n.lens).slice(0, 2));
    if (parts.length && nodeById.has(anchor)) guides.push(guide(id, title, [anchor, ...parts.map(n => n.id)], intro));
  }
  const lenses = [...canvas.lenses, ...guides].map((l) => resolveLens(l, file, ds, nodes, edges, groupById));
  for (const n of [...canvas.nodes]) if (n.lens && !lenses.some((l) => l.id === n.lens)) throw new Error(`[canvas] ${file} node ${n.id}: unknown lens "${n.lens}"`);
  for (const e of edges) if (e.lens && !lenses.some((l) => l.id === e.lens)) throw new Error(`[canvas] ${file} edge ${e.id}: unknown lens "${e.lens}"`);

  const used = new Set([...nodes.flatMap((n) => n.refs), ...edges.flatMap((e) => e.refs), ...lenses.flatMap((l) => l.refs)]);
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
    lenses,
  };
}

/** Fill a lens's texts, mark the cards and flows it lights up, and precompute the slider's numbers. */
function resolveLens(l: Lens, file: string, ds: Dataset, nodes: RenderNode[], edges: RenderEdge[],
  groupById: Map<string, CanvasGroup>): RenderLens {
  const where = `${file} lens ${l.id}`;
  const nodeIds = new Set(nodes.map((n) => n.id));
  const edgeIds = new Set(edges.map((e) => e.id));
  const refsOut: string[] = [];
  const f = (t: string) => { refsOut.push(...refs(t)); return fill(t, ds, where); };
  const stats = (xs: { label: string; value: string; note?: string }[]) =>
    xs.map((s) => ({ label: s.label, value: f(s.value), note: s.note ? f(s.note) : undefined }));
  const figure = (k: string) => {
    const fig = ds.figures[k];
    if (!fig) throw new Error(`[canvas] Unknown figure "${k}" in ${where}`);
    refsOut.push(k);
    return fig;
  };
  const bn = (k: string) => {
    const fig = figure(k);
    if (fig.unit === 'LCU_bn') return fig.value;
    if (fig.unit === 'USD_bn') return fig.value * ds.usdRate;
    throw new Error(`[canvas] ${where}: "${k}" must be money, got ${fig.unit}`);
  };
  const percent = (k: string) => {
    const fig = figure(k);
    if (fig.unit !== 'percent') throw new Error(`[canvas] ${where}: "${k}" must be a percent, got ${fig.unit}`);
    return fig.value / 100;
  };
  const positive = (key: string, value: number) => {
    if (value <= 0) throw new Error(`[canvas] ${where}: expected positive "${key}"`);
    return value;
  };
  const rate = ([a, b]: [string, string]) => bn(a) / positive(b, bn(b));
  const checkNode = (id: string, what: string) => {
    if (!nodeIds.has(id) && !groupById.has(id)) throw new Error(`[canvas] ${where}: unknown node or group "${id}" in ${what}`);
  };

  // lit cards and flows: listed ids, all members of listed groups, and the lens's own cards and flows
  for (const id of l.highlight.nodes) checkNode(id, 'highlight');
  const lit = new Set(l.highlight.nodes.flatMap((id) => groupById.has(id) ? nodes.filter((n) => n.group === id).map((n) => n.id) : [id]));
  for (const n of nodes) if (lit.has(n.id) || n.lens === l.id) n.inLens.push(l.id);
  for (const id of l.highlight.edges) if (!edgeIds.has(id)) throw new Error(`[canvas] ${where}: unknown edge "${id}" in highlight`);
  for (const e of edges) if (l.highlight.edges.includes(e.id) || e.lens === l.id) e.inLens.push(l.id);

  const overlays = Object.fromEntries(Object.entries(l.overlays).map(([id, o]) => {
    checkNode(id, 'overlays');
    return [id, {
      barRatio: o.bar ? percent(o.bar) : undefined,
      barText: o.barText ? f(o.barText) : undefined,
      stats: stats(o.stats),
      body: o.body.map(f),
    }];
  }));

  const steps = l.steps.map((s) => {
    s.focus.forEach((id) => checkNode(id, `step ${s.id}`));
    return { id: s.id, title: s.title, focus: s.focus, body: s.body.map(f), stats: stats(s.stats) };
  });

  let scenario: RenderLens['scenario'];
  if (l.scenario) {
    const sc = l.scenario;
    for (const t of Object.values(sc.targets)) checkNode(t, 'scenario targets');
    const sectors = sc.sectors.map((s) => {
      checkNode(s.node, 'scenario sectors');
      const va = positive(s.va, bn(s.va));
      const exposure = percent(s.exposure);
      const wages = bn(s.wagebill);
      if (exposure < 0 || exposure > 1 || wages < 0) throw new Error(`[canvas] Invalid scenario input for ${s.node} in ${where}`);
      return { node: s.node, va, exposure, wageShare: Math.min(1, wages / va), overlap: s.overlap };
    });
    const included = sectors.filter((s) => !s.overlap).reduce((sum, s) => sum + s.va, 0);
    const coverage = included / positive('va_total', bn('va_total'));
    if (coverage <= 0 || coverage > 1) throw new Error(`[canvas] Invalid coverage in ${where}`);
    scenario = {
      title: sc.title,
      label: sc.label,
      body: sc.body.map(f),
      note: sc.note ? f(sc.note) : undefined,
      payload: {
        max: sc.max,
        step: sc.step,
        coverage,
        sectors,
        incomeTaxRate: rate(sc.incomeTaxRate),
        corporateTaxRate: rate(sc.corporateTaxRate),
        importsPerVa: percent(sc.importContent) / positive(sc.domesticValueAdded, percent(sc.domesticValueAdded)),
        targets: sc.targets,
        currency: ds.currency,
        usdRate: ds.usdRate,
      },
    };
  }

  return {
    id: l.id,
    button: l.button,
    buttonShort: l.buttonShort,
    icon: l.icon,
    title: l.title,
    intro: l.intro.map(f),
    post: l.post,
    overlays,
    steps,
    scenario,
    method: l.method.map(f),
    refs: refsOut,
  };
}

export const canvases: RenderCanvas[] = Object.entries(canvasFiles)
  .map(([p, m]) => resolve(parseOrThrow(canvasSchema, m.default, p), p))
  .sort((a, b) => a.canvas.title.localeCompare(b.canvas.title, 'en'));

export const getCanvas = (slug: string) => canvases.find((c) => c.canvas.slug === slug);

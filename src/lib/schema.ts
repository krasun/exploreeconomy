import { z } from 'astro/zod';

/* ---------- Datasets: one file per edition with figure-level periods and provenance ---------- */

export const figureSchema = z.object({
  /** Human-readable name; falls back to the key. */
  label: z.string().optional(),
  period: z.string().trim().min(1),
  status: z.enum(['preliminary', 'revised', 'final', 'unspecified']).default('unspecified'),
  value: z.number(),
  /** LCU_bn (local currency, billions) | USD_bn | percent | persons_thousands | ... */
  unit: z.string(),
  basis: z.string().optional(),
  source: z.string(),
  url: z.string().url().refine((s) => {
    try {
      const url = new URL(s);
      return ['http:', 'https:'].includes(url.protocol) && (url.pathname !== '/' || !!url.search);
    } catch { return false; }
  }, 'Provide a direct HTTP(S) source link'),
  note: z.string().optional(),
  derived: z.boolean().optional(),
  /** A stock is a position at a point in time and cannot fund a directed annual flow. */
  measure: z.enum(['stock', 'flow', 'balance', 'ratio', 'other']).optional(),
  /** How far to trust it: official statistics (default), industry data (IVC, company filings, press) or our own estimate. */
  tier: z.enum(['official', 'industry', 'estimate']).optional(),
}).refine((f) => !f.derived || !!f.note?.trim(), 'Document the calculation of every derived figure');

export const datasetSchema = z.object({
  year: z.number().int(),
  referencePeriod: z.object({ label: z.string(), start: z.iso.date(), end: z.iso.date() }).optional(),
  /** The country's currency: ISO code, symbol printed before amounts (e.g. "₪", "€", "CHF") and short name for the switch. */
  currency: z.object({ code: z.string(), symbol: z.string(), name: z.string() }),
  /** Local currency units per US dollar, the year's average; converts every LCU_* amount for the USD switch. */
  usdRate: z.number().positive(),
  usdRateSource: z.string().optional(),
  /** How the rate was taken, for the About panel, e.g. "the average of the Bank of Israel's daily rates in 2025". */
  usdRateBasis: z.string().optional(),
  figures: z.record(z.string(), figureSchema),
  caveats: z.array(z.string()).default([]),
});

/* ---------- Lenses: a second story told over the same map (e.g. AI), switched on from the header ---------- */

const statSchema = z.object({ label: z.string(), value: z.string(), note: z.string().optional() });

export const lensSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Header button text, e.g. "AI view". */
  button: z.string(),
  /** Shorter button text for narrow phones, e.g. "AI". */
  buttonShort: z.string().optional(),
  icon: z.string().optional(),
  /** Panel heading. */
  title: z.string(),
  intro: z.array(z.string()).default([]),
  /** A write-up of this story, linked under the intro. */
  post: z.object({ title: z.string(), url: z.string().url() }).optional(),
  /** Nodes and edges that carry the story; everything else fades while the lens is on. Group ids light up all their members. */
  highlight: z.object({ nodes: z.array(z.string()).default([]), edges: z.array(z.string()).default([]) }),
  /** Extra lines on cards and in their panels while the lens is on. */
  overlays: z.record(z.string(), z.object({
    /** A percent figure drawn as a bar on the card, e.g. the share of jobs exposed to AI. */
    bar: z.string().optional(),
    /** Text next to the bar, e.g. "{x} jobs exposed". */
    barText: z.string().optional(),
    stats: z.array(statSchema).default([]),
    body: z.array(z.string()).default([]),
  })).default({}),
  /** The panel's sections, in story order. `focus` = node/group ids the "Show on map" button frames. */
  steps: z.array(z.object({
    id: z.string(),
    title: z.string(),
    focus: z.array(z.string()).default([]),
    body: z.array(z.string()).default([]),
    stats: z.array(statSchema).default([]),
  })).default([]),
  /**
   * What-if slider: a productivity gain g% on the exposed share of each sector's value added.
   * ΔVA = g × exposure × VA; the wage part follows the sector's wage share, taxes follow average 2025 rates.
   */
  scenario: z.object({
    title: z.string(),
    label: z.string(),
    max: z.number().positive(),
    step: z.number().positive(),
    body: z.array(z.string()).default([]),
    sectors: z.array(z.object({
      node: z.string(),
      va: z.string(),
      exposure: z.string(),
      wagebill: z.string(),
      /** Shown on the card but left out of the totals (e.g. high-tech, which overlaps other industries). */
      overlap: z.boolean().default(false),
    })),
    /** Average 2025 rates as [numerator, denominator] figure keys. */
    incomeTaxRate: z.tuple([z.string(), z.string()]),
    corporateTaxRate: z.tuple([z.string(), z.string()]),
    /** Imports needed per shekel of extra value added = importContent / domesticValueAdded. */
    importContent: z.string(),
    domesticValueAdded: z.string(),
    /** Which cards show the totals. */
    targets: z.object({ wages: z.string(), tax: z.string(), profits: z.string(), imports: z.string() }),
    note: z.string().optional(),
  }).optional(),
  /** "How this is worked out", shown at the end of the panel and in About. */
  method: z.array(z.string()).default([]),
});

/* ---------- Canvases: layout + text, numbers referenced from a dataset ---------- */

export const sideSchema = z.enum(['top', 'right', 'bottom', 'left']);

/**
 * An edge endpoint. Either an object, or the shorthand string "nodeId", "nodeId:side"
 * or "nodeId:side@0.3" where the number is the position along that side (0..1).
 */
export const endpointSchema = z.union([
  z.string(),
  z.object({
    node: z.string(),
    side: sideSchema.optional(),
    at: z.number().min(0).max(1).optional(),
  }),
]);

export const toneSchema = z.enum(['blue', 'violet', 'green', 'amber', 'red', 'gray']);

export const nodeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'node ids are kebab-case'),
  title: z.string(),
  icon: z.string().optional(),
  tone: toneSchema.default('blue'),
  /** "sector" = big card in the main flow; "item" = smaller card, usually inside a group. */
  variant: z.enum(['sector', 'item']).default('sector'),
  /** Group this node belongs to (for the panel and highlighting). */
  group: z.string().optional(),
  /** Small label above the title in the panel, e.g. "Budget item". */
  eyebrow: z.string().optional(),
  x: z.number(),
  y: z.number(),
  /** Defaults: sector 470×220, item 300×196. */
  w: z.number().positive().optional(),
  h: z.number().positive().optional(),
  /** People behind the box, e.g. "{emp_manufacturing} workers". Shown on the card with a people icon. */
  people: z.string().optional(),
  /** Headline number on the card, e.g. "{budget_defense}". */
  value: z.string().optional(),
  /** Draws a share bar: "part_key/total_key". */
  share: z.string().regex(/^[a-z0-9_]+\/[a-z0-9_]+$/).optional(),
  /** Figure key used as the denominator for this node's flow shares (e.g. a budget item's total, so the split's shares match the card). */
  flowsOf: z.string().optional(),
  /** Short text shown on the card. May contain {figure} placeholders. */
  summary: z.string(),
  /** Longer paragraphs shown in the side panel. */
  body: z.array(z.string()).default([]),
  /** Key numbers shown in the side panel. `value` is a template, e.g. "{gdp}". */
  stats: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  /** "Ripple effects" rows in the panel: where each shekel ends up, multipliers, jobs. */
  effects: z.array(z.object({ label: z.string(), value: z.string(), note: z.string().optional() })).default([]),
  /** Footnote under the effects list, e.g. which input-output table the ratios come from. */
  effectsNote: z.string().optional(),
  /** Shown only while this lens (e.g. "ai") is on. */
  lens: z.string().optional(),
});

export const edgeSchema = z.object({
  id: z.string().optional(),
  from: endpointSchema,
  to: endpointSchema,
  /** One string per line. May contain {figure} placeholders. Empty = no label chip. */
  label: z.union([z.string(), z.array(z.string())]).default([]),
  /** "flow" = money moving (solid, arrow); "detail" = links a sector to its breakdown (dashed). */
  kind: z.enum(['flow', 'detail', 'stock']).default('flow'),
  /** Figure key(s) giving the money amount from → to (summed). Enables widths and percentages on selection. */
  value: z.union([z.string(), z.array(z.string())]).optional(),
  /** For two-way edges: figure key(s) for the amount to → from. */
  valueBack: z.union([z.string(), z.array(z.string())]).optional(),
  /** Hidden until one of its endpoints is selected (for detail splits that would clutter the overview). */
  reveal: z.boolean().default(false),
  /** For reveal edges: which endpoint's selection shows it. Default: both, except a big sector target stays quiet. */
  showFor: z.enum(['both', 'from', 'to']).optional(),
  /** Extra explanation shown in the panel when the flow is selected. */
  note: z.string().optional(),
  tone: toneSchema.optional(),
  /** Draw arrowheads on both ends (two-way flow). */
  both: z.boolean().default(false),
  /** Control-point distance in px; larger = rounder curve. */
  bend: z.number().optional(),
  /** Where along the curve the label sits (0..1). */
  labelAt: z.number().min(0).max(1).default(0.5),
  labelOffset: z.tuple([z.number(), z.number()]).default([0, 0]),
  /** Shown only while this lens (e.g. "ai") is on. */
  lens: z.string().optional(),
});

/** A labelled frame drawn behind a cluster of nodes. Also a valid edge endpoint and a "jump to" target. */
export const groupSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  subtitle: z.string().optional(),
  tone: toneSchema.default('gray'),
  x: z.number(),
  y: z.number(),
  w: z.number().positive(),
  h: z.number().positive(),
  /** For scripts/layout_groups.py: the side of the core diagram the group sits on, cards per row, card order. */
  layout: z.object({
    side: sideSchema,
    cols: z.number().int().positive().default(3),
    order: z.array(z.string()).optional(),
  }).optional(),
});

export const canvasSchema = z.object({
  tour: z.object({ title: z.string(), nodes: z.array(z.string()).min(3) }).optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  description: z.string().default(''),
  /** File name (without .json) in src/data/datasets. */
  dataset: z.string(),
  /** Caption chip in the top-left of the world. May contain placeholders. */
  caption: z.string().optional(),
  groups: z.array(groupSchema).default([]),
  nodes: z.array(nodeSchema).min(1),
  /** The "About" panel: short intro, main sources with links, plain-language caveats. */
  about: z.object({
    intro: z.array(z.string()).default([]),
    sources: z.array(z.object({ name: z.string(), url: z.string(), what: z.string().optional() })).default([]),
    caveats: z.array(z.string()).default([]),
  }).optional(),
  edges: z.array(edgeSchema).default([]),
  lenses: z.array(lensSchema).default([]),
});

export type Figure = z.infer<typeof figureSchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type Side = z.infer<typeof sideSchema>;
export type Endpoint = z.infer<typeof endpointSchema>;
export type CanvasNode = z.infer<typeof nodeSchema>;
export type CanvasEdge = z.infer<typeof edgeSchema>;
export type CanvasGroup = z.infer<typeof groupSchema>;
export type Canvas = z.infer<typeof canvasSchema>;
export type Lens = z.infer<typeof lensSchema>;

import type { Endpoint, Side } from './schema';

/** Anything with a box: nodes and groups. */
export interface BoxItem { id: string; x: number; y: number; w: number; h: number }
type CanvasNode = BoxItem;

export interface Point { x: number; y: number }
export interface Anchor extends Point { side: Side; node: string }

const NORMAL: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

const center = (n: CanvasNode): Point => ({ x: n.x + n.w / 2, y: n.y + n.h / 2 });

/** Parse "id", "id:side" or "id:side@0.3". */
function parse(ep: Endpoint): { node: string; side?: Side; at?: number } {
  if (typeof ep !== 'string') return ep;
  const m = ep.match(/^([a-z0-9-]+)(?::(top|right|bottom|left))?(?:@([0-9.]+))?$/);
  if (!m) throw new Error(`[canvas] Bad endpoint "${ep}" (expected "id", "id:side" or "id:side@0.5")`);
  return { node: m[1], side: m[2] as Side | undefined, at: m[3] ? Number(m[3]) : undefined };
}

/** Side of `a` that faces `b`. */
function facing(a: CanvasNode, b: CanvasNode): Side {
  const ca = center(a), cb = center(b);
  const dx = cb.x - ca.x, dy = cb.y - ca.y;
  if (Math.abs(dx) * a.h > Math.abs(dy) * a.w) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'bottom' : 'top';
}

export function anchor(ep: Endpoint, other: Endpoint, nodes: Map<string, CanvasNode>): Anchor {
  const p = parse(ep);
  const n = nodes.get(p.node);
  if (!n) throw new Error(`[canvas] Edge references unknown node "${p.node}"`);
  const o = nodes.get(parse(other).node);
  const side = p.side ?? (o ? facing(n, o) : 'right');
  const at = p.at ?? 0.5;
  switch (side) {
    case 'top': return { node: n.id, side, x: n.x + n.w * at, y: n.y };
    case 'bottom': return { node: n.id, side, x: n.x + n.w * at, y: n.y + n.h };
    case 'left': return { node: n.id, side, x: n.x, y: n.y + n.h * at };
    case 'right': return { node: n.id, side, x: n.x + n.w, y: n.y + n.h * at };
  }
}

export interface Curve { d: string; p0: Point; c0: Point; c1: Point; p1: Point }

/** Gap between the box border and the line ends, so arrowheads don't touch the card. */
const GAP = 6;

export function curve(a: Anchor, b: Anchor, bend?: number): Curve {
  const na = NORMAL[a.side], nb = NORMAL[b.side];
  const p0 = { x: a.x + na.x * GAP, y: a.y + na.y * GAP };
  const p1 = { x: b.x + nb.x * GAP, y: b.y + nb.y * GAP };
  const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const k = bend ?? Math.min(220, Math.max(50, dist * 0.42));
  const c0 = { x: p0.x + na.x * k, y: p0.y + na.y * k };
  const c1 = { x: p1.x + nb.x * k, y: p1.y + nb.y * k };
  const r = (n: number) => Math.round(n * 10) / 10;
  return { p0, c0, c1, p1, d: `M${r(p0.x)},${r(p0.y)} C${r(c0.x)},${r(c0.y)} ${r(c1.x)},${r(c1.y)} ${r(p1.x)},${r(p1.y)}` };
}

export function pointAt({ p0, c0, c1, p1 }: Curve, t: number): Point {
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return {
    x: w[0] * p0.x + w[1] * c0.x + w[2] * c1.x + w[3] * p1.x,
    y: w[0] * p0.y + w[1] * c0.y + w[2] * c1.y + w[3] * p1.y,
  };
}

export function bounds(nodes: CanvasNode[], extra: Point[] = []) {
  const xs = [...nodes.flatMap((n) => [n.x, n.x + n.w]), ...extra.map((p) => p.x)];
  const ys = [...nodes.flatMap((n) => [n.y, n.y + n.h]), ...extra.map((p) => p.y)];
  const minX = Math.min(...xs), minY = Math.min(...ys);
  return { x: minX, y: minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY };
}

/**
 * Guide charts on the client: redraw at the container's width, react to the controls, and one shared tooltip for
 * every mark with a data-tip (bars, dots, columns) plus the crosshair on line charts. Labels go in with
 * textContent only.
 */
import { renderers, format, type Fmt } from '../lib/charts';

type Chart = { kind: keyof typeof renderers; config: any; state: Record<string, string> };

const tipEl = document.createElement('div');
tipEl.className = 'chart-tip';
tipEl.hidden = true;
tipEl.setAttribute('role', 'status');
document.body.append(tipEl);

function showTip(lines: [string, ...string[]], x: number, y: number, keys?: string[]) {
  tipEl.replaceChildren();
  lines.forEach((text, i) => {
    const row = document.createElement('div');
    row.className = i === 0 && !keys ? 'chart-tip-value' : 'chart-tip-line';
    if (keys?.[i]) {
      const k = document.createElement('i');
      k.style.background = keys[i];
      row.append(k);
    }
    row.append(document.createTextNode(text));
    tipEl.append(row);
  });
  tipEl.hidden = false;
  const r = tipEl.getBoundingClientRect();
  const left = Math.min(window.innerWidth - r.width - 8, Math.max(8, x + 14));
  const top = y - r.height - 12 < 8 ? y + 18 : y - r.height - 12;
  tipEl.style.transform = `translate(${left}px, ${top}px)`;
}
const hideTip = () => { tipEl.hidden = true; };

/* marks with their own tooltip */
let active: Element | null = null;
function markFrom(t: EventTarget | null) {
  return t instanceof Element ? t.closest('[data-tip]') : null;
}
function point(e: Event, el: Element) {
  if (e instanceof PointerEvent || e instanceof MouseEvent) return [e.clientX, e.clientY];
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top];
}
function show(e: Event, el: Element) {
  active?.classList.remove('is-active');
  active = el;
  el.classList.add('is-active');
  const [x, y] = point(e, el);
  showTip(JSON.parse(el.getAttribute('data-tip')!), x, y);
}
document.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  const el = markFrom(e.target);
  if (el) show(e, el);
  else if (active) { active.classList.remove('is-active'); active = null; if (!(e.target as Element).closest?.('.c-hit')) hideTip(); }
});
document.addEventListener('focusin', (e) => { const el = markFrom(e.target); if (el) show(e, el); });
document.addEventListener('focusout', hideTip);
// on touch, the first tap on a mark shows its numbers; a second tap on the same mark follows its link
document.addEventListener('click', (e) => {
  const el = markFrom(e.target);
  if (!el) { if (!(e.target as Element).closest?.('.c-hit')) { active?.classList.remove('is-active'); active = null; hideTip(); } return; }
  const touch = (e as PointerEvent).pointerType === 'touch' || matchMedia('(hover: none)').matches;
  if (touch && active !== el) { e.preventDefault(); show(e, el); }
});
window.addEventListener('scroll', hideTip, { passive: true });

/* line charts: crosshair snaps to the nearest year and lists every line */
function crosshair(svg: SVGSVGElement) {
  const data = JSON.parse(svg.dataset.line!) as { years: string[]; fmt: Fmt; left: number; right: number; top: number; bottom: number; H: number; lo: number; hi: number; lines: { name: string; color: string; values: (number | null)[] }[] };
  const hit = svg.querySelector('.c-hit')!, layer = svg.querySelector('.c-cross')!;
  const width = svg.viewBox.baseVal.width;
  const n = data.years.length;
  const x = (i: number) => data.left + (width - data.left - data.right) * (i / (n - 1));
  const y = (v: number) => data.top + (data.H - data.top - data.bottom) * (1 - (v - data.lo) / (data.hi - data.lo || 1));
  const ns = 'http://www.w3.org/2000/svg';
  const move = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    const px = (e.clientX - r.left) * (width / r.width);
    const i = Math.max(0, Math.min(n - 1, Math.round(((px - data.left) / (width - data.left - data.right)) * (n - 1))));
    layer.replaceChildren();
    const line = document.createElementNS(ns, 'line');
    Object.entries({ x1: x(i), x2: x(i), y1: data.top, y2: data.H - data.bottom, stroke: '#a3a3a3' }).forEach(([k, v]) => line.setAttribute(k, String(v)));
    layer.append(line);
    for (const l of data.lines) {
      const v = l.values[i];
      if (v == null) continue;
      const c = document.createElementNS(ns, 'circle');
      Object.entries({ cx: x(i), cy: y(v), r: 4.5, fill: l.color, stroke: '#fff', 'stroke-width': 2 }).forEach(([k, val]) => c.setAttribute(k, String(val)));
      layer.append(c);
    }
    const rows = data.lines.map(l => `${format(l.values[i], data.fmt)}  ${l.name}`);
    showTip([data.years[i], ...rows] as [string, ...string[]], e.clientX, r.top + (y(data.lines[0].values[i] ?? data.lo) * r.height) / data.H, [undefined as any, ...data.lines.map(l => l.color)]);
  };
  hit.addEventListener('pointermove', move as EventListener);
  hit.addEventListener('pointerdown', move as EventListener);
  hit.addEventListener('pointerleave', () => { layer.replaceChildren(); hideTip(); });
}

/* charts: redraw on resize and on every control change */
for (const fig of document.querySelectorAll<HTMLElement>('[data-chart]')) {
  const chart = JSON.parse(fig.querySelector('script[type="application/json"]')!.textContent!) as Chart;
  const plot = fig.querySelector<HTMLElement>('.gchart-plot')!;
  let last = 0;
  const draw = (force = false) => {
    const w = Math.round(plot.clientWidth);
    if (!w || (!force && w === last)) return;
    last = w;
    plot.innerHTML = (renderers[chart.kind] as (c: any, s: any, w: number) => string)(chart.config, chart.state, w);
    const svg = plot.querySelector<SVGSVGElement>('svg[data-line]');
    if (svg) crosshair(svg);
  };
  fig.querySelectorAll<HTMLSelectElement>('select[data-param]').forEach(sel => sel.addEventListener('change', () => {
    chart.state[sel.dataset.param!] = sel.value;
    hideTip();
    draw(true);
  }));
  new ResizeObserver(() => draw()).observe(plot);
  draw(true);
}

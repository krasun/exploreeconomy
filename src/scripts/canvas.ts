/** Infinite-canvas behaviour: pan, zoom (wheel / pinch / buttons / keys), selection and the details panel. */
import { initSheet } from './sheet';
import { cancelHide, hidePanel, panelOpen } from './panel';
import { initLens } from './lens';

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 3;
/** Zoom range used when the view follows a selection. */
const FOCUS_MIN = 0.45;
const FOCUS_MAX = 0.85;
const GRID = 40;
const DRAG_THRESHOLD = 4;

interface View { x: number; y: number; k: number }
interface Box { x: number; y: number; w: number; h: number }

const TRAY_H = 56; // phones: room above the sheet for the row of off-screen connections
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function initCanvas(root: HTMLElement) {
  const viewport = root.querySelector<HTMLElement>('[data-viewport]')!;
  const world = root.querySelector<HTMLElement>('[data-world]')!;
  const panel = root.querySelector<HTMLElement>('[data-panel]')!;
  const panelBody = root.querySelector<HTMLElement>('[data-panel-body]')!;
  const bounds: Box = JSON.parse(root.dataset.bounds!);
  // layer for edge pointers (created up front: the first selection may need it during init)
  const pointerLayer = document.createElement('div');
  pointerLayer.className = 'pointers';
  pointerLayer.setAttribute('role', 'group');
  pointerLayer.setAttribute('aria-label', 'Off-screen connections');
  root.append(pointerLayer);
  // phones: the panel opens as a peek; expanding or folding it changes the free area, so re-place the pointers
  const sheet = initSheet(panel, () => updatePointers());


  type Payload = Record<string, { edges: Record<string, { w: number; text: string }>; nodes: Record<string, string> }>;
  const impact: Payload = JSON.parse(root.querySelector('[data-impact]')?.textContent || '{}');

  let view: View = { x: 0, y: 0, k: 1 };
  let fitted: Box | undefined;
  let selected: string | null = null;
  // set up near the end of init; select() may run before that only while restoring, when it has nothing to sync yet
  let lens: ReturnType<typeof initLens> | undefined;

  /* ---------- transform ---------- */

  /* ---------- remembered map state (view + selection), per country, per browser ----------
   * First visit to a country: the whole graph, centred. After that: exactly where this browser left it. */

  const STATE_KEY = `canvas-view:${root.dataset.country || location.pathname}`;
  let saveTimer = 0;
  let restoring = true; // don't overwrite the saved state while the page is still setting itself up
  function saveState() {
    if (restoring) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const r = viewport.getBoundingClientRect();
      const frame = fitted === overview ? 'overview' : fitted === bounds ? 'fit' : 'custom';
      const state = { frame, x: view.x, y: view.y, k: view.k, w: r.width, h: r.height, hash: location.hash };
      try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
    }, 250);
  }
  function loadState(): { frame?: 'overview' | 'fit' | 'custom'; x: number; y: number; k: number; w: number; h: number; hash: string } | null {
    try {
      const s = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
      return s && [s.x, s.y, s.k, s.w, s.h].every(Number.isFinite) ? s : null;
    } catch { return null; }
  }

  /** Smallest zoom: a bit below "fit", so the whole map can't shrink to a dot. */
  function minZoom() {
    const r = viewport.getBoundingClientRect();
    if (!r.width || !r.height) return MIN_ZOOM;
    return clamp(Math.min(r.width / bounds.w, (r.height - headerH() - 68) / bounds.h) * 0.7, 0.01, 1);
  }

  /** The map is bounded: you can pan until its edge reaches the middle of the screen, no further. */
  function clampView() {
    const r = viewport.getBoundingClientRect();
    if (!r.width || !r.height) return;
    view.k = clamp(view.k, minZoom(), MAX_ZOOM);
    const cx = r.width / 2, cy = r.height / 2;
    view.x = clamp(view.x, cx - (bounds.x + bounds.w) * view.k, cx - bounds.x * view.k);
    view.y = clamp(view.y, cy - (bounds.y + bounds.h) * view.k, cy - bounds.y * view.k);
  }

  /* ---------- nav follows the map ----------
   * The header button shows where you are: the group of the selected card, otherwise the group
   * under the centre of the screen, otherwise Overview. During a jump, the jump's target wins. */
  const groupBoxes = [...root.querySelectorAll<HTMLElement>('[data-group][data-box]')].map((el) => ({
    id: el.dataset.group!, box: JSON.parse(el.dataset.box!) as Box,
  }));
  const jump = root.querySelector<HTMLElement>('.jump');
  if (jump) {
    const bar = jump.parentElement!;
    const arrows = [...bar.querySelectorAll<HTMLButtonElement>('[data-scroll]')];
    const syncArrows = () => {
      const remaining = jump.scrollWidth - jump.clientWidth - jump.scrollLeft;
      arrows[0].disabled = jump.scrollLeft <= 1;
      arrows[1].disabled = remaining <= 1;
    };
    // Measure the full strip, including space currently occupied by the arrows.
    const observer = new ResizeObserver(() => {
      const overflow = jump.scrollWidth > bar.clientWidth + 1;
      for (const arrow of arrows) { arrow.hidden = !overflow; arrow.removeAttribute('data-unmeasured'); }
      syncArrows();
    });
    observer.observe(bar);
    for (const button of jump.children) observer.observe(button);
    jump.addEventListener('scroll', syncArrows, { passive: true });
    for (const arrow of arrows) arrow.addEventListener('click', () => {
      jump.scrollBy({ left: Number(arrow.dataset.scroll) * jump.clientWidth * .8,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }
  let navTarget: string | null = null; // set while a jump animates
  let navFrame = 0;
  function currentPlace(): string {
    if (navTarget) return navTarget;
    if (selected?.startsWith('node:')) {
      const g = root.querySelector<HTMLElement>(`.node[data-node="${CSS.escape(selected.slice(5))}"]`)?.dataset.group;
      return g || 'all';
    }
    const { w, h } = visibleRect();
    const cx = (w / 2 - view.x) / view.k, cy = ((h + headerH()) / 2 - view.y) / view.k;
    const hit = groupBoxes.find(({ box }) => cx >= box.x && cx <= box.x + box.w && cy >= box.y && cy <= box.y + box.h);
    return hit?.id ?? 'all';
  }
  function updateNav() {
    cancelAnimationFrame(navFrame);
    navFrame = requestAnimationFrame(() => {
      updatePointers();
      const place = currentPlace();
      root.querySelectorAll<HTMLElement>('.jump [data-jump]').forEach((b) => {
        const on = b.dataset.jump === place;
        const was = b.classList.contains('is-current');
        b.classList.toggle('is-current', on);
        if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
        // on phones the nav scrolls sideways: keep the current place in view
        if (on && !was) {
          const nav = b.parentElement!;
          if (nav.scrollWidth > nav.clientWidth) {
            const left = b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2;
            nav.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          }
        }
      });
    });
  }

  function apply(box?: Box) {
    fitted = box;
    clampView();
    saveState();
    updateNav();
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
    const g = GRID * view.k;
    viewport.style.backgroundSize = `${g}px ${g}px`;
    viewport.style.backgroundPosition = `${view.x}px ${view.y}px`;
    root.style.setProperty('--zoom', String(view.k));
  }

  /**
   * Move the camera with a transition. Two speeds:
   *  - 'near' (280ms, ease-out): following a click — selecting a box or flow, zoom buttons
   *  - 'far'  (450ms, ease-in-out): long trips — Overview, group jumps, Fit
   * Keyboard moves don't use this at all: they are instant.
   */
  let camTimer = 0;
  function animated(fn: () => void, speed: 'near' | 'far' = 'near') {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return fn();
    const ms = speed === 'far' ? 450 : 280;
    for (const el of [world, viewport]) {
      el.classList.add('is-animating');
      el.dataset.camera = speed;
    }
    fn();
    window.clearTimeout(camTimer);
    camTimer = window.setTimeout(() => {
      world.classList.remove('is-animating');
      viewport.classList.remove('is-animating');
    }, ms + 20);
  }

  /** Height of the floating header (taller on phones, where the nav wraps and the notch adds padding). */
  const headerH = () => (root.querySelector<HTMLElement>('.hud-top')?.offsetHeight ?? 64) + 16;

  /** Visible area, excluding the panel when it covers part of the screen. */
  function visibleRect() {
    const r = viewport.getBoundingClientRect();
    let w = r.width, h = r.height;
    if (sheet.isSheet()) h -= sheet.covered(); // bottom sheet: its settled height, even while it slides
    else if (panelOpen(panel)) w -= panel.getBoundingClientRect().width; // side panel
    return { w, h };
  }

  function fitTo(box: Box, maxZoom = 1.1) {
    const { w, h } = visibleRect();
    const pad = Math.min(56, w * 0.06);
    const top = headerH(); // room for the header
    const bottom = 68;
    let k = clamp(Math.min((w - pad * 2) / box.w, (h - top - bottom) / box.h), minZoom(), maxZoom);
    // phones: the sector overview would shrink to unreadable cards; keep them legible, centred, and let the
    // reader pan (Fit still shows everything)
    const phoneOverview = box === overview && w < 600;
    if (phoneOverview) k = Math.max(k, Math.min(0.62, maxZoom));
    view = {
      k,
      // phones start at the left edge of the sectors (Households and Government), not cut through the middle
      x: phoneOverview && box.w * k > w ? pad - box.x * k : (w - box.w * k) / 2 - box.x * k,
      y: top + (h - top - bottom - box.h * k) / 2 - box.y * k,
    };
    apply(box);
  }

  function zoomAt(px: number, py: number, k: number) {
    k = clamp(k, minZoom(), MAX_ZOOM);
    view = { k, x: px - (px - view.x) * (k / view.k), y: py - (py - view.y) * (k / view.k) };
    apply();
  }

  const zoomCenter = (factor: number, instant = false) => {
    const r = viewport.getBoundingClientRect();
    const go = () => zoomAt(r.width / 2, r.height / 2, view.k * factor);
    if (instant) go(); else animated(go);
  };

  /* ---------- pointer: pan + pinch ---------- */

  const pointers = new Map<number, { x: number; y: number }>();
  let dragged = false;
  let start: { x: number; y: number; vx: number; vy: number } | null = null;
  let pinch: { d: number; k: number } | null = null;

  const local = (e: { clientX: number; clientY: number }) => {
    const r = viewport.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, local(e));
    dragged = false;
    if (pointers.size === 1) {
      const p = local(e);
      start = { x: p.x, y: p.y, vx: view.x, vy: view.y };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k };
      dragged = true;
    }
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = local(e);
    const prev = pointers.get(e.pointerId)!;
    pointers.set(e.pointerId, p);

    if (pointers.size >= 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      // pan with the midpoint, zoom around it
      view.x += (p.x - prev.x) / 2;
      view.y += (p.y - prev.y) / 2;
      zoomAt(mx, my, pinch.k * (d / pinch.d));
      return;
    }
    if (!start) return;
    const dx = p.x - start.x, dy = p.y - start.y;
    if (!dragged && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!dragged) {
      dragged = true;
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add('is-dragging');
    }
    view.x = start.vx + dx;
    view.y = start.vy + dy;
    apply();
  });

  // double-tap (or double-click) on empty map zooms in around that point, like a native map
  let lastTap = { t: 0, x: 0, y: 0 };
  const release = (e: PointerEvent) => {
    const wasDrag = dragged || pointers.size > 1;
    pointers.delete(e.pointerId);
    const onEmpty = !(e.target as HTMLElement).closest('.node, .flow-label, .group-label');
    if (e.type === 'pointerup' && !wasDrag && onEmpty && pointers.size === 0) {
      const p = local(e);
      if (e.timeStamp - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 24) {
        animated(() => zoomAt(p.x, p.y, view.k * 1.6));
        lastTap = { t: 0, x: 0, y: 0 };
      } else lastTap = { t: e.timeStamp, x: p.x, y: p.y };
    }
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 1) {
      const [p] = [...pointers.values()];
      start = { x: p.x, y: p.y, vx: view.x, vy: view.y };
    }
    if (pointers.size === 0) {
      start = null;
      viewport.classList.remove('is-dragging');
    }
  };
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);

  /* ---------- wheel: trackpad scroll pans, pinch / ctrl / mouse wheel zooms ---------- */

  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    const isMouseWheel = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || e.metaKey || isMouseWheel) {
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(p.x, p.y, view.k * Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0015)));
    } else {
      view.x -= e.deltaX;
      view.y -= e.deltaY;
      apply();
    }
  }, { passive: false });

  /* ---------- selection & panel ---------- */

  /**
   * sheet: on phones, how the bottom sheet opens. Default: a peek (about opens fully); 'keep' leaves it
   * as it is, for links clicked inside the panel.
   */
  function select(ref: string | null, opts: { focusView?: boolean; updateHash?: boolean; sheet?: 'expand' | 'collapse' | 'keep' } = {}) {
    const { focusView = false, updateHash = true } = opts;
    selected = ref;
    saveState();
    updateNav();
    root.querySelectorAll('.is-selected, .is-related, .is-next').forEach((el) => el.classList.remove('is-selected', 'is-related', 'is-next'));
    clearImpact();
    world.classList.toggle('has-selection', !!ref && ref !== 'sources' && ref !== 'about' && !ref.startsWith('lens:'));

    if (!ref) {
      lens?.onPanel(null);
      hidePanel(panel);
      if (updateHash) history.replaceState(null, '', location.pathname + location.search);
      return;
    }
    if (ref === 'sources') ref = 'about'; // old links
    const tpl = root.querySelector<HTMLTemplateElement>(`template[data-tpl="${CSS.escape(ref)}"]`);
    if (!tpl) return select(null);

    const [kind, id] = ref.split(':');
    if (kind === 'node') {
      root.querySelector(`[data-node="${id}"]`)?.classList.add('is-selected');
      root.querySelectorAll<HTMLElement>(`[data-from="${id}"], [data-to="${id}"]`).forEach((el) => {
        if (el.dataset.quietFor === id) return;
        el.classList.add('is-related');
        const other = el.dataset.from === id ? el.dataset.to : el.dataset.from;
        root.querySelector(`[data-node="${other}"]`)?.classList.add('is-related');
      });
      // second hop: where the money goes next (hidden detail flows that leave a directly connected node)
      root.querySelectorAll<HTMLElement>('.node.is-related').forEach((rel) => {
        const r = rel.dataset.node!;
        root.querySelectorAll<HTMLElement>(`.is-reveal[data-from="${r}"]:not(.is-related)`).forEach((el) => {
          el.classList.add('is-next');
          root.querySelector(`[data-node="${el.dataset.to}"]:not(.is-selected, .is-related)`)?.classList.add('is-next');
        });
      });
      applyImpact(id);
    } else if (kind === 'edge') {
      root.querySelectorAll<HTMLElement>(`[data-edge="${id}"], [data-edge-label="${id}"]`).forEach((el) => {
        el.classList.add('is-selected', 'is-related');
        root.querySelector(`[data-node="${el.dataset.from}"]`)?.classList.add('is-related');
        root.querySelector(`[data-node="${el.dataset.to}"]`)?.classList.add('is-related');
      });
    }

    panelBody.replaceChildren(tpl.content.cloneNode(true));
    lens?.onPanel(ref);
    const mode = opts.sheet ?? (ref === 'about' || kind === 'lens' ? 'expand' : 'collapse');
    if (mode === 'expand' || (mode === 'keep' && !panelOpen(panel))) sheet.expand();
    else if (mode === 'collapse') sheet.collapse();
    const reopening = cancelHide(panel);
    if (panel.hidden || reopening) {
      panel.hidden = false;
      // replay the entrance only when the panel opens, not when its content changes
      panel.classList.remove('is-entering');
      void panel.offsetWidth;
      panel.classList.add('is-entering');
    }
    panel.scrollTop = 0;
    sheet.refresh();
    if (updateHash) history.replaceState(null, '', `#${ref}`);

    if (focusView && (kind === 'node' || kind === 'edge')) focusSelection();
  }

  /** Scale the selected node's flows by money and badge flows and neighbours with percentages. */
  function applyImpact(id: string) {
    const p = impact[id];
    if (!p) return;
    world.classList.add('has-impact');
    for (const [edge, v] of Object.entries(p.edges)) {
      root.querySelector<HTMLElement>(`[data-edge="${edge}"]`)?.style.setProperty('--w', String(v.w));
      if (v.text) root.querySelector<HTMLElement>(`[data-edge-label="${edge}"]`)?.setAttribute('data-pct', v.text);
    }
    for (const [node, text] of Object.entries(p.nodes)) {
      root.querySelector<HTMLElement>(`[data-node="${node}"]`)?.setAttribute('data-impact', text);
    }
  }

  function clearImpact() {
    world.classList.remove('has-impact');
    root.querySelectorAll<HTMLElement>('[data-edge][style]').forEach((el) => el.style.removeProperty('--w'));
    root.querySelectorAll('[data-pct]').forEach((el) => el.removeAttribute('data-pct'));
    root.querySelectorAll('.node[data-impact]').forEach((el) => el.removeAttribute('data-impact'));
  }

  // Overview shows the central sectors. Fit and the 0 key include all surrounding groups.
  const core = [...root.querySelectorAll<HTMLElement>('.node:not([data-group]):not([data-lens])')].map(elBox);
  const overview = core.length ? enclosingBox(core, 60) : bounds;

  /** Close the panel so the group gets the full screen. */
  function jumpTo(id: string) {
    const el = id === 'all' ? null : root.querySelector<HTMLElement>(`[data-group="${CSS.escape(id)}"][data-box]`);
    if (selected) select(null);
    navTarget = id;
    const box = el ? enclosingBox([JSON.parse(el.dataset.box!)], 40) : overview;
    history.replaceState(null, '', id === 'all' ? location.pathname + location.search : `#group:${id}`);
    animated(() => fitTo(box, el ? 1 : 1.1), 'far');
    window.setTimeout(() => { navTarget = null; updateNav(); }, 500);
  }

  function enclosingBox(boxes: Box[], pad: number): Box {
    const x0 = Math.min(...boxes.map((b) => b.x)), y0 = Math.min(...boxes.map((b) => b.y));
    const x1 = Math.max(...boxes.map((b) => b.x + b.w)), y1 = Math.max(...boxes.map((b) => b.y + b.h));
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
  }

  /** World-space box of a card or a (centred) flow label. */
  function elBox(el: HTMLElement): Box {
    const centred = el.classList.contains('flow-label');
    return {
      x: centred ? el.offsetLeft - el.offsetWidth / 2 : el.offsetLeft,
      y: centred ? el.offsetTop - el.offsetHeight / 2 : el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    };
  }

  /** The free part of the screen: below the header, left of (or above) the panel. */
  function freeArea() {
    const { w, h: full } = visibleRect();
    const top = headerH();
    // phones: keep a strip above the sheet for the tray of off-screen connections, so it never covers a card
    const h = trayMode() ? full - TRAY_H : full;
    return { left: 0, top, right: w, bottom: h, cx: w / 2, cy: top + (h - top) / 2 };
  }

  /** Phones (sheet peeking): off-screen connections sit in one scrollable row above the sheet, not on the edges. */
  const trayMode = () => sheet.isSheet() && sheet.covered() > 0 && sheet.isCollapsed();

  /**
   * Camera after a click: the selected box goes to the centre of the free area. The zoom is chosen so
   * its connections fit around it, but never outside the readable range (FOCUS_MIN..FOCUS_MAX);
   * connections that still don't fit get an edge pointer (see updatePointers). If the box is already
   * near the centre at a readable zoom, the camera stays put.
   */
  function focusSelection() {
    const anchor = root.querySelector<HTMLElement>('.node.is-selected, .flow-label.is-selected');
    if (!anchor) return;
    const a = elBox(anchor);
    const cx = a.x + a.w / 2, cy = a.y + a.h / 2;
    const pad = 48;

    // how far the connections reach from the centre, in each axis
    let rx = a.w / 2, ry = a.h / 2 + 24; // + room for the badge under a card
    root.querySelectorAll<HTMLElement>('.node.is-related, .flow-label.is-related').forEach((el) => {
      const b = elBox(el);
      rx = Math.max(rx, Math.abs(b.x - cx), Math.abs(b.x + b.w - cx));
      ry = Math.max(ry, Math.abs(b.y - cy), Math.abs(b.y + b.h + 24 - cy));
    });

    const f = freeArea();
    const kFit = Math.min((f.right - f.left) / 2 / (rx + pad), (f.bottom - f.top) / 2 / (ry + pad));
    const k = clamp(kFit, FOCUS_MIN, FOCUS_MAX);

    // already close to the centre and readable: don't move (keeps quick clicking between neighbours calm)
    const sx = cx * view.k + view.x, sy = cy * view.k + view.y;
    const near = Math.hypot(sx - f.cx, sy - f.cy) < Math.min(f.right - f.left, f.bottom - f.top) * 0.12;
    const readable = view.k >= FOCUS_MIN && view.k <= FOCUS_MAX && Math.abs(view.k - k) / k < 0.2;
    if (near && readable) { updatePointers(); return; }

    animated(() => {
      view = { k, x: f.cx - cx * k, y: f.cy - cy * k };
      apply();
    });
  }

  /* ---------- edge pointers: connections that are off screen ---------- */


  /** For each connected box outside the free area, a chip on the screen edge in its direction. */
  function updatePointers() {
    const anchor = selected?.startsWith('node:') || selected?.startsWith('edge:')
      ? root.querySelector<HTMLElement>('.node.is-selected, .flow-label.is-selected') : null;
    const tray = trayMode();
    pointerLayer.classList.toggle('is-tray', tray);
    if (!anchor || (sheet.isSheet() && !tray)) { pointerLayer.replaceChildren(); delete pointerLayer.dataset.key; return; }
    const f = freeArea();
    // keep clear of the zoom / currency controls in the bottom corners
    const area = { left: f.left + 16, right: f.right - 16, top: f.top + 12, bottom: f.bottom - 64 };
    const a = elBox(anchor);
    let ax = (a.x + a.w / 2) * view.k + view.x, ay = (a.y + a.h / 2) * view.k + view.y;
    // the selection itself scrolled away: aim from the middle of the free area instead, or the chips point
    // the way the selection would see them (e.g. "down" to a card that is above the screen)
    const anchorGone = ax < area.left || ax > area.right || ay < area.top || ay > area.bottom;
    if (anchorGone) { ax = f.cx; ay = f.cy; }
    type Chip = { el: HTMLButtonElement; side: 'left' | 'right' | 'top' | 'bottom'; x: number; y: number };
    const chips: Chip[] = [];

    const targets = [...root.querySelectorAll<HTMLElement>('.node.is-related:not(.is-selected)')];
    if (anchorGone && anchor.classList.contains('node')) targets.unshift(anchor); // a way back to the selection
    targets.forEach((el) => {
      const b = elBox(el);
      const x0 = b.x * view.k + view.x, y0 = b.y * view.k + view.y;
      const x1 = x0 + b.w * view.k, y1 = y0 + b.h * view.k;
      if (x1 > f.left + 20 && x0 < f.right - 20 && y1 > f.top + 20 && y0 < f.bottom - 20) return; // visible

      // where the ray from the selection towards the target leaves the area
      const dx = (x0 + x1) / 2 - ax, dy = (y0 + y1) / 2 - ay;
      const tx = dx > 0 ? (area.right - ax) / dx : dx < 0 ? (area.left - ax) / dx : Infinity;
      const ty = dy > 0 ? (area.bottom - ay) / dy : dy < 0 ? (area.top - ay) / dy : Infinity;
      const t = Math.max(0, Math.min(tx, ty));
      const side = tx < ty ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'bottom' : 'top');

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'pointer';
      chip.dataset.select = `node:${el.dataset.node}`;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const title = el.querySelector('.node-title')?.textContent ?? '';
      chip.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style="transform: rotate(${angle.toFixed(0)}deg)"><path d="M1 6h9M6.5 2.5 10 6l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      chip.append(document.createTextNode(title));
      chip.setAttribute('aria-label', `Go to ${title}`);
      chips.push({ el: chip, side, x: ax + dx * t, y: ay + dy * t });
    });

    if (tray) {
      // nearest first; rebuild only when the set changes (keeps the row's scroll and avoids re-fading), else just turn the arrows
      chips.sort((p, q) => Math.hypot(p.x - ax, p.y - ay) - Math.hypot(q.x - ax, q.y - ay));
      pointerLayer.style.bottom = `${sheet.covered() + 8}px`;
      const key = chips.map((c) => c.el.dataset.select).join('|');
      if (pointerLayer.dataset.key === key) {
        chips.forEach((c) => {
          const svg = pointerLayer.querySelector<SVGElement>(`[data-select="${CSS.escape(c.el.dataset.select!)}"] svg`);
          const fresh = c.el.querySelector('svg');
          if (svg && fresh) svg.style.transform = fresh.style.transform;
        });
      } else {
        pointerLayer.dataset.key = key;
        pointerLayer.replaceChildren(...chips.map((c) => c.el));
        pointerLayer.scrollLeft = 0;
      }
      return;
    }
    pointerLayer.style.bottom = '';
    delete pointerLayer.dataset.key;
    // small screens: only the nearest few, so the chips don't bury the map
    if (f.right - f.left < 600 && chips.length > 4) {
      chips.sort((p, q) => Math.hypot(p.x - ax, p.y - ay) - Math.hypot(q.x - ax, q.y - ay));
      chips.length = 4;
    }
    pointerLayer.replaceChildren(...chips.map((c) => c.el));

    // lay chips out along their edge without overlapping (measure first, then place)
    const sizes = new Map(chips.map((c) => [c, { w: c.el.offsetWidth, h: c.el.offsetHeight }]));
    for (const side of ['left', 'right', 'top', 'bottom'] as const) {
      const row = chips.filter((c) => c.side === side);
      const vertical = side === 'left' || side === 'right';
      row.sort((p, q) => (vertical ? p.y - q.y : p.x - q.x));
      for (let i = 1; i < row.length; i++) {
        const prev = row[i - 1], cur = row[i];
        const gap = vertical
          ? (sizes.get(prev)!.h + sizes.get(cur)!.h) / 2 + 6
          : (sizes.get(prev)!.w + sizes.get(cur)!.w) / 2 + 8;
        if (vertical) cur.y = Math.max(cur.y, prev.y + gap); else cur.x = Math.max(cur.x, prev.x + gap);
      }
      let end = -Infinity; // far edge of the last chip placed on this side
      for (const c of row) {
        const { w, h } = sizes.get(c)!;
        // position by the chip's own box, kept inside the area
        let left = side === 'left' ? area.left : side === 'right' ? area.right - w : c.x - w / 2;
        let top = side === 'top' ? area.top : side === 'bottom' ? area.bottom - h : c.y - h / 2;
        left = clamp(left, area.left, area.right - w);
        top = clamp(top, area.top, area.bottom - h);
        // the edge is full (small screens): drop the chip rather than pile it on the previous one
        const start = vertical ? top : left;
        if (start < end) { c.el.remove(); continue; }
        end = start + (vertical ? h : w) + (vertical ? 6 : 8);
        c.el.style.left = `${left}px`;
        c.el.style.top = `${top}px`;
      }
    }
  }

  /**
   * Frame a set of cards / groups (a lens step's "Show on map"). On phones the sheet folds to its
   * peek first, so the map gets the screen; the panel stays open.
   */
  function frame(ids: string[], pulse = true) {
    const boxes: Box[] = ids.flatMap((id) => {
      const g = root.querySelector<HTMLElement>(`[data-group="${CSS.escape(id)}"][data-box]`);
      if (g) return [JSON.parse(g.dataset.box!) as Box];
      const n = root.querySelector<HTMLElement>(`.node[data-node="${CSS.escape(id)}"]`);
      return n ? [elBox(n)] : [];
    });
    if (!boxes.length) return;
    const box = enclosingBox(boxes, 60);
    const go = () => {
      animated(() => fitTo(box, 0.9), 'far');
      // a short pulse on the framed cards, so the eye finds them
      if (!pulse) return;
      const cards = ids.flatMap((id) => [...root.querySelectorAll<HTMLElement>(`.node[data-node="${CSS.escape(id)}"], .node[data-group="${CSS.escape(id)}"]`)]);
      cards.forEach((c) => { c.classList.remove('is-pulse'); void c.offsetWidth; c.classList.add('is-pulse'); });
      window.setTimeout(() => cards.forEach((c) => c.classList.remove('is-pulse')), 1400);
    };
    if (sheet.isSheet() && !sheet.isCollapsed()) {
      sheet.collapse();
      window.setTimeout(go, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300);
    } else go();
  }

  /** Pan (without zooming) so that `box` is inside the visible area. */
  function ensureVisible(box: Box) {
    const { w, h } = visibleRect();
    const sx = box.x * view.k + view.x, sy = box.y * view.k + view.y;
    const sw = box.w * view.k, sh = box.h * view.k;
    let dx = 0, dy = 0;
    if (sx < 24) dx = 24 - sx; else if (sx + sw > w - 24) dx = w - 24 - sx - sw;
    if (sy < headerH()) dy = headerH() - sy; else if (sy + sh > h - 24) dy = h - 24 - sy - sh;
    if (dx || dy) animated(() => { view.x += dx; view.y += dy; apply(); });
  }

  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (dragged && viewport.contains(target)) { dragged = false; return; }

    const node = target.closest<HTMLElement>('[data-node]');
    const label = target.closest<HTMLElement>('[data-edge-label]');
    const link = target.closest<HTMLElement>('[data-select]');
    const open = target.closest<HTMLElement>('[data-open]');
    const jump = target.closest<HTMLElement>('[data-jump]');

    if (target.closest('[data-close]')) return select(null);
    if (jump) return jumpTo(jump.dataset.jump!);
    if (open) return select(selected === open.dataset.open ? null : open.dataset.open!);
    if (link) return select(link.dataset.select!, { focusView: true, sheet: target.closest('.panel') ? 'keep' : undefined });
    if (node) {
      const ref = `node:${node.dataset.node}`;
      return select(selected === ref ? null : ref, { focusView: true });
    }
    if (label) {
      const ref = `edge:${label.dataset.edgeLabel}`;
      return select(selected === ref ? null : ref);
    }
    if (viewport.contains(target)) select(null);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => {
    b.addEventListener('click', () => {
      const z = b.dataset.zoom;
      if (z === 'in') zoomCenter(1.25);
      else if (z === 'out') zoomCenter(0.8);
      else animated(() => fitTo(bounds), 'far');
    });
  });

  /* ---------- keyboard ---------- */

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selected) { select(null); return; }
    if (!(e.target as HTMLElement).closest('[data-viewport]')) return;
    const step = 80;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
    };
    if (moves[e.key]) {
      e.preventDefault();
      // keyboard moves are instant: repeated presses must never queue behind a transition
      view.x += moves[e.key][0]; view.y += moves[e.key][1]; apply();
    } else if (e.key === '+' || e.key === '=') zoomCenter(1.25, true);
    else if (e.key === '-' || e.key === '_') zoomCenter(0.8, true);
    else if (e.key === '0') fitTo(bounds);
  });

  /* ---------- currency switch (local / USD), remembered per browser ---------- */

  // Measure in world coordinates. Switching fonts or currency can add a line to a fixed-size card.
  const cards = [...world.querySelectorAll<HTMLElement>('.node')];
  function sizeCards() {
    for (const card of cards) card.removeAttribute('data-density');
    let pending = cards;
    for (const density of ['compact', 'tight']) {
      pending = pending.filter(card => {
        const summary = card.querySelector<HTMLElement>('.node-summary')!;
        return card.scrollWidth > card.clientWidth || summary.offsetTop + summary.offsetHeight > card.clientHeight - 6;
      });
      for (const card of pending) card.dataset.density = density;
    }
  }
  document.fonts.ready.then(sizeCards);
  // saved only on a click: an unchosen currency stays USD (the old 'canvas-currency' key was written on every load)
  const CUR_KEY = 'currency';
  function setCurrency(cur: 'local' | 'usd', save = false) {
    document.documentElement.dataset.currency = cur;
    root.querySelectorAll<HTMLButtonElement>('[data-currency]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.currency === cur)));
    if (!restoring) sizeCards();
    if (save) try { localStorage.setItem(CUR_KEY, cur); } catch { /* storage unavailable */ }
  }
  root.querySelectorAll<HTMLButtonElement>('[data-currency]').forEach((b) =>
    b.addEventListener('click', () => setCurrency(b.dataset.currency as 'local' | 'usd', true)));
  // the inline script in <head> already chose the initial currency (URL param or saved choice)
  setCurrency(document.documentElement.dataset.currency === 'local' ? 'local' : 'usd');

  /* ---------- look: chart / game, remembered per browser (like a theme switch) ---------- */

  const MODE_KEY = 'canvas-mode';
  // the floating toggle, and on phones its twin in the Explore menu
  const modeBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-mode-toggle]')];
  function setMode(mode: 'chart' | 'game') {
    document.documentElement.dataset.mode = mode;
    for (const b of modeBtns) b.setAttribute('aria-pressed', String(mode === 'game'));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'game' ? '#0a0f1c' : '#fafafa');
    if (!restoring) sizeCards();
    try { localStorage.setItem(MODE_KEY, mode); } catch { /* storage unavailable */ }
  }
  for (const b of modeBtns) b.addEventListener('click', () => setMode(document.documentElement.dataset.mode === 'game' ? 'chart' : 'game'));
  setMode(document.documentElement.dataset.mode === 'game' ? 'game' : 'chart');
  // the toggle floats on the board just under the header, whose height changes with wrapping
  const hud = root.querySelector<HTMLElement>('.hud-top');
  if (hud) new ResizeObserver(() => root.style.setProperty('--hud-h', `${hud.offsetHeight}px`)).observe(hud);

  /* ---------- lenses (e.g. the AI view) ---------- */

  lens = initLens(root, { select, selected: () => selected, frame });

  /* ---------- init ---------- */

  let lastSize = viewport.getBoundingClientRect();
  new ResizeObserver(() => {
    const r = viewport.getBoundingClientRect();
    if (fitted && !selected) {
      lastSize = r;
      fitTo(fitted, fitted === overview || fitted === bounds ? 1.1 : 1);
      return;
    }
    // keep the centre of the screen fixed while the window resizes
    view.x += (r.width - lastSize.width) / 2;
    view.y += (r.height - lastSize.height) / 2;
    lastSize = r;
    apply();
  }).observe(viewport);

  // A link with a hash wins; otherwise come back to where this browser left the map.
  const saved = location.hash ? null : loadState();
  const hash = decodeURIComponent((location.hash || saved?.hash || '').slice(1));
  // Older releases saved the tiny automatic full-map view as an ordinary camera position.
  const oldFit = saved && !saved.frame && !hash && saved.k <= Math.max(MIN_ZOOM, Math.min(saved.w / bounds.w, saved.h / bounds.h));
  if (saved && !hash && (oldFit || saved.frame === 'overview' || saved.frame === 'fit')) {
    fitTo(saved.frame === 'fit' ? bounds : overview);
  } else if (saved && hash.startsWith('group:') && (saved.w !== lastSize.width || saved.h !== lastSize.height)) {
    jumpTo(hash.slice(6));
  } else if (saved) {
    if (hash && !hash.startsWith('group:')) select(hash);
    else if (hash) history.replaceState(null, '', `#${hash}`);
    const r = viewport.getBoundingClientRect();
    view = { k: clamp(saved.k, minZoom(), MAX_ZOOM), x: saved.x + (r.width - saved.w) / 2, y: saved.y + (r.height - saved.h) / 2 };
    apply();
  } else if (hash.startsWith('group:')) jumpTo(hash.slice(6));
  else {
    fitTo(bounds);
    if (hash) select(hash, { updateHash: false, focusView: true });
  }
  restoring = false;
  saveState();
  window.addEventListener('hashchange', () => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('group:')) jumpTo(h.slice(6));
    else if (h !== selected) select(h || null, { updateHash: false, focusView: true });
  });
  root.classList.add('is-ready');
}

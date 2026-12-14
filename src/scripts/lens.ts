/**
 * Lenses: a second story over the same map (e.g. "AI view"). Switching one on lights up the cards and
 * flows that carry it, shows its extra cards, and opens its panel. The what-if slider lives in that
 * panel; its results stay on the cards (as delta chips) while you click around the map.
 *
 * State lives in the URL (?view=ai&gain=2), so a link reproduces the view.
 */
import type { ScenarioPayload } from '../lib/load';
import { both, money as fmtMoney, toHtml } from '../lib/format';
import { SHEET_QUERY } from './sheet';

export interface ScenarioResult {
  gain: number;
  gdp: number;
  wages: number;
  profits: number;
  incomeTax: number;
  corporateTax: number;
  tax: number;
  imports: number;
  /** node id → extra value added (local currency, bn) */
  bySector: Record<string, number>;
}

/** g% more output from the AI-exposed share of each sector. All amounts local currency bn, one year, first round only. */
export function computeScenario(p: ScenarioPayload, gainPct: number): ScenarioResult {
  const g = gainPct / 100;
  const bySector: Record<string, number> = {};
  let gdp = 0, wages = 0;
  for (const s of p.sectors) {
    const dva = g * s.exposure * s.va;
    bySector[s.node] = dva;
    if (s.overlap) continue; // shown on its card, already inside the other industries' totals
    gdp += dva;
    wages += dva * s.wageShare;
  }
  const profits = gdp - wages;
  const incomeTax = wages * p.incomeTaxRate;
  const corporateTax = profits * p.corporateTaxRate;
  return {
    gain: gainPct, gdp, wages, profits, incomeTax, corporateTax,
    tax: incomeTax + corporateTax,
    imports: gdp * p.importsPerVa,
    bySector,
  };
}

interface Hooks {
  /** Open a panel by ref, e.g. "lens:ai". */
  select: (ref: string | null, opts?: { sheet?: 'expand' | 'collapse' | 'keep' }) => void;
  selected: () => string | null;
  /** Frame these node / group ids on screen. */
  frame: (ids: string[], pulse?: boolean) => void;
}

export function initLens(root: HTMLElement, hooks: Hooks) {
  const payloads: Record<string, ScenarioPayload> = JSON.parse(root.querySelector('[data-lens-payload]')?.textContent || '{}');
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-lens-toggle]')];
  const ids = new Set(buttons.map((b) => b.dataset.lensToggle!));
  let view: string | null = null;
  let gain = 0;

  const money = (bn: number, p: ScenarioPayload) => {
    return toHtml(both(`+${fmtMoney(bn, p.currency.symbol)}`, `+${fmtMoney(bn / p.usdRate, '$')}`));
  };

  function syncUrl() {
    const u = new URL(location.href);
    if (view) u.searchParams.set('view', view); else u.searchParams.delete('view');
    if (view && gain > 0) u.searchParams.set('gain', String(gain)); else u.searchParams.delete('gain');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  }

  /** Delta chips on the cards and in an open card panel. */
  function paint() {
    const p = view ? payloads[view] : undefined;
    const r = p && gain > 0 ? computeScenario(p, gain) : null;
    root.classList.toggle('has-scenario', !!r);
    const chip = (node: string): string | null => {
      if (!r || !p) return null;
      if (node in r.bySector) return `${money(r.bySector[node], p)} value added`;
      if (node === p.targets.wages) return `${money(r.wages, p)} wages`;
      if (node === p.targets.tax) return `${money(r.tax, p)} tax`;
      if (node === p.targets.profits) return `${money(r.profits, p)} profits`;
      if (node === p.targets.imports) return `${money(r.imports, p)} imports`;
      return null;
    };
    root.querySelectorAll<HTMLElement>('[data-delta]').forEach((el) => {
      const html = chip(el.dataset.delta!);
      el.hidden = !html;
      if (html) el.innerHTML = html;
    });
    root.querySelectorAll<HTMLElement>('[data-delta-panel]').forEach((el) => {
      const html = chip(el.dataset.deltaPanel!);
      el.hidden = !html;
      if (html) el.innerHTML = `What-if at +${gain}%: ${html}`;
    });
    // the slider panel, if it is open
    root.querySelectorAll<HTMLElement>('[data-scenario]').forEach((sec) => {
      const input = sec.querySelector<HTMLInputElement>('[data-scenario-input]');
      if (input && input.value !== String(gain)) input.value = String(gain);
      if (input) input.style.setProperty('--fill', `${(gain / Number(input.max)) * 100}%`);
      const out = sec.querySelector('[data-scenario-value]');
      if (out) out.textContent = `${gain}%`;
      const set = (k: string, v: number | undefined) => {
        const dd = sec.querySelector<HTMLElement>(`[data-out="${k}"]`);
        if (dd) dd.innerHTML = r && p && v !== undefined ? money(v, p) : '—';
      };
      set('gdp', r?.gdp); set('wages', r?.wages); set('tax', r?.tax); set('imports', r?.imports);
      sec.querySelector<HTMLElement>('[data-scenario-reset]')!.hidden = !r;
      sec.querySelector<HTMLElement>('[data-scenario-hint]')!.hidden = !!r;
    });
  }

  function setView(next: string | null) {
    view = next && ids.has(next) ? next : null;
    if (view) root.dataset.view = view; else delete root.dataset.view;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lensToggle === view)));
    root.querySelectorAll<HTMLElement>('[data-in-lens]').forEach(el =>
      el.toggleAttribute('data-lit', !!view && el.dataset.inLens!.split(' ').includes(view)));
    if (!view || !payloads[view]) gain = 0;
    syncUrl();
    paint();
  }

  function setGain(v: number) {
    const p = view ? payloads[view] : undefined;
    gain = p ? Math.min(p.max, Math.max(0, Math.round(v / p.step) * p.step)) : 0;
    gain = Math.round(gain * 100) / 100;
    syncUrl();
    paint();
  }

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const toggle = t.closest<HTMLElement>('[data-lens-toggle]');
    if (toggle) {
      const id = toggle.dataset.lensToggle!;
      if (view === id) {
        setView(null);
        if (hooks.selected() === `lens:${id}`) hooks.select(null);
      } else {
        setView(id);
        hooks.select(`lens:${id}`, { sheet: 'expand' });
        // side panel: frame the whole story beside it (phones keep the sheet up; its steps frame the map)
        const lit = toggle.dataset.lensFrame;
        if (lit && !matchMedia(SHEET_QUERY).matches) hooks.frame(lit.split(' '), false);
      }
      return;
    }
    const open = t.closest<HTMLElement>('[data-lens-open]');
    if (open) {
      setView(open.dataset.lensOpen!);
      hooks.select(`lens:${open.dataset.lensOpen}`, { sheet: 'keep' });
      return;
    }
    const focus = t.closest<HTMLElement>('[data-focus]');
    if (focus) return hooks.frame(focus.dataset.focus!.split(' '));
    if (t.closest('[data-scenario-reset]')) setGain(0);
  });
  root.addEventListener('input', (e) => {
    const input = (e.target as HTMLElement).closest<HTMLInputElement>('[data-scenario-input]');
    if (input) setGain(Number(input.value));
  });

  const menu = root.querySelector<HTMLDetailsElement>('.explore-menu')!;
  document.addEventListener('click', e => {
    const el = e.target as Element;
    if (!menu.contains(el) || el.closest('button,a')) menu.open = false;
  });
  menu.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      menu.open = false;
      menu.querySelector('summary')!.focus();
    }
  });

  // from the URL: ?view=ai&gain=2
  const q = new URLSearchParams(location.search);
  setView(q.get('view'));
  if (view) setGain(Number(q.get('gain')) || 0);

  return {
    /** The panel content was swapped: fill in its slider and deltas. A lens panel switches its lens on. */
    onPanel(ref: string | null) {
      if (ref?.startsWith('lens:') && view !== ref.slice(5)) setView(ref.slice(5));
      paint();
    },
    view: () => view,
  };
}

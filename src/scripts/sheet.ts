/**
 * On phones and portrait tablets the details panel is a bottom sheet. It opens as a short peek
 * (eyebrow, title, value) so the map stays visible; tapping the peek slides the whole sheet up,
 * the handle slides it back down. On larger screens it is the usual side panel and this does nothing.
 *
 * The sheet always has its full height; the peek is the same sheet moved down (translateY), so
 * expanding is one transform transition rather than a jump in size.
 */
export const SHEET_QUERY = '(max-width: 900px) and (min-height: 501px)';
const SLIDE_MS = 300; // matches the CSS transition on .panel in sheet mode

export function initSheet(panel: HTMLElement, onChange?: () => void) {
  const mq = matchMedia(SHEET_QUERY);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = panel.querySelector<HTMLButtonElement>('[data-sheet-toggle]');
  const isCollapsed = () => panel.classList.contains('is-collapsed');
  const isOpen = () => !panel.hidden && !panel.classList.contains('is-leaving');
  let peek = 0;

  /** Peek height: down to the bottom of the title (or value), plus the peek's bottom padding (it holds the safe area). */
  function measure() {
    if (!isOpen() || !mq.matches) return;
    const parts = panel.querySelectorAll<HTMLElement>('.panel-body > :is(.eyebrow, h2, .panel-value)');
    const last = parts[parts.length - 1];
    if (!last) return;
    // both boxes share the sheet's transform, so their difference is the untransformed distance
    const top = panel.getBoundingClientRect().top;
    const pb = parseFloat(getComputedStyle(panel).paddingBottom) || 0; // 24px + safe area
    peek = Math.ceil(last.getBoundingClientRect().bottom - top + Math.max(16, pb - 8));
    panel.style.setProperty('--peek', `${peek}px`);
  }

  function set(collapsed: boolean) {
    const was = isCollapsed();
    panel.classList.toggle('is-collapsed', collapsed);
    toggle?.setAttribute('aria-expanded', String(!collapsed));
    toggle?.setAttribute('aria-label', collapsed ? 'Show details' : 'Show less');
    if (collapsed) panel.scrollTop = 0;
    measure();
    // let the slide finish before the map re-measures its free area
    if (was !== collapsed && isOpen()) window.setTimeout(() => onChange?.(), reduced.matches ? 0 : SLIDE_MS);
  }

  toggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    set(!isCollapsed());
  });

  return {
    /** Fold to the peek (only on sheet-sized screens). */
    collapse: () => set(mq.matches),
    expand: () => set(false),
    isCollapsed,
    /** Call after the panel is shown or its content changes, so the peek fits the new title. */
    refresh: measure,
    /** True when the panel is a bottom sheet (not a side panel). */
    isSheet: () => mq.matches,
    /** How much of the screen bottom the sheet covers once it settles (not mid-animation). */
    covered: () => (!isOpen() || !mq.matches ? 0 : isCollapsed() ? peek : panel.offsetHeight),
  };
}

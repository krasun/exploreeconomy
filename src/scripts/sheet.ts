/**
 * On phones and portrait tablets the details panel is a bottom sheet. It opens as a short peek
 * (eyebrow, title, value) so the map stays visible; tapping the peek expands it, the handle folds it back.
 * On larger screens it is the usual side panel and this does nothing.
 */
export const SHEET_QUERY = '(max-width: 900px) and (min-height: 501px)';

export function initSheet(panel: HTMLElement, onChange?: () => void) {
  const mq = matchMedia(SHEET_QUERY);
  const toggle = panel.querySelector<HTMLButtonElement>('[data-sheet-toggle]');
  const isCollapsed = () => panel.classList.contains('is-collapsed');

  function set(collapsed: boolean) {
    const was = isCollapsed();
    panel.classList.toggle('is-collapsed', collapsed);
    toggle?.setAttribute('aria-expanded', String(!collapsed));
    toggle?.setAttribute('aria-label', collapsed ? 'Show details' : 'Show less');
    if (collapsed) panel.scrollTop = 0;
    if (was !== collapsed && !panel.hidden) onChange?.();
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
  };
}

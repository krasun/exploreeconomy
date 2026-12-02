/** Closing the details panel: it leaves the way it came in (side panel slides right, sheet slides down), then hides. */

const isLeaving = (panel: HTMLElement) => panel.classList.contains('is-leaving');

/** Play the exit animation, then set `hidden`. While leaving, the panel no longer counts as open. */
export function hidePanel(panel: HTMLElement) {
  if (panel.hidden || isLeaving(panel)) return;
  panel.classList.remove('is-entering');
  panel.classList.add('is-leaving');
  const done = () => {
    panel.removeEventListener('animationend', onEnd);
    if (!isLeaving(panel)) return; // reopened meanwhile
    panel.classList.remove('is-leaving');
    panel.hidden = true;
  };
  const onEnd = (e: AnimationEvent) => { if (e.target === panel) done(); };
  panel.addEventListener('animationend', onEnd);
  window.setTimeout(done, 400); // fallback if animationend never fires (background tab, no animation)
}

/** Stop a running exit (the panel is being reopened). Returns true if it was leaving. */
export function cancelHide(panel: HTMLElement) {
  const was = isLeaving(panel);
  panel.classList.remove('is-leaving');
  return was;
}

/** Open and settled or entering, not on its way out. */
export const panelOpen = (panel: HTMLElement) => !panel.hidden && !isLeaving(panel);

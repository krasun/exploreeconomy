// Deterministic 60 fps capture of the social video: virtual JS clock + manually stepped CSS animations,
// one screenshot per frame. Usage: node capture.mjs [fromFrame] [toFrame]   (needs `astro preview` on :4399)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const PAGE = process.env.URL || 'http://localhost:4399/israel';
const FPS = 60, DT = 1000 / FPS, TOTAL = 900;
const OUT = new URL('./frames/', import.meta.url).pathname;
const from = Number(process.argv[2] ?? 0), to = Number(process.argv[3] ?? TOTAL);
mkdirSync(OUT, { recursive: true });

/* ---------- timeline (frame numbers) ---------- */
const captions = [
  [0, 88, "A whole country's economy on one map"],
  [95, 355, 'See every dependency and money flow, in and out'],
  [365, 425, 'Now explore the impact of AI'],
  [430, 640, 'How could AI play out?'],
  [665, 835, 'Switch to a more playful mode'],
  [845, 900, '<mark>ExploreEconomy</mark>.com'],
];
// cursor moves: [startFrame, endFrame, target] — target is a selector (centre of it) or a function returning {x,y}
const moves = [
  [24, 84, '.node[data-node="households"]'],
  [186, 236, '.node[data-node="government"]'],
  [316, 356, '[data-lens-toggle="ai"]'],
  [412, 440, 'slider:0'],
  [582, 624, '[data-lens-toggle="ai"]'],
  [628, 656, '[data-mode-toggle]'],
  [668, 700, '[data-jump="all"]'],
  [762, 800, '.node[data-node="i-hightech"]'],
];
const clicks = { 90: '.node[data-node="households"]', 240: '.node[data-node="government"]', 360: 'ai', 630: 'ai', 660: 'mode', 705: 'all', 806: '.node[data-node="i-hightech"]' };
const SCROLL = [372, 408]; // scroll the AI panel to the what-if slider
const DRAG = [446, 560, 2]; // drag the slider 0% → 2%
const CURSOR_IN = [14, 30], CURSOR_OUT = [842, 860];

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

/* ---------- browser ---------- */
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 3, reducedMotion: 'no-preference' });
const page = await ctx.newPage();
await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
await page.goto(PAGE, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.clock.runFor(1000);

await page.addStyleTag({ content: `
  /* video camera: slower, smoother moves than the UI's 280/450 ms */
  .world, .viewport { transition: transform 1050ms cubic-bezier(.65,0,.35,1), background-position 1050ms cubic-bezier(.65,0,.35,1), background-size 1050ms cubic-bezier(.65,0,.35,1) !important; }
  #vid-cursor { position: fixed; left: 0; top: 0; z-index: 99999; pointer-events: none; width: 26px; height: 26px; will-change: transform; }
  #vid-ripple { position: fixed; z-index: 99998; pointer-events: none; width: 48px; height: 48px; margin: -24px 0 0 -24px; border-radius: 50%;
    background: rgba(10,114,239,.28); border: 2px solid rgba(10,114,239,.7); opacity: 0; }
  :root[data-mode='game'] #vid-cap { background: #f5c542; color: #0a0f1c; box-shadow: 0 10px 40px rgba(245,197,66,.25); }
  #vid-cap.is-end { background: #fff !important; color: #0a0f1c !important; box-shadow: 0 10px 40px rgba(0,0,0,.35) !important; }
  /* one highlighter stroke over the name, swept left to right (--hl set per frame) */
  #vid-cap mark { color: inherit; padding: 2px 4px; margin-right: 1px; border-radius: 5px;
    background: linear-gradient(#ffd84d, #ffd84d) no-repeat 0 0 / var(--hl, 0%) 100%; }
  #vid-cap { position: fixed; left: 50%; bottom: 36px; z-index: 99997; pointer-events: none; translate: -50% 0;
    padding: 11px 22px; border-radius: 999px; background: rgba(10,15,28,.88); color: #fff; box-shadow: 0 10px 40px rgba(0,0,0,.25);
    font: 600 27px/1.1 'Geist Variable', var(--sans), system-ui, sans-serif; letter-spacing: -.01em; white-space: nowrap; opacity: 0; }
`});
await page.evaluate(() => {
  const c = document.createElement('div');
  c.id = 'vid-cursor';
  c.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2.5 L4 19.5 L8.6 15.3 L11.6 22 L14.6 20.7 L11.7 14.2 L18 14.2 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const r = document.createElement('div'); r.id = 'vid-ripple';
  const cap = document.createElement('div'); cap.id = 'vid-cap';
  document.body.append(c, r, cap);
  // manual animation stepping: every animation is paused and driven by the virtual time
  window.__t = 0;
  window.__step = (t) => {
    window.__t = t;
    for (const a of document.getAnimations()) {
      if (a.__start === undefined) { a.__start = t; a.pause(); }
      const local = t - a.__start;
      const timing = a.effect?.getComputedTiming?.();
      const end = timing?.endTime;
      if (Number.isFinite(end) && local >= end) { a.finish(); continue; }
      a.currentTime = local;
    }
  };
  window.__step(0);
});

async function centre(target) {
  if (target === 'slider:0' || target === 'slider:end') {
    return page.evaluate(() => {
      const r = document.querySelector('[data-scenario-input]').getBoundingClientRect();
      return { x: r.left + 10, y: r.top + r.height / 2, w: r.width };
    });
  }
  return page.evaluate((sel) => {
    const r = document.querySelector(sel).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, target);
}

let cursor = { x: 1040, y: 670 };
let moveFrom = null, moveTo = null;
let ripple = -999;
let sliderBox = null, scrollFrom = 0, scrollTo = 0, scroller = null;

async function act(f) {
  for (const [a, b, target] of moves) {
    if (f === a) { moveFrom = { ...cursor }; moveTo = await centre(target); }
    if (f >= a && f <= b && moveTo) {
      const t = easeInOut(clamp01((f - a) / (b - a)));
      cursor = { x: moveFrom.x + (moveTo.x - moveFrom.x) * t, y: moveFrom.y + (moveTo.y - moveFrom.y) * t };
      await page.mouse.move(cursor.x, cursor.y);
    }
  }
  if (clicks[f]) {
    const c = clicks[f];
    const sel = c === 'ai' ? '[data-lens-toggle="ai"]' : c === 'mode' ? '[data-mode-toggle]' : c === 'all' ? '[data-jump="all"]' : c;
    // the skin switch (mode) is cross-faded in post: see render.sh
    await page.mouse.click(cursor.x, cursor.y);
    ripple = f;
  }
  // scroll the AI panel down to the slider
  if (f === SCROLL[0]) {
    const info = await page.evaluate(() => {
      const input = document.querySelector('[data-scenario-input]');
      let s = input.parentElement;
      while (s && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      s.id ||= 'vid-scroller';
      const sec = input.closest('[data-scenario]') || input;
      const target = s.scrollTop + sec.getBoundingClientRect().top - s.getBoundingClientRect().top - 24;
      return { id: s.id, from: s.scrollTop, to: Math.min(target, s.scrollHeight - s.clientHeight) };
    });
    scroller = info.id; scrollFrom = info.from; scrollTo = info.to;
  }
  if (f >= SCROLL[0] && f <= SCROLL[1] && scroller) {
    const t = easeInOut(clamp01((f - SCROLL[0]) / (SCROLL[1] - SCROLL[0])));
    await page.evaluate(([id, y]) => { document.getElementById(id).scrollTop = y; }, [scroller, scrollFrom + (scrollTo - scrollFrom) * t]);
  }
  // drag the slider
  if (f === DRAG[0] - 4) { sliderBox = await centre('slider:0'); await page.mouse.down(); }
  if (f >= DRAG[0] && f <= DRAG[1] && sliderBox) {
    const max = await page.evaluate(() => Number(document.querySelector('[data-scenario-input]').max));
    const t = easeInOut(clamp01((f - DRAG[0]) / (DRAG[1] - DRAG[0])));
    const x = sliderBox.x + (sliderBox.w - 20) * (DRAG[2] / max) * t;
    cursor = { x, y: sliderBox.y };
    await page.mouse.move(cursor.x, cursor.y);
  }
  if (f === DRAG[1] + 4) await page.mouse.up();
}

async function paintOverlay(f) {
  let capText = '', capOp = 0;
  for (const [a, b, text] of captions) {
    if (f >= a && f < b) {
      capText = text;
      capOp = Math.min(clamp01((f - a) / 12), clamp01((b - f) / 12), 1);
      if (a === 0) capOp = Math.min(1, clamp01((b - f) / 12));
      if (b === TOTAL) capOp = clamp01((f - a) / 12);
    }
  }
  const curOp = f < CURSOR_IN[0] ? 0 : f < CURSOR_IN[1] ? (f - CURSOR_IN[0]) / (CURSOR_IN[1] - CURSOR_IN[0])
    : f < CURSOR_OUT[0] ? 1 : 1 - clamp01((f - CURSOR_OUT[0]) / (CURSOR_OUT[1] - CURSOR_OUT[0]));
  const rp = clamp01((f - ripple) / 24);
  const press = f - ripple >= 0 && f - ripple < 8 ? 0.86 + 0.14 * ((f - ripple) / 8) : 1;
  const hl = easeInOut(clamp01((f - 856) / 24)) * 100; // highlighter sweep on the closing caption
  await page.evaluate(({ x, y, capText, capOp, curOp, rp, press, hl }) => {
    const c = document.getElementById('vid-cursor');
    c.style.transform = `translate(${x - 4}px, ${y - 2}px) scale(${press})`;
    c.style.opacity = curOp;
    const r = document.getElementById('vid-ripple');
    r.style.left = x + 'px'; r.style.top = y + 'px';
    r.style.opacity = rp < 1 ? (1 - rp) * 0.9 : 0;
    r.style.transform = `scale(${0.3 + rp * 1.1})`;
    const cap = document.getElementById('vid-cap');
    if (cap.innerHTML !== capText) { cap.innerHTML = capText; cap.classList.toggle('is-end', capText.includes('<mark')); }
    cap.style.opacity = capOp;
    cap.style.setProperty('--hl', hl + '%');
    cap.style.transform = `translateY(${(1 - capOp) * 10}px)`;
  }, { x: cursor.x, y: cursor.y, capText, capOp, curOp, rp, press, hl });
}

// pre-roll: let the page settle (late re-fits, fonts) before frame 0
const PRE = 150;
for (let i = 0; i < PRE; i++) { await page.clock.runFor(DT); await page.evaluate((t) => window.__step(t), (i + 1) * DT); }
const t0 = Date.now();
for (let f = 0; f < to; f++) {
  await act(f);
  await page.clock.runFor(DT);
  await page.evaluate((t) => window.__step(t), (PRE + f + 1) * DT);
  await paintOverlay(f);
  if (f >= from) {
    await page.screenshot({ path: `${OUT}f_${String(f).padStart(4, '0')}.png`, animations: 'allow', caret: 'hide' });
    if (f % 60 === 0) console.log(`frame ${f} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
}
await browser.close();

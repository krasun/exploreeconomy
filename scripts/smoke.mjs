// Exercise the production output offline. Reuse the project's Playwright installation.
import { createRequire } from 'node:module';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(new URL('./video/package.json', import.meta.url))('playwright');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const { pathname, origin } = new URL(route.request().url());
    if (origin !== 'https://exploreeconomy.test' || pathname.startsWith('/p/')) return route.fulfill({ status: 204 });
    const path = pathname.includes('.') ? pathname : (pathname === '/' ? '/index' : pathname) + '.html';
    return route.fulfill({ path: resolve('dist', '.' + path) });
  });
  for (const name of readdirSync('src/data/canvases').filter(f => f.endsWith('.json'))) {
    const slug = name.slice(0, -5);
    await page.goto('https://exploreeconomy.test/' + slug + '?currency=local');
    await page.waitForSelector('[data-node="government"]', { state: 'attached' });
    const count = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('button[data-node]')];
      const panel = document.querySelector('[data-panel-body]');
      for (const node of nodes.filter(n => !n.dataset.lens)) {
        node.click();
        if (!panel.querySelector('h2') || /\b(NaN|undefined|Infinity)\b/.test(panel.innerText))
          throw Error('Invalid panel ' + node.dataset.node);
      }
      document.querySelector('[data-currency="usd"]')?.click();
      for (const id of ['tour','housing','trade']) {
        document.querySelector(`[data-lens-toggle="${id}"]`).click();
        if (!panel.querySelector('[data-focus]') || !document.querySelector('[data-lit]')) throw Error('Missing guide ' + id);
        if ([...document.querySelectorAll('[data-lens="ai"]')].some(el => el.getClientRects().length)) throw Error('AI visible outside AI view');
      }
      const ai = document.querySelector('[data-lens-toggle="ai"]');
      if (ai) {
        ai.click();
        const input = panel.querySelector('[data-scenario-input]');
        input.value = '2';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (!panel.querySelector('[data-out="gdp"]').innerText.includes('$')) throw Error('Invalid scenario output');
        for (const node of nodes.filter(n => n.dataset.lens)) node.click();
      }
      document.querySelector('[data-open="about"]').click();
      if (!panel.querySelector('a[href="/methodology"]')) throw Error('Missing methodology link');
      return nodes.length;
    });
    assert.deepEqual(errors, [], slug);
    console.log(slug, count, 'cards');
  }
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto('https://exploreeconomy.test/methodology');
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth && !!document.querySelector('h1')));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

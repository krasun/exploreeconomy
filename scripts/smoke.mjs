// Exercise the production output offline. Reuse the project's Playwright installation.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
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
        const toggle = document.querySelector(`[data-lens-toggle="${id}"]`);
        if (id==='housing' && !document.querySelector('[data-group="mortgages"]') && !toggle) continue;
        toggle.click();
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
  const visit = async path => {
    await page.goto('https://exploreeconomy.test' + path);
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth), path);
  };
  await visit('/');
  await page.locator('input').fill('oil fund');
  assert.equal(await page.locator('.country:visible').count(), 1);
  await page.locator('.row-links:visible a:first-child').click();
  await page.locator('[data-panel-body] [data-focus]').first().waitFor();
  await visit('/finland');
  await page.locator('.explore-menu summary').click();
  await page.locator('.explore-menu a[href="/finland/data"]').click();
  await page.locator('#search').fill('gdp_nominal');
  assert.equal(await page.locator('details:visible').count(), 1);
  await visit('/compare?left=canada&right=united-states&year=2024');
  assert.deepEqual(await page.locator('[data-name]').allTextContents(), ['Canada','United States']);
  await page.locator('select[name=year]').selectOption('2025');
  assert.equal(new URL(page.url()).searchParams.get('year'), '2025');
  await page.locator('#trade').click();
  assert.equal(await page.locator('details[open]').getAttribute('id'), 'united-states');
  await page.locator('details[open] a[href="/trade/united-states#canada"]').click();
  assert.equal(await page.locator('details[open]').getAttribute('id'), 'canada');
  await visit('/japan/history/2025');
  assert.equal(await page.locator('tbody tr').count(), Object.keys(JSON.parse(readFileSync('src/data/indicators.json','utf8'))).length);
  await visit('/network?economy=united-arab-emirates&flow=M&cut=25');
  assert.match(await page.locator('#coverage').innerText(), /Partner reports only/);
  assert.equal(await page.locator('#routes path').count(),10);
  await page.selectOption('#economy','taiwan');
  assert.equal(await page.locator('tbody tr').count(),4);
  await page.locator('input[type=range]').press('End');
  assert.equal(await page.locator('#pct').innerText(),'100%');
  await visit('/ar/united-arab-emirates');
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await page.selectOption('#explore select:first-of-type[aria-label]','india');
  assert.equal(await page.locator('#explore [data-peer]').last().textContent(),await page.locator('#explore select[aria-label] option:checked').textContent());
  await page.selectOption('#sector-year','2015');
  await page.waitForFunction(()=>!['…','—'].includes(document.querySelector('[data-index="0"]').textContent));
  assert.equal(await page.locator('[data-year]').first().textContent(),'2015');
  const gain=await page.locator('#explore output').textContent();
  await page.locator('#explore input').first().press('Home');
  assert.notEqual(await page.locator('#explore output').textContent(),gain);
  await visit('/he');
  await visit('/zh/japan');
  await visit('/ireland/history/2024');
  await page.selectOption('#trend','wealth');
  assert.equal(await page.locator('#trends figure:visible').getAttribute('data-series'),'wealth');
  await page.locator('#structure button').click();
  assert.equal(await page.locator('#structure button').textContent(),'Pause');
  await page.locator('#structure button').click();
  await visit('/compare?left=ireland&right=singapore&focus=income');
  assert.ok(await page.locator('tbody tr:visible').count()<20);
  await page.locator('#maps summary').click();
  await page.frameLocator('iframe').first().locator('[data-node=government]').first().waitFor({state:'attached'});
  await visit('/ireland/history/2023/map');
  await page.locator('[data-node=output]').first().evaluate(n=>n.click());
  await page.locator('[data-sheet-toggle]').click();
  assert.match(await page.locator('[data-panel-body]').innerText(),/GDP/);
  await visit('/supply/germany');
  await page.locator('#rounds').fill('20');
  await page.locator('input[type=range]').press('Home');
  assert.match(await page.locator('#impact').innerText(),/€0/);
  await visit('/methodology');
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth && !!document.querySelector('h1')));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

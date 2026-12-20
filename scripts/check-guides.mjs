// Run after astro build. Check the actual rendered routes, including translated alternates.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { langs as languages } from '../src/lib/languages.ts';
import assert from 'node:assert/strict';

const read = (path) => readFileSync(path, 'utf8');
const base = 'https://exploreeconomy.com';
const urls = new Set([...read('dist/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname));
const guides = [...urls].filter((p) => p.split('/').includes('guides'));
const files = new Set(
  readdirSync('dist', { recursive: true })
    .filter((f) => /(^|\/)guides(\/.*)?\.html$/.test(f))
    .map((f) => '/' + f.slice(0, -5)),
);
assert.deepEqual(files, new Set(guides));
const { flows } = JSON.parse(read('src/data/products.json'));
const rankings = new Map();
function checkProducts(slug, html) {
  if (!rankings.has(slug)) {
    const ranks = [new Map(), new Map()];
    for (const [from, partners] of Object.entries(flows)) {
      for (const [to, items] of Object.entries(partners)) {
        if (from !== slug && to !== slug) continue;
        const totals = ranks[from === slug ? 0 : 1];
        for (const [code, value] of Object.entries(items)) totals.set(code, (totals.get(code) ?? 0) + value);
      }
    }
    rankings.set(
      slug,
      ranks.flatMap((t) =>
        [...t]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([code]) => code),
      ),
    );
  }
  const shown = [...html.matchAll(/<small[^>]*>HS (\d\d)<\/small>/g)].map((m) => m[1]);
  assert.deepEqual(shown, rankings.get(slug), slug);
}
const ids = new Map();
const failures = new Set();
let links = 0;
for (const path of guides) {
  const html = read('dist' + path + '.html');
  assert(html.includes('rel="canonical" href="' + base + path + '"'), path);
  assert(!/\b(?:undefined|NaN)\b/.test(html.split('<main')[1].split('</main>')[0]), path);
  const lang = path.split('/')[1];
  const en = languages.includes(lang) ? path.slice(lang.length + 1) : path;
  assert(html.includes('lang="' + (en === path ? 'en' : lang) + '"'), path);
  if (en.endsWith('/exports-and-imports')) checkProducts(en.split('/')[1], html);
  for (const code of ['en', ...languages]) {
    const dest = (code === 'en' ? '' : '/' + code) + en;
    assert(files.has(dest) && html.includes(`hreflang="${code}" href="${base}${dest}"`), dest);
  }
  for (const [, href] of html.matchAll(/<a\s[^>]*?href="([^"]+)"/g)) {
    const url = new URL(href, base + path);
    if (url.origin !== base) continue;
    links++;
    const file = 'dist' + (url.pathname === '/' ? '/index' : url.pathname) + '.html';
    if (!existsSync(file)) {
      if (!url.pathname.includes('.') || !existsSync('dist' + url.pathname)) failures.add(href);
      continue;
    }
    if (!url.hash) continue;
    if (!ids.has(file))
      ids.set(
        file,
        new Set(
          [...read(file).matchAll(/\s(id|data-node)="([^"]+)"/g)].map((m) => (m[1] === 'id' ? m[2] : 'node:' + m[2])),
        ),
      );
    if (!ids.get(file).has(url.hash.slice(1))) failures.add(href);
  }
}
console.log(guides.length, 'guide pages,', links, 'internal links,', failures.size, 'broken destinations');
assert.deepEqual([...failures], []);

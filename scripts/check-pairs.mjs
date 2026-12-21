// Run after npm run build. Derive the expected routes independently of the page generator.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { langs } from '../src/lib/languages.ts';

const read = (path) => readFileSync('dist' + path, 'utf8');
const base = 'https://exploreeconomy.com';
const locales = ['en', ...langs];
const slugs = readdirSync('src/data/history')
  .filter((s) => s.endsWith('.json'))
  .map((s) => s.slice(0, -5))
  .sort();
const sitemap = [...read('/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const routes = new Set(sitemap);
const prefix = (lang) => (lang === 'en' ? '' : '/' + lang);
const expected = ((slugs.length * (slugs.length - 1)) / 2) * locales.length;
assert.equal(sitemap.filter((path) => path.includes('/compare/')).length, expected);
let count = 0;
for (const lang of locales) {
  const root = prefix(lang);
  const directories = new Map(
    slugs.map((slug) => [slug, read(root + '/' + slug + (lang === 'en' ? '/guides' : '') + '.html')]),
  );
  for (const [i, a] of slugs.entries())
    for (const b of slugs.slice(i + 1)) {
      const pair = '/compare/' + a + '-versus-' + b;
      const path = root + pair;
      assert(routes.has(path), path);
      for (const slug of [a, b]) assert(directories.get(slug).includes('href="' + path + '"'), slug + ' → ' + path);
      const html = read(path + '.html');
      assert(html.includes('<html lang="' + lang + '"'), path);
      assert(html.includes('rel="canonical" href="' + base + path + '"'), path);
      for (const other of locales) {
        assert(
          html.includes('hreflang="' + other + '" href="' + base + prefix(other) + pair + '"'),
          path + ' → ' + other,
        );
      }
      const main = html.split('<main')[1].split('</main>')[0];
      assert(!/\b(undefined|NaN|Infinity)\b|\{(year|left|right|a|b)\}/.test(main), path);
      const cells = [...main.matchAll(/<td\b[^>]*>(.*?)<\/td>/gs)];
      assert(cells.length >= 2 && cells.every((m) => m[1].includes('href="https://')), path);
      for (const [, href] of main.matchAll(/<a\s[^>]*?href="(\/[^"]+)"/g)) {
        assert(routes.has(href.split(/[?#]/)[0]), path + ' → ' + href);
      }
      const { config, state } = JSON.parse(main.match(/<script type="application\/json">(.*?)<\/script>/s)[1]);
      assert.equal(config.highlight, a);
      assert.equal(state.peer, b);
      assert(config.metrics[state.metric], path);
      for (const { series } of Object.values(config.metrics))
        for (const slug of [a, b]) {
          assert.equal(series[slug].length, config.years.length);
          assert(series[slug].filter(Number.isFinite).length >= 2, path);
        }
      count++;
    }
}
assert.equal(count, expected);
console.log(count, 'comparison pages checked in', locales.length, 'languages');

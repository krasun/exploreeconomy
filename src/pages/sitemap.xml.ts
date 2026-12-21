import { pairUrls } from '../lib/pairs';
import type { APIRoute } from 'astro';
import { execFileSync } from 'node:child_process';
import supply from '../data/supply.json';
import { langs } from '../lib/languages';
import { annual } from '../lib/annual';
import { canvases } from '../lib/load';
import { getCountry, topicsFor } from '../lib/guides';

/** Date of the last commit touching these files (YYYY-MM-DD), or undefined outside a git checkout. */
function lastmod(files: string[]): string | undefined {
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return d || undefined;
  } catch {
    return undefined;
  }
}

/** Every page: the home page and each country, with the date its data last changed. */
export const GET: APIRoute = ({ site }) => {
  const localized = ['', '/guides', ...canvases.flatMap(({canvas:{slug}}) => [
    '/'+slug, '/'+slug+'/guides', ...topicsFor(getCountry(slug)).map(t=>`/${slug}/guides/${t.id}`),
  ])];
  const pages = [
    ...pairUrls.map(path=>({path,files:['src/components/Comparison.astro','src/lib/pair*','src/lib/guideWords.ts','src/lib/languages.ts','src/data/history']})),
    ...Object.keys(supply).map(slug=>({path:'/supply/'+slug,files:['src/pages/supply','src/data/supply.json']})),
    ...langs.flatMap(lang=>localized.map(s=>({
      path:'/'+lang+s,files:['src/lib/languages.ts',':(literal)src/pages/[lang]','src/lib/guide*','src/components/Guide*','src/data'],
    }))),
    { path: '/', files: ['src/data', 'src/pages/index.astro'] },
    { path: '/network', files: ['src/pages/network.astro','src/data/trade.json'] },
    { path: '/compare', files: ['src/pages/compare.astro', 'src/data/history'] },
    { path: '/methodology', files: ['src/pages/methodology.astro'] },
    { path: '/guides', files: ['src/pages/guides.astro', 'src/lib/guides.ts', 'src/data/history'] },
    ...canvases.flatMap(({canvas:{slug,dataset}}) => ['', ...topicsFor(getCountry(slug)).map(t => '/'+t.id)].map(t => ({
      path: `/${slug}/guides${t}`, files: ['src/lib/guide*', 'src/components/Guide*', 'src/data/products.json', ':(literal)src/pages/[slug]/guides', `src/data/history/${slug}.json`, `src/data/canvases/${slug}.json`, `src/data/datasets/${dataset}.json`],
    }))),
    ...canvases.map(({canvas:{slug}}) => ({ path: '/trade/'+slug, files: ['src/data/trade.json'] })),
    ...canvases.flatMap(({canvas:{slug}}) => Object.keys(annual(slug)?.years ?? {}).flatMap(year => ['', '/map'].map(suffix=>({
      path: `/${slug}/history/${year}${suffix}`, files: [`src/data/history/${slug}.json`, 'src/data/indicators.json','src/lib/edition.ts'],
    })))),
    ...canvases.flatMap((c) => ['', '/read'].map(section => ({
      path: `/${c.canvas.slug}${section}`,
      files: [`src/data/canvases/${c.canvas.slug}.json`, `src/data/datasets/${c.canvas.dataset}.json`],
    }))),
  ];
  const dates = new Map<string, string | undefined>();
  const urls = pages
    .map(({ path, files }) => {
      const key = files.join('|');
      if (!dates.has(key)) dates.set(key, lastmod(files));
      const mod = dates.get(key);
      return `  <url><loc>${new URL(path, site).href}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`;
    })
    .join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml' },
  });
};

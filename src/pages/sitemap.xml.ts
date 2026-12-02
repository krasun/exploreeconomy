import type { APIRoute } from 'astro';
import { canvases } from '../lib/load';

/** Every page (the home page is a copy of the default country, so it is left out): each country. */
export const GET: APIRoute = ({ site }) => {
  const paths = [...canvases.map((c) => `/${c.canvas.slug}`)];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml' },
  });
};

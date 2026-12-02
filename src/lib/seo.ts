/** Page titles, descriptions and structured data for a canvas page. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { RenderCanvas } from './load';

export const SITE_NAME = 'Explore Economies';

/**
 * A country's images, by convention: public/og/<slug>.png (1200×630, social preview) and
 * public/previews/<slug>.jpg (1200×750, home page card). A missing one is left out with a warning,
 * so a new country builds before its screenshots exist.
 */
export function canvasImages(slug: string) {
  const find = (path: string, what: string) => {
    if (existsSync(join(process.cwd(), 'public', path))) return `/${path}`;
    console.warn(`[canvas] ${slug}: no ${what} at public/${path}`);
    return undefined;
  };
  return { og: find(`og/${slug}.png`, 'social preview image'), preview: find(`previews/${slug}.jpg`, 'home page preview') };
}

export function canvasMeta(data: RenderCanvas, site: URL | undefined) {
  const { canvas, dataset: ds, sources } = data;
  const path = `/${canvas.slug}`;
  const title = `${canvas.title}'s economy in ${ds.year}: sectors and money flows · ${SITE_NAME}`;
  const description = `${canvas.description} An interactive map of government, households, businesses, banks and trade, with every figure linked to its source.`;
  const url = site ? new URL(path, site).href : path;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${canvas.title} economy, ${ds.year}`,
    description: canvas.description,
    url,
    temporalCoverage: String(ds.year),
    spatialCoverage: { '@type': 'Place', name: canvas.title },
    isAccessibleForFree: true,
    variableMeasured: [...new Set(sources.map((s) => s.label ?? s.key))].slice(0, 60),
    citation: (canvas.about?.sources ?? []).map((s) => s.url),
  };
  return { path, title, description, jsonLd, image: canvasImages(canvas.slug).og };
}

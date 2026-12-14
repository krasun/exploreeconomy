/** Page titles, descriptions and structured data for a canvas page. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { RenderCanvas } from './load';

export const SITE_NAME = 'Explore Economies';

/**
 * A country's social preview image, by convention public/og/<slug>.png (1200×630). A missing one is
 * left out with a warning, so a new country builds before its screenshot exists.
 */
export function canvasImages(slug: string) {
  const find = (path: string, what: string) => {
    if (existsSync(join(process.cwd(), 'public', path))) return `/${path}`;
    console.warn(`[canvas] ${slug}: no ${what} at public/${path}`);
    return undefined;
  };
  return { og: find(`og/${slug}.png`, 'social preview image') };
}

export function canvasMeta(data: RenderCanvas, site: URL | undefined) {
  const { canvas, dataset: ds, sources } = data;
  const path = `/${canvas.slug}`;
  const period = ds.referencePeriod?.label ?? ds.year;
  const title = `${canvas.title} economy ${period} · ${canvas.tour?.title ?? 'Sectors and money flows'}`;
  const description = `${canvas.description} An interactive map of government, households, businesses, banks and trade, with every figure linked to its source.`;
  const url = site ? new URL(path, site).href : path;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: `${canvas.title} economy, ${period}`,
    description: canvas.description,
    url,
    temporalCoverage: ds.referencePeriod ? `${ds.referencePeriod.start}/${ds.referencePeriod.end}` : String(ds.year),
    spatialCoverage: { '@type': 'Place', name: canvas.title },
    isAccessibleForFree: true,
    creator: { '@type': 'Person', name: 'Dmytro Krasun', url: 'https://dmytrokrasun.com' },
    distribution: ['csv', 'json'].map(format => ({
      '@type': 'DataDownload', encodingFormat: format === 'csv' ? 'text/csv' : 'application/json',
      contentUrl: `${url}/figures.${format}`,
    })),
    variableMeasured: [...new Set(sources.map((s) => s.label ?? s.key))].slice(0, 60),
    citation: (canvas.about?.sources ?? []).map((s) => s.url),
  };
  return { path, title, description, jsonLd, image: canvasImages(canvas.slug).og };
}

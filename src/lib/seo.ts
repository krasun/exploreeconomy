/** Page titles, descriptions and structured data for a canvas page. */
import type { RenderCanvas } from './load';

export const SITE_NAME = 'Explore Economy';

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
  return { path, title, description, jsonLd };
}

import type { APIRoute } from 'astro';
import { canvases } from '../../lib/load';

export function getStaticPaths() {
  return canvases.flatMap(({ canvas, dataset }) => ['csv','json'].map(format =>
    ({ params: { slug: canvas.slug, format }, props: { dataset } })));
}

function quote(value: unknown) {
  const s = String(value ?? '');
  // Keep text from being evaluated as a spreadsheet formula.
  return '"' + (typeof value === 'string' && /^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"';
}

export const GET: APIRoute = ({ params, props }) => {
  const { dataset } = props;
  const csv = params.format === 'csv';
  const fields = ['label','value','unit','period','status','tier','measure','derived','basis','note','source','url'];
  const rows = [['key','currency',...fields], ...Object.keys(dataset.figures).map(key =>
    [key, dataset.currency.code, ...fields.map(field => dataset.figures[key][field] ?? (field === 'tier' ? 'official' : ''))])];
  return new Response(csv ? rows.map(row => row.map(quote).join(',')).join('\r\n') : JSON.stringify(dataset, null, 2), {
    headers: { 'Content-Type': csv ? 'text/csv; charset=utf-8' : 'application/json',
      'Content-Disposition': `attachment; filename="${params.slug}-${dataset.year}.${params.format}"` },
  });
};

import { readFileSync, readdirSync } from 'node:fs';
import { canvasSchema, datasetSchema } from '../src/lib/schema.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const reports = [];
const sources = new Set();
for (const file of readdirSync('src/data/canvases').filter(x => x.endsWith('.json')).sort()) {
  const c = canvasSchema.parse(read('src/data/canvases/' + file));
  const d = datasetSchema.parse(read('src/data/datasets/' + c.dataset + '.json'));
  const f = d.figures;
  const all = Object.values(f);
  const unknown = [];
  const mixed = [];
  for (const [key, v] of Object.entries(f)) {
    sources.add(v.url);
    if (v.period === 'Unspecified') unknown.push(key);
    if (v.period === 'Multiple periods') mixed.push(key);
  }
  const spending = f.general_government_total_expenditure?.value;
  reports.push({ country: c.slug, figures: all.length, derived: all.filter(v => v.derived).length,
    estimates: all.filter(v => v.tier === 'estimate').length, secondary: all.filter(v => v.tier === 'industry').length,
    periodUnspecified: unknown.length, multiplePeriods: mixed.length,
    releaseUnspecified: all.filter(v => v.status === 'unspecified').length,
    budget: spending == null ? 'current only' : 'total', unknown, mixed });
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ reports }, null, 2));
else {
  console.table(reports.map(({ unknown, mixed, ...r }) => r));
  console.log(reports.reduce((n, r) => n + r.figures, 0), 'figures,', sources.size, 'distinct source URLs');
}

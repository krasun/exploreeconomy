import { readFileSync, readdirSync } from 'node:fs';
import { canvasSchema, datasetSchema } from '../src/lib/schema.ts';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const reports = [];
const errors = [];
const sources = new Set();
for (const file of readdirSync('src/data/canvases').filter(x => x.endsWith('.json')).sort()) {
  const c = canvasSchema.parse(read('src/data/canvases/' + file));
  const d = datasetSchema.parse(read('src/data/datasets/' + c.dataset + '.json'));
  const f = d.figures;
  const check = (ok, message) => { if (!ok) errors.push(c.slug + ': ' + message); };
  const all = Object.values(f);
  const unknown = [];
  const mixed = [];
  for (const [key, v] of Object.entries(f)) {
    sources.add(v.url);
    if (v.period === 'Unspecified') unknown.push(key);
    if (v.period === 'Multiple periods') mixed.push(key);
  }
  const ids = new Set();
  for (const e of c.edges) {
    if (e.id) {
      check(!ids.has(e.id), 'duplicate edge ' + e.id);
      ids.add(e.id);
    }
    for (const key of [e.value, e.valueBack].flat().filter(Boolean)) {
      check(e.kind === 'flow' && f[key]?.measure === 'flow' && f[key].value >= 0, 'invalid flow ' + key);
    }
    if ([e.from, e.to].some(x => (typeof x === 'string' ? x.split(':')[0] : x.node) === 'banks')) {
      check(![e.value, e.valueBack].flat().some(k => ['general_government_deficit', 'government_interest_payments_total','split_interest_interest'].includes(k)), 'unallocated government financing assigned to banks');
    }
  }
  const revenue = f.general_government_total_revenue?.value;
  const spending = f.general_government_total_expenditure?.value;
  const balance = f.government_net_lending?.value;
  const deficit = f.general_government_deficit?.value ?? 0;
  const surplus = f.general_government_surplus?.value ?? 0;
  check(deficit >= 0 && surplus >= 0 && !(deficit && surplus) && balance === surplus - deficit, 'budget sign');
  // Published totals can be rounded to tenths or thousandths of a billion.
  if (spending != null) check(Math.abs(revenue - spending - balance) <= Math.max(0.0011, revenue * 0.00015), 'budget reconciliation');
  else check(!!f.general_government_current_expenditure, 'missing spending basis');
  for (const lens of c.lenses) {
    const sc = lens.scenario;
    if (!sc) continue;
    let va = 0;
    for (const s of sc.sectors) {
      const exposure = f[s.exposure];
      check(exposure?.unit === 'percent' && exposure.value >= 0 && exposure.value <= 100, s.exposure);
      check(!([0, 100].includes(exposure?.value) && /suppress|withheld|not meaningful|confidential/i.test(exposure.note)), 'suppressed exposure ' + s.exposure);
      check(f[s.va]?.value > 0 && f[s.wagebill]?.value >= 0, 'invalid sector ' + s.node);
      if (!s.overlap) va += f[s.va].value;
    }
    check(va > 0 && va <= f.va_total.value, 'scenario coverage');
    for (const key of [sc.domesticValueAdded, sc.incomeTaxRate[1], sc.corporateTaxRate[1]]) check(f[key]?.value > 0, 'invalid scenario divisor ' + key);
  }
  reports.push({ country: c.slug, figures: all.length, derived: all.filter(v => v.derived).length,
    estimates: all.filter(v => v.tier === 'estimate').length, secondary: all.filter(v => v.tier === 'industry').length,
    periodUnspecified: unknown.length, multiplePeriods: mixed.length,
    releaseUnspecified: all.filter(v => v.status === 'unspecified').length,
    budget: spending == null ? 'current only' : 'total', unknown, mixed });
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ reports, errors }, null, 2));
else {
  console.table(reports.map(({ unknown, mixed, ...r }) => r));
  console.log(reports.reduce((n, r) => n + r.figures, 0), 'figures,', sources.size, 'distinct source URLs');
  for (const e of errors) console.error(e);
}
if (errors.length) process.exitCode = 1;

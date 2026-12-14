import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { formatFigure, money, pct, ratio, toText } from '../src/lib/format.ts';
import { figureSchema } from '../src/lib/schema.ts';

const read = path => readFileSync(path, 'utf8');
const html = slug => read('dist/' + slug + '.html');
const countries = readdirSync('src/data/canvases').filter(x => x.endsWith('.json')).map(x => x.slice(0, -5));

test('format small amounts, percentages and inverse currency units', () => {
  assert.equal(money(0.037, '€'), '€37m');
  assert.equal(money(-0.000012, '€'), '−€12k');
  assert.equal(money(0.000000002, 'CHF'), 'CHF 2');
  const ds = { currency: { symbol: '¥' }, usdRate: 150 };
  const fmt = (value, unit = 'percent') => toText(formatFigure({ value, unit }, ds), 'usd');
  assert.equal(fmt(-0.0492), '-0.05%');
  assert.equal(fmt(0.02), '0.02%');
  assert.equal(fmt(33), '33%');
  assert.equal(fmt(4.25), '4.25%');
  assert.equal(fmt(2, 'jobs_per_LCU_100m'), '3.0 jobs per $1m');
  assert.equal(fmt(1500, 'LCU_per_m2_month'), '$10/m² a month');
  assert.equal(pct(0.0002), '0.02%');
  assert.throws(() => ratio('a', 'b', { figures: { a: {value: 2}, b: {value: 0} } }, 'test'), /Zero denominator/);
});

test('reject unsupported source links and undocumented derivations', () => {
  const row = { value: 1, unit: 'count', source: 'Table', url: 'https://example.org/table', period: '2025' };
  assert.ok(figureSchema.safeParse(row).success);
  for (const change of [{ url: 'https://example.org/' }, { url: 'invalid' }, { derived: true }, { period: '' }])
    assert.equal(figureSchema.safeParse({ ...row, ...change }).success, false);
});

test('directional trade shares and amounts differ in the UK business panel', () => {
  const panel = html('united-kingdom').split('data-tpl="node:businesses"')[1].split('</template>')[0];
  const rows = [...panel.matchAll(/data-select="edge:trade">([\s\S]*?)<\/button>/g)].map(m => m[1]);
  assert.equal(rows.length, 2);
  assert.match(rows[0], /from Rest of the world.*£913bn.*29%/);
  assert.match(rows[1], /to Rest of the world/);
  assert.notEqual(...rows.map(row => row.match(/class="share-text">([^<]+)/)?.[1]));
  assert.notEqual(...rows.map(row => row.match(/class="cur-local">([^<]+)/)?.[1]));
  assert.doesNotMatch(html('united-kingdom'), /borrows −|deficit of [^£]*−£/);
});

test('every public page has a canonical URL and a sitemap entry', () => {
  const sitemap = read('dist/sitemap.xml');
  assert.equal(sitemap.match(/<loc>/g).length, countries.length * 36 + 4 + 8*(countries.length+1) + 46);
  for (const slug of ['index', 'methodology', ...countries]) {
    const page = html(slug);
    const url = 'https://exploreeconomy.com/' + (slug === 'index' ? '' : slug);
    assert.ok(page.includes('rel="canonical" href="' + url + '"'), slug);
    assert.ok(sitemap.includes('<loc>' + url + '</loc>'), slug);
    assert.doesNotMatch(page, /name="robots" content="noindex"/);
    JSON.parse(page.match(/type="application\/ld\+json">([^<]+)/)[1]);
  }
  assert.match(html('404'), /noindex/);
  assert.match(html('australia'), /2024-07-01\/2025-06-30/);
});

for (const slug of countries) test(slug + ' map output and scenario', () => {
  const page = html(slug);
  assert.ok(existsSync('public/og/' + slug + '.png'));
  assert.ok(!/width:-|\bNaN\b|\bundefined\b|\bInfinity\b|[\uE000-\uE002]/.test(page), slug);
  assert.ok(page.includes('href="/methodology"'));
  const scenario = JSON.parse(page.match(/data-lens-payload>([^<]+)/)[1]).ai;
  if (!scenario) {
    const canvas = JSON.parse(read('src/data/canvases/' + slug + '.json'));
    assert.ok(!canvas.lenses?.some(l => l.scenario));
    assert.ok(page.includes('data-lens-toggle="tour"'));
    return;
  }
  assert.ok(scenario.coverage > 0 && scenario.coverage <= 1);
  for (const s of scenario.sectors) {
    assert.ok(s.exposure >= 0 && s.exposure <= 1);
    if (slug === 'ireland') assert.ok(!['i-infocomm', 'i-finance', 'i-agriculture'].includes(s.node));
    if (slug === 'denmark') assert.notEqual(s.node, 'i-agriculture');
  }
  assert.ok(page.includes('Outstanding balances'));
});

test('all public routes are unique, indexable and on disk', () => {
  const paths = [...read('dist/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(paths).size, paths.length);
  for (const url of paths) {
    const page = html(new URL(url).pathname.slice(1) || 'index');
    assert.ok(page.includes('rel="canonical" href="' + url + '"'), url);
    assert.ok(!page.includes('content="noindex"'), url);
    for (const m of page.matchAll(/href="(\/[^"?#]*)[^"]*"/g)) {
      const target=m[1].slice(1) || 'index';
      assert.ok(existsSync('dist/'+target+(target.includes('.')?'':'.html')), url+' → '+target);
    }
  }
});

test('each edition has comparable series and downloadable map data', () => {
  const indicators = Object.keys(JSON.parse(read('src/data/indicators.json')));
  for (const key of ['gni','hours','labour','median','net','aic','disposable','earn_ses_pub2s']) assert.ok(indicators.includes(key));
  for (const country of countries) {
    const history = JSON.parse(read('src/data/history/'+country+'.json'));
    assert.deepEqual(Object.keys(history.years), Array.from({length:16},(_,i)=>String(2010+i)));
    for (const row of Object.values(history.years)) {
      assert.deepEqual(Object.keys(row), indicators);
      assert.ok(Object.values(row).every(v=>v===null || Number.isFinite(v)));
    }
    const exported = JSON.parse(read('dist/'+country+'/figures.json'));
    const canvas = JSON.parse(read('src/data/canvases/'+country+'.json'));
    const source = JSON.parse(read('src/data/datasets/'+canvas.dataset+'.json'));
    assert.deepEqual(Object.keys(exported.figures), Object.keys(source.figures));
    assert.equal(read('dist/'+country+'/figures.csv').split('\r\n').length, Object.keys(source.figures).length+1);
  }
});

test('trade records cover every other map with independent mirror values and source queries', () => {
  const data = JSON.parse(read('src/data/trade.json'));
  assert.deepEqual(Object.keys(data).sort(), [...countries].sort());
  for (const country of countries) {
    const {code,flows,sources}=data[country];
    assert.equal(Object.keys(flows).length,countries.length-1);
    assert.ok(!(country in flows));
    const page = html('trade/'+country);
    for(const [partner,amounts] of Object.entries(flows)) {
      assert.ok(page.includes('/trade/'+partner+'#'+country));
      for (const flow of ['M','X']) {
        assert.ok(amounts[flow]===null || (Number.isFinite(amounts[flow]) && amounts[flow]>=0));
        if(country==='taiwan'){
          assert.equal(new URL(sources[flow]).hostname,'service.mof.gov.tw');
          continue;
        }
        if(partner==='taiwan') assert.equal(amounts[flow],null);
        const q=new URL(sources[flow]).searchParams;
        assert.equal(q.get('reporterCode'),String(code));
        assert.equal(q.get('period'),'2025');
        assert.equal(q.get('cmdCode'),'TOTAL');
        assert.ok(q.get('flowCode')?.split(',').includes(flow) ?? true);
      }
    }
  }
  assert.notEqual(data.france.flows.germany.X,data.germany.flows.france.M);
});

import { exposure } from '../src/lib/network.ts';
test('network shares use one reporting basis and preserve zero', () => {
  const d=JSON.parse(read('src/data/trade.json'));
  const rows=Object.fromEntries(Object.entries(d).map(([s,r])=>[s,r.flows]));
  const page=html('network');
  for(const slug of countries){
    assert.ok(page.includes('data-id="'+slug+'"'));
    for(const flow of ['X','M']){
      const {ranked,total,hhi,mirror}=exposure(rows,slug,flow);
      assert.ok(total>0 && hhi>0 && hhi<=10000,slug);
      for(const {id,value} of ranked)
        assert.equal(value,mirror?rows[id][slug][flow==='X'?'M':'X']:rows[slug][id][flow]);
    }
  }
  assert.equal(exposure({a:{b:{X:0,M:null}}},'a','X').mirror,false);
});

test('each regional directory and localized profile has a language and direction',()=>{
  for (const lang of ['ar','he','de','es','fr','pt','zh','ja']){
    const dir=['ar','he'].includes(lang)?'rtl':'ltr';
    for(const slug of ['',...countries.map(s=>'/'+s)]){
      const page=html(lang+slug);
      assert.ok(page.includes('lang="'+lang+'" dir="'+dir+'"'));
      assert.equal(page.match(/rel="alternate"/g)?.length,8);
      if(slug) assert.equal(page.match(/<dt[ >]/g)?.length,192);
      assert.doesNotMatch(page,/\bundefined\b|\bNaN\b/);
    }
  }
});

test('supply tables reconcile foreign inputs and link the reverse pair',()=>{
  const all=JSON.parse(read('src/data/supply.json'));
  for(const [s,{flows,total}] of Object.entries(all)){
    assert.ok(Object.values(flows).reduce((n,[v])=>n+v,0)<=total);
    assert.equal(Object.keys(flows).length,45);
    for(const [partner,values] of Object.entries(flows)){
      assert.ok(all[partner].flows[s]);
      assert.ok(values.every(Number.isFinite));
    }
  }
});

test('published structured data is parseable and country downloads belong to the canonical dataset',()=>{
  const urls=[...read('dist/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  for(const url of urls){
    const slug=new URL(url).pathname.slice(1)||'index';
    const ld=JSON.parse(html(slug).match(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)[1]);
    assert.ok(ld.some(v=>v['@type']==='WebSite' && v['@context']==='https://schema.org'));
    if(!countries.includes(slug))continue;
    const dataset=ld.find(v=>v['@type']==='Dataset');
    assert.equal(dataset.url,url);
    assert.ok(dataset.name&&dataset.description&&dataset.temporalCoverage);
    assert.deepEqual(dataset.distribution.map(d=>d.contentUrl),['csv','json'].map(f=>url+'/figures.'+f));
  }
});

test('annual maps are year-specific and resident income uses the published population',()=>{
  for(const slug of countries){
    const data=JSON.parse(read('src/data/history/'+slug+'.json'));
    for(const [year,row] of Object.entries(data.years)){
      const map=html(slug+'/history/'+year+'/map');
      assert.ok(map.includes('data-node="output"'));
      assert.doesNotMatch(map,/\bNaN\b|\bundefined\b|\bInfinity\b/);
      const gni=row['NY.GNP.MKTP.CD'],pop=row['SP.POP.TOTL'];
      assert.equal(row.gni,gni!=null&&pop?gni/pop:null);
    }
  }
});

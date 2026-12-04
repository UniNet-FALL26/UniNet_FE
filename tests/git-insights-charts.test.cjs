const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/git-insights-charts.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: exportsObject, Date, Map, Set, Math });
const u = exportsObject;
const metric = (extra = {}) => ({ status: 'PARTIAL', total: 3, buckets: [], contributors: [], categories: {}, ...extra });
test('unavailable and null totals never become zero', () => {
  assert.equal(u.metricTotal(metric({ status: 'UNAVAILABLE', total: 999 })), null);
  assert.equal(u.metricTotal(metric({ total: null })), null);
  assert.equal(u.metricTotal(metric({ total: 0 })), 0);
});
test('contributor KPI refuses unknown actor totals and preserves top/others ordering', () => {
  const rows = [{ key: '1', count: 1, memberId: 'm', attribution: 'Resolved' }, { key: '2', count: 3, memberId: null, attribution: 'IdentityHistoryMissing' }];
  assert.equal(u.contributorCount(metric({ total: 4, contributors: rows })), 2);
  assert.equal(u.contributorCount(metric({ contributors: [] })), null);
  assert.equal(u.contributorRows(rows, () => 'Member')[0].key, '2');
  assert.match(u.contributorRows(rows, () => 'Member')[0].detail, /Chưa/);
  assert.equal(u.contributorCount(metric({ contributors: [...rows, { key: 'others', count: 4 }] })), null);
  assert.equal(u.contributorCount(metric({ contributors: [{ key: 'unattributed', count: 3 }] })), null);
});
test('heatmap uses Monday UTC rows, week columns and leaves missing days unknown', () => {
  const weeks = u.calendarWeeks([{ start: '2026-11-29T00:00:00Z', count: 1 }, { start: '2026-12-01T00:00:00Z', count: 0 }]);
  assert.equal(weeks.length, 2);
  assert.equal(weeks[0].days[6].date, '2026-11-29');
  assert.equal(weeks[1].days[1].count, 0);
  assert.equal(weeks[1].days[0].count, null);
  assert.equal(weeks[1].month, 'Thg 12/2026');
  assert.equal(u.calendarWeeks([]).length, 0);
});
test('donut ratios use API total, retain zero categories and reject incomplete sums/unknown categories', () => {
  const parts = u.pulseParts(metric({ total: 4, categories: { commit: 3, 'pr.opened': 1, 'issue.closed': 0 } }));
  assert.equal(parts[0].percentage, 75); assert.equal(parts[1].percentage, 25); assert.equal(parts[2].count, 0);
  assert.equal(u.pulseParts(metric({ total: 4, categories: { commit: 3 } })), null);
  assert.equal(u.pulseParts(metric({ categories: { mystery: 3 } })), null);
  assert.equal(u.categoryTotal(undefined, ['commit']), null);
  assert.equal(u.categoryTotal(metric({ total: 4, categories: { commit: 3, 'pr.opened': 1 } }), ['pr.opened', 'pr.merged']), 1);
});
test('date labels are UTC and axis domain remains integer for small counts', () => {
  assert.equal(u.shortDate('2026-12-01T00:00:00Z'), '01/12');
  assert.equal(u.axisMaximum([0, 1]), 4); assert.equal(u.axisMaximum([5]), 8);
  assert.equal(u.integerTick(0.5), ''); assert.equal(u.integerTick(1), '1');
});
test('month boundary label survives a week containing days from two months', () => {
  const weeks = u.calendarWeeks([{ start: '2026-11-29T00:00:00Z', count: 1 }, { start: '2026-11-30T00:00:00Z', count: 1 }, { start: '2026-12-01T00:00:00Z', count: 6 }]);
  assert.equal(weeks[1].month, 'Thg 12/2026');
});
test('short heatmap uses only supplied days, keeps zeros and does not pad whole weeks', () => {
  const buckets = [{start:'2026-12-01T00:00:00Z',count:6},{start:'2026-11-29T00:00:00Z',count:0}];
  const layout = u.heatmapPresentation(buckets);
  assert.equal(layout.mode,'days'); assert.equal(layout.days.length,2);
  assert.equal(layout.days[0].date,'2026-11-29'); assert.equal(layout.days[0].count,0);
  assert.equal(buckets[0].count,6); assert.equal(buckets[0].start,'2026-12-01T00:00:00Z');
  assert.equal(u.heatmapPresentation([]).days.length,0);
});
test('calendar threshold uses UTC date span, not observation count; padding is not an observed day', () => {
  const long = u.heatmapPresentation([{start:'2026-11-01T00:00:00Z',count:1},{start:'2026-12-01T00:00:00Z',count:2}]);
  assert.equal(long.mode,'calendar');
  assert.equal(long.weeks[0].days[0].inRange,false);
  const gap=long.weeks.flatMap(w=>w.days).find(d=>d.date==='2026-11-15');
  assert.equal(gap.inRange,true); assert.equal(gap.count,null);
  const fortnight=Array.from({length:14},(_,i)=>({start:new Date(Date.UTC(2026,11,i+1)).toISOString(),count:i}));
  assert.equal(u.heatmapPresentation(fortnight).mode,'days');
  assert.equal(u.heatmapPresentation([...fortnight,{start:'2026-12-15T00:00:00Z',count:0}]).mode,'calendar');
});

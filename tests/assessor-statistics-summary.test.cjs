const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const exportsModule = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/assessor/AssessmentStatistics.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }
}).outputText, {
  exports: exportsModule,
  require: name => {
    if (name === 'react-native') return require('react-native-web');
    if (name === 'expo-router') return {};
    if (name === '@/services/api' || name === '@/services/assessor.service') return {};
    if (name === '@/components/projects/hub/ProjectHubUI') return { HubIcon: () => null };
    return require(name);
  }
});

const counts = (currentCount, previousCount, growthPercentage) => ({ currentCount, previousCount, difference: currentCount - previousCount, growthPercentage });
const data = {
  weekly: counts(0, 1, -100),
  completedWeekly: counts(0, 2, -100),
  monthly: counts(3, 3, 0),
  completedMonthly: counts(3, 2, 50),
  workload: { activeCount: 0, overdueCount: 0 },
  asOf: '2026-12-24T12:59:00+07:00'
};
function render(sample) {
  return renderToStaticMarkup(React.createElement(exportsModule.AssessmentStatisticsSummary, { data: sample }));
}

test('summary compares actual counts with explicit week and month labels, not percentages or generic periods', () => {
  const html = render(data);
  for (const label of ['Tuần này', 'Tuần trước', 'Tháng này', 'Tháng trước', 'Được giao: tuần này 0, tuần trước 1', 'Hoàn thành: tuần này 0, tuần trước 2', 'Được giao: tháng này 3, tháng trước 3', 'Hoàn thành: tháng này 3, tháng trước 2', 'Trong số ca đang phụ trách', 'Số ca thẩm định được thống kê theo lịch hẹn trong toàn bộ tuần hoặc tháng.']) {
    assert.ok(html.includes(label), label);
  }
  for (const hidden of ['Kỳ này', 'Kỳ trước', '-100%', '+50%', '12:59', 'UTC+7', 'cùng thời điểm tương ứng']) assert.ok(!html.includes(hidden), hidden);
});

test('summary shows zero and nonzero counts as returned, including null growth when prior count is zero', () => {
  const html = render({ ...data, weekly: counts(5, 0, null), workload: { activeCount: 7, overdueCount: 2 } });
  assert.ok(html.includes('Được giao: tuần này 5, tuần trước 0'));
  assert.match(html, /Đang phụ trách[\s\S]*?>7\s*</);
  assert.match(html, /Quá hạn[\s\S]*?>2\s*</);
  assert.ok(!html.includes('null'));
});

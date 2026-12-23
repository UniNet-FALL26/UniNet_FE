const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, mocks = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require(name) {
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
    if (name === 'react-native') return { StyleSheet: { create: v => v }, View: 'View', Text: 'Text', Image: 'Image', Pressable: 'Pressable' };
    return mocks[name] ?? { colors: {}, hubColors: {}, ds: {} };
  } });
  return exports;
}
function strings(node) {
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(strings);
  return node && typeof node === 'object' ? strings(node.props?.children) : [];
}
const { PendingIncome } = load('src/components/wallet/WalletContent.tsx');
test('pending card uses authoritative total, not a sum of the limited list, retaining zero rate and large VND', () => {
  const data = { balance: { available: '0', pendingBalance: '9007199254740993' }, pendingIncomes: [
    { verificationId: 'one', projectTitle: 'Example', amount: '350000', appliedCommissionRate: 0 },
    { verificationId: 'two', projectTitle: 'Historical', amount: '0', appliedCommissionRate: null },
  ] };
  const copy = strings(PendingIncome({ data })).join(' ');
  assert.ok(copy.includes('9.007.199.254.740.993 ₫'));
  assert.ok(copy.includes('350.000 ₫'));
  assert.ok(copy.includes('Tỷ lệ hoa hồng:  0 %'));
  assert.equal(copy.match(/Tỷ lệ hoa hồng/g).length, 1);
  assert.ok(copy.includes('chưa thể rút'));
});
test('old API missing pending fields differs from an explicit zero', () => {
  const old = strings(PendingIncome({ data: { balance: {} } })).join(' ');
  assert.ok(old.includes('—'));
  assert.ok(old.includes('Chưa có dữ liệu chi tiết'));
  const empty = strings(PendingIncome({ data: { balance: { pendingBalance: '0' }, pendingIncomes: [] } })).join(' ');
  assert.ok(empty.includes('0 ₫'));
  assert.ok(empty.includes('Không có hồ sơ'));
});

const details = load('src/components/profile/PortfolioProjectDetails.tsx');
const { ProjectVerificationSummary } = load('src/components/projects/hub/ProjectHubDetailScreen.tsx', {
  '@/components/profile/PortfolioProjectDetails': details,
  './ProjectHubUI': { HubPanel: 'HubPanel', hubColors: {} },
});
test('Hub summary uses assessment status independently of project status or score threshold', () => {
  for (const [verification, label, score] of [
    [undefined, 'Chưa có thông tin thẩm định', null],
    [null, 'Chưa từng đăng ký thẩm định', null],
    [{ status: 'Pending', totalScore: 90, verifiedAt: '2026-12-21T19:00:00Z' }, 'Chờ thẩm định', null],
    [{ status: 'Failed', totalScore: 85 }, 'Không đạt thẩm định', '85'],
    [{ status: 1, totalScore: 0 }, 'Đạt thẩm định', '0'],
    [{ status: 3 }, 'Đã hủy thẩm định', null],
    [{ status: 'other' }, 'Không xác định', null],
  ]) {
    const node = ProjectVerificationSummary({ project: { status: 2, verification } });
    const copy = strings(node).join(' ');
    assert.ok(copy.includes(label), copy);
    assert.equal(copy.includes('Điểm thẩm định:'), score !== null);
    if (score !== null) assert.ok(copy.includes(score));
  }
});
test('Hub summary renders the actual score and verified date without any report or snapshot', () => {
  const copy = strings(ProjectVerificationSummary({ project: { verification: { status: 1, totalScore: 78, verifiedAt: '2026-12-21T19:00:00Z' } } })).join(' ');
  assert.match(copy, /78\s*\/100/);
  assert.match(copy, /22\/12\/2026/);
});

test('missing historical commission snapshot gets actionable Vietnamese report error', () => {
  class ApiError extends Error { constructor(message, status, code) { super(message); this.status = status; this.code = code; } }
  const { reportErrorMessage } = load('src/services/assessor.service.ts', { '@/services/api': { ApiError } });
  assert.equal(reportErrorMessage(new ApiError('Conflict', 409, 'VERIFICATION_COMMISSION_SNAPSHOT_MISSING'), 'fallback'),
    'Giao dịch lịch sử chưa có thông tin hoa hồng. Vui lòng liên hệ bộ phận kế toán để đối soát.');
});

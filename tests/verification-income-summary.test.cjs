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

const versions = load('src/utils/project-versions.ts');
const details = load('src/components/profile/PortfolioProjectDetails.tsx', { '@/utils/project-versions': versions });
const { ProjectVerificationSummary, ProjectVerificationTab, VerificationResultPanel, projectReportAccessKey, projectVersionAccessKey } = load('src/components/projects/hub/ProjectHubDetailScreen.tsx', {
  '@/components/profile/PortfolioProjectDetails': details,
  '@/utils/project-versions': versions,
  '@/hooks/useAssessorProfileLink': { useAssessorProfileLink: () => () => {} },
  '@/store/auth.store': { useAuthStore: () => ({ account: { role: 1 } }) },
  './ProjectHubUI': { HubPanel: 'HubPanel', HubAction: 'HubAction', hubColors: {} },
});
test('version access is independent of dossier access, and public access requires Completed', () => {
  const key = 'viewer:p';
  const project = { id: 'p', isOwner: false, isMember: false, visibility: 1, status: 2 };
  for (const role of [0, 1]) {
    assert.equal(projectVersionAccessKey(project, 'p', key, key, role), key);
    assert.equal(projectReportAccessKey(project, 'p', key, key, role !== 0), null);
    for (const patch of [{ visibility: 0 }, { status: 0 }, { status: 1 }, { status: 3 }])
      assert.equal(projectVersionAccessKey({ ...project, ...patch }, 'p', key, key, role), null);
    assert.equal(projectVersionAccessKey(project, 'p', key, 'old:p', role), null);
    assert.equal(projectVersionAccessKey(project, 'another', key, key, role), null);
    assert.equal(projectVersionAccessKey(project, 'p', null, null, role), null);
  }
  const privateProject = { ...project, visibility: 0, status: 3, isMember: true };
  assert.equal(projectVersionAccessKey(privateProject, 'p', key, key, 0), key);
  assert.equal(projectVersionAccessKey(privateProject, 'p', key, key, 1), null);
  assert.equal(projectVersionAccessKey(project, 'p', key, key, 2), null);
});
test('Hub summary uses assessment status independently of project status or score threshold', () => {
  for (const [status, verification, label, score] of [
    [undefined, undefined, 'Chưa có thông tin thẩm định', null],
    ['NotVerified', null, 'Phiên bản hiện tại chưa thẩm định', null],
    ['Pending', { status: 'Pending', projectVersion: 2, totalScore: 90, verifiedAt: '2026-12-21T19:00:00Z' }, 'Chờ thẩm định', null],
    ['Failed', { status: 'Failed', projectVersion: 2, totalScore: 85 }, 'Không đạt thẩm định', '85'],
    ['Verified', { status: 'Verified', projectVersion: 2, totalScore: 0 }, 'Đạt thẩm định', '0'],
    ['NotVerified', { status: 'Verified', projectVersion: 1, totalScore: 99 }, 'Phiên bản hiện tại chưa thẩm định', null],
    ['other', { status: 'other' }, 'Chưa có thông tin thẩm định', null],
  ]) {
    const node = ProjectVerificationSummary({ project: { status: 2, version: 2, currentVersionVerificationStatus: status, verification } });
    const copy = strings(node).join(' ');
    assert.ok(copy.includes(label), copy);
    assert.equal(copy.includes('Điểm thẩm định:'), score !== null);
    if (score !== null) assert.ok(copy.includes(score));
  }
});
test('Hub summary renders the actual score and verified date without any report or snapshot', () => {
  const copy = strings(ProjectVerificationSummary({ project: { version: 2, currentVersionVerificationStatus: 'Verified', verification: { status: 'Verified', projectVersion: 2, totalScore: 78, verifiedAt: '2026-12-21T19:00:00Z' } } })).join(' ');
  assert.match(copy, /78\s*\/100/);
  assert.match(copy, /22\/12\/2026/);
});

test('partner report button is available only for the passed current version of a public completed project', () => {
  const project = { id: 'p', version: 2, status: 2, visibility: 1, currentVersionVerificationStatus: 'Verified', verification: { id: 'v2', status: 'Verified', projectVersion: 2 } };
  const hasButton = candidate => ProjectVerificationSummary({ project: candidate }).props.children.some(child => child?.props?.title === 'Xem hồ sơ thẩm định');
  assert.ok(hasButton(project));
  assert.ok(!hasButton({ ...project, visibility: 0 }));
  assert.ok(!hasButton({ ...project, status: 1 }));
  assert.ok(!hasButton({ ...project, currentVersionVerificationStatus: 'Failed', verification: { ...project.verification, status: 'Failed' } }));
  assert.ok(!hasButton({ ...project, version: 3 }));
});

test('missing historical commission snapshot gets actionable Vietnamese report error', () => {
  class ApiError extends Error { constructor(message, status, code) { super(message); this.status = status; this.code = code; } }
  const { reportErrorMessage } = load('src/services/assessor.service.ts', { '@/services/api': { ApiError } });
  assert.equal(reportErrorMessage(new ApiError('Conflict', 409, 'VERIFICATION_COMMISSION_SNAPSHOT_MISSING'), 'fallback'),
    'Giao dịch lịch sử chưa có thông tin hoa hồng. Vui lòng liên hệ bộ phận kế toán để đối soát.');
});

test('project report permission requires current viewer membership and rejects stale or partner data', () => {
  const project = { id: 'p', isOwner: false, isMember: false };
  const key = 'student:p';
  assert.equal(projectReportAccessKey(project, 'p', key, key, false), null);
  for (const member of [{ isMember: true }, { isOwner: true }]) {
    const allowed = { ...project, ...member };
    assert.equal(projectReportAccessKey(allowed, 'p', key, key, false), key);
    assert.equal(projectReportAccessKey(allowed, 'p', key, key, true), null);
    assert.equal(projectReportAccessKey(allowed, 'p', key, 'old-student:p', false), null);
    assert.equal(projectReportAccessKey(allowed, 'p', key, null, false), null);
    assert.equal(projectReportAccessKey(allowed, 'different', key, key, false), null);
    assert.equal(projectReportAccessKey(allowed, 'p', null, null, false), null);
  }
});

test('public verification tab retains score, status, assessor and date without rendering a report', () => {
  const project = { id: 'p', isOwner: false, isMember: false, version: 2, currentVersionVerificationStatus: 'Verified', verification: { status: 'Verified', projectVersion: 2, totalScore: 78, verifiedAt: '2026-12-21T19:00:00Z', assessor: { userId: 'assessor', fullName: 'Nguyen Van A' } } };
  const result = { status: 1, reports: [{ findings: 'private report' }] };
  const copy = strings(ProjectVerificationSummary({ project })).join(' ');
  assert.match(copy, /Đạt thẩm định/);
  assert.match(copy, /78\s*\/100/);
  assert.match(copy, /22\/12\/2026/);
  assert.match(copy, /Nguyen Van A/);
  const children = (p, canViewReport) => ProjectVerificationTab({ project: p, canViewReport, result }).props.children;
  const outside = children(project, false);
  assert.equal(outside[0].type, ProjectVerificationSummary);
  assert.ok(!outside[1]);
  assert.ok(!children(project, true)[1], 'even an erroneous permission prop cannot expose the report to a nonmember');
  assert.ok(!children({ ...project, isMember: true }, false)[1], 'cached member data without current access cannot expose the report');
  for (const membership of [{ isOwner: true }, { isMember: true }]) {
    const inside = children({ ...project, ...membership }, true);
    assert.equal(inside[1].type, VerificationResultPanel);
    assert.equal(inside[1].props.result, result);
  }
});

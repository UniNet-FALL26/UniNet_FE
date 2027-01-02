const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/project-versions.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: exportsObject });
const { versionLabel, matchesVersion, currentVerification, currentVersionStatus, isVerifiedPortfolioProject } = exportsObject;
test('version comparison excludes system-managed start/end dates without changing other changes or API data', () => {
  const start = { field: 'details.startDate', before: '2026-12-20', after: '2026-12-01' };
  const end = { field: 'details.actualEndDate', before: null, after: '2026-12-30' };
  const title = { field: 'title', before: 'Old', after: 'New' };
  const documents = { field: 'details.documents', before: [], after: [{ name: 'Report', uploadedAt: '2026-12-30' }] };
  const changes = Object.freeze([start, title, end, documents]);
  const visible = exportsObject.visibleVersionChanges(changes);
  assert.deepEqual(Array.from(visible), [title, documents]);
  assert.equal(changes.length, 4);
  assert.equal(exportsObject.visibleVersionChanges([start, end]).length, 0);
  assert.equal(exportsObject.visibleVersionChanges([]).length, 0);
});
test('version labels never infer legacy version or accept invalid version numbers', () => {
  assert.equal(versionLabel(1), 'v1.0');
  assert.equal(versionLabel(2), 'v2.0');
  for (const value of [null, undefined, 0, -1, 1.2, '2']) assert.equal(versionLabel(value), null);
  assert.equal(matchesVersion(null, null), false);
});
test('new version does not inherit an older assessment or score', () => {
  const summary = { status: 'Verified', projectVersion: 1, totalScore: 80 };
  assert.equal(currentVerification({ version: 2, currentVersionVerificationStatus: 'NotVerified', verification: summary }), null);
  assert.equal(currentVerification({ version: 2, currentVersionVerificationStatus: 'Verified', verification: summary }), null);
  assert.equal(currentVerification({ version: 1, currentVersionVerificationStatus: 'Verified', verification: summary }), summary);
  assert.equal(currentVerification({ version: 1, currentVersionVerificationStatus: 'Pending', verification: summary }), null);
  assert.equal(currentVersionStatus({}), undefined);
  assert.equal(currentVersionStatus({ currentVersionVerificationStatus: 'NotVerified' }), 'NotVerified');
});
test('portfolio only certifies linked projects with matching verified version', () => {
  const p = { projectId: 'p', version: 2, verification: { status: 'Verified', projectVersion: 2, totalScore: 0 } };
  assert.equal(isVerifiedPortfolioProject(p), true);
  assert.equal(isVerifiedPortfolioProject({ ...p, version: 3 }), false);
  assert.equal(isVerifiedPortfolioProject({ ...p, projectId: null }), false);
  assert.equal(isVerifiedPortfolioProject({ ...p, version: null, verification: { status: 'Verified', projectVersion: null } }), false);
  assert.equal(isVerifiedPortfolioProject({ ...p, verification: { status: 'Failed', projectVersion: 2 } }), false);
});
test('snapshot validation rejects a mismatched project, number or snapshot identity', () => {
  const { matchesSnapshot } = exportsObject;
  const detail = { projectId: 'p', projectVersionId: 'snapshot-1', version: 1, currentVersion: 3, project: { id: 'p' } };
  assert.equal(matchesSnapshot(detail, 'p', 1, 'snapshot-1'), true);
  assert.equal(matchesSnapshot(detail, 'p', 1, null), true);
  assert.equal(matchesSnapshot(detail, 'p', 2, 'snapshot-1'), false);
  assert.equal(matchesSnapshot(detail, 'p', 1, 'snapshot-3'), false);
  assert.equal(matchesSnapshot({ ...detail, project: { id: 'other' } }, 'p', 1), false);
  assert.equal(matchesSnapshot({ ...detail, projectVersionId: null }, 'p', 1), false);
});
test('snapshot preview retains personal CV fields, independent content and member role', () => {
  const { portfolioFromSnapshot } = exportsObject;
  const detail = { projectId: 'p', projectVersionId: 'v1', version: 1, currentVersion: 3, project: {
    id: 'p', title: 'Old', logoUrl: 'old.png', technologies: ['C#'], members: [
      { userId: 'another', role: 'Leader', status: 0 }, { userId: 'student', role: 'Developer', status: 0 }
    ], details: { completedAt: '2026-12-01' }
  }, verification: { status: 'Verified', projectVersion: 3, totalScore: 99 } };
  const result = portfolioFromSnapshot(detail, 'student', { featured: true, personalContribution: 'API' });
  assert.equal(result.title, 'Old');
  assert.equal(result.projectVersionId, 'v1');
  assert.equal(result.version, 1);
  assert.equal(result.currentVersion, 3);
  assert.equal(result.role, 'Developer');
  assert.equal(result.verification, null);
  assert.equal(result.featured, true);
  assert.equal(result.personalContribution, 'API');
  assert.equal(portfolioFromSnapshot(detail, 'outsider').role, null);
});
test('history without projectVersionId still allows selecting each version and resolving the snapshot from detail', () => {
  const { versionSelection, matchesHistorySnapshot, portfolioFromSnapshot } = exportsObject;
  const projectId = '4b06b295-96d3-4ea5-8263-8bacfc20ca17';
  // The deployed history response can return a version number without the snapshot UUID.
  const rows = [
    { version: 2, isCurrent: true, verificationStatus: 'NotVerified', verificationId: null, snapshotCapturedAt: null },
    { version: 1, isCurrent: false, verificationStatus: 'Verified', verificationId: 'assessment-1', totalScore: 88.3125 },
  ];
  for (const row of rows) {
    const selected = versionSelection(row);
    assert.equal(selected.version, row.version);
    assert.equal(selected.id, null);
    const detail = { projectId, version: row.version, currentVersion: 2, projectVersionId: 'snapshot-' + row.version, project: { id: projectId, title: 'FairSplit v' + row.version } };
    assert.equal(matchesHistorySnapshot(detail, projectId, selected, row), true);
    assert.equal(portfolioFromSnapshot(detail).projectVersionId, detail.projectVersionId);
    assert.equal(matchesHistorySnapshot({ ...detail, projectVersionId: null }, projectId, selected, row), false);
    assert.equal(matchesHistorySnapshot({ ...detail, version: 3 }, projectId, selected, row), false);
    assert.equal(matchesHistorySnapshot(detail, projectId, selected, { ...row, projectVersionId: 'different-snapshot' }), false);
  }
  assert.equal(versionSelection({ version: 0 }), null);
  assert.equal(versionSelection({ version: 1, projectVersionId: null }).id, null);
  assert.equal(versionSelection({ version: 1, projectVersionId: 'snapshot-1' }).id, 'snapshot-1');
});

test('version detail shows only its own verification above the introduction on desktop and mobile', () => {
  const code = ts.transpileModule(fs.readFileSync('src/app/group/[id]/versions/[version].tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  function render(verification, width, role = 0) {
    const detail = { projectId: 'p', projectVersionId: 'v1', version: 1, currentVersion: 2, createdAt: '2026-12-20',
      project: { id: 'p', title: 'Project', specialization: { name: 'Software Engineering' } }, verification };
    const exports = {};
    const jsx = (type, props) => ({ type, props });
    let stateIndex = 0;
    vm.runInNewContext(code, { exports, require: name => {
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' };
      if (name === 'react') return { useState: initial => [stateIndex++ === 0 ? detail : initial, () => {}], useCallback: callback => callback };
      if (name === 'expo-router') return { useLocalSearchParams: () => ({ id: 'p', version: '1' }), useFocusEffect: () => {}, router: { push: href => navigation.push(href) } };
      if (name === 'react-native') return { View: 'View', Text: 'Text', ScrollView: 'ScrollView', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width }) };
      if (name === '@/store/auth.store') return { useAuthStore: () => ({ account: { id: 'viewer', role }, isAuthenticated: true }) };
      if (name === '@/hooks/useAssessorProfileLink') return { useAssessorProfileLink: () => () => {} };
      if (name === '@/utils/project-versions') return exportsObject;
      if (name === '@/components/projects/hub/ProjectHubUI') return { HubPanel: 'HubPanel', HubAction: 'HubAction', hubColors: {}, ui: {} };
      if (name === '@/components/projects/hub/ProjectVersionBadge') return { ProjectVersionBadge: 'ProjectVersionBadge' };
      if (name === '@/components/assessor/AssignmentDetailContent') return { ProjectDossier: 'ProjectDossier' };
      if (name === '@/components/profile/PortfolioProjectDetails') return { formatVerificationDate: () => null, PortfolioProjectVerificationBadge: 'VerificationBadge', PortfolioProjectScore: 'Score' };
      return {};
    } });
    const route = exports.default();
    const titles = [], nodes = [], navigation = [];
    function visit(node) {
      if (!node) return;
      if (Array.isArray(node)) return node.forEach(visit);
      if (node.type === 'HubPanel') titles.push(node.props.title);
      if (node.type) nodes.push(node);
      visit(node.props?.children);
    }
    visit(route.type(route.props));
    return { titles, nodes, navigation };
  }
  for (const width of [390, 1200]) {
    const verification = { id: 'report-for-v1', status: 'Verified', projectVersion: 1, totalScore: 85 };
    const { nodes, navigation } = render(verification, width);
    const header = nodes.find(node => node.type === 'HubPanel');
    const layout = header.props.children;
    assert.ok(layout.props.children[0].props.children.some(child => child.props?.children === 'Project'));
    assert.equal(layout.props.children[1].props.children[0].props.children, 'Thẩm định');
    assert.equal(layout.props.style[1]?.flexDirection, width >= 1000 ? 'row' : undefined);
    const row = nodes.find(node => node.type === 'View' && node.props.style?.flexDirection === 'row' && Array.isArray(node.props.children) && node.props.children.some(child => child.type === 'VerificationBadge'));
    assert.equal(row.props.children.find(child => child.type === 'Score').props.highlight, true);
    assert.equal(nodes.filter(node => node.type === 'VerificationBadge').length, 1);
    assert.equal(nodes.some(node => node.type === 'Text' && node.props.children === 'Đạt thẩm định'), false);
    assert.equal(nodes.find(node => node.type === 'ProjectVersionBadge').props.showIcon, false);
    const sidebar = nodes.find(node => node.type === 'ProjectDossier' && node.props.column === 'sidebar');
    assert.equal(sidebar.props.hideRecruitment, true);
    assert.equal(sidebar.props.documentsInSidebar, true);
    assert.equal(sidebar.props.versionSavedAt, '2026-12-20');
    nodes.find(node => node.type === 'HubAction' && node.props.title === 'Xem hồ sơ thẩm định').props.onPress();
    assert.equal(navigation[0].pathname, '/group/verification-result/[id]');
    assert.equal(navigation[0].params.id, verification.id);
    assert.equal(navigation[0].params.version, '1');
    assert.equal(navigation[0].params.projectId, 'p');
    assert.ok(render(verification, width, 1).nodes.some(node => node.props.title === 'Xem hồ sơ thẩm định'));
    assert.ok(!render(verification, width, 2).nodes.some(node => node.props.title === 'Xem hồ sơ thẩm định'));
    for (const verification of [null, { status: 'Verified', projectVersion: 2 }, { status: 'Failed', projectVersion: 1 }, { status: 'Pending', projectVersion: 1 }, { status: 'Cancelled', projectVersion: 1 }]) {
      const { nodes: unverified } = render(verification, width);
      assert.ok(!unverified.some(node => node.type === 'VerificationBadge' || node.props.title === 'Xem hồ sơ thẩm định' || node.props.children === 'Thẩm định'));
    }
  }
});

test('published version reports use only the result endpoint and reject missing, failed or mismatched versions', async () => {
  const code = ts.transpileModule(fs.readFileSync('src/components/projects/VerificationResultScreen.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  async function load(status, reportId, outcome, role) {
    const calls = [], state = [];
    const exports = {}, jsx = (type, props) => ({ type, props });
    let index = 0;
    vm.runInNewContext(code, { exports, AbortController, require: name => {
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' };
      if (name === 'react') return { useState: initial => { const n = index++; state[n] = initial; return [initial, value => { state[n] = value; }]; }, useCallback: callback => callback };
      if (name === 'expo-router') return { useLocalSearchParams: () => ({ id: 'report-v1', projectId: 'p', version: '1', versionId: 'snapshot-1' }), useFocusEffect: callback => callback() };
      if (name === '@/store/auth.store') return { useAuthStore: () => ({ account: { id: 'viewer', role } }) };
      if (name === '@/utils/project-versions') return exportsObject;
      if (name === '@/services/api') return { ApiError: class extends Error {} };
      if (name === '@/services/project-hub.service') return { projectHubService: { versionView: async () => ({ projectId: 'p', projectVersionId: 'snapshot-1', version: 1, currentVersion: 2, project: { id: 'p', title: 'Project' }, verification: status && { status, id: reportId, projectVersion: 1 } }) } };
      if (name === '@/services/project-verification.service') return { projectVerificationService: { result: async id => { calls.push(id); return { status: outcome, reports: [] }; } } };
      if (name === '@/hooks/useVerificationReportNames') return { useVerificationReportNames: () => ({}) };
      if (name === './VerificationDossierUI') return { ds: {}, DossierLayout: 'Layout' };
      return {};
    } });
    const route = exports.VerificationResultScreen();
    route.type(route.props);
    await new Promise(resolve => setImmediate(resolve));
    return { calls, state };
  }
  for (const role of [0, 1]) {
    const passed = await load('Verified', 'report-v1', 1, role);
    assert.deepEqual(passed.calls, ['report-v1']);
    assert.equal(passed.state[0].result.status, 1);
    for (const status of [null, 'Failed', 'Pending', 'Cancelled']) {
      const rejected = await load(status, 'report-v1', 1, role);
      assert.equal(rejected.calls.length, 0);
      assert.equal(rejected.state[0], null);
    }
    assert.equal((await load('Verified', 'report-v2', 1, role)).calls.length, 0);
    assert.equal((await load('Verified', 'report-v1', 2, role)).state[0], null);
  }
});

test('assessor links retain the exact version route and project tab, not Community', () => {
  const code = ts.transpileModule(fs.readFileSync('src/hooks/useAssessorProfileLink.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const navigation = {}, pushes = [];
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/detail-navigation.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: navigation, URLSearchParams });
  for (const fixture of [
    { path: '/group/p/versions/1', segments: ['group', '[id]', 'versions', '[version]'], params: { id: 'p', version: '1', versionId: 'snapshot-1' }, expected: '/group/p/versions/1?versionId=snapshot-1' },
    { path: '/group/p', segments: ['group', '[id]'], params: { id: 'p', tab: 'verification' }, expected: '/group/p?tab=verification' },
    { path: '/profile', segments: ['(company)', 'profile'], params: {}, expected: '/(company)/profile' },
  ]) {
    const exports = {};
    vm.runInNewContext(code, { exports, URLSearchParams, require: name => name === 'expo-router' ? { router: { push: value => pushes.push(value) }, usePathname: () => fixture.path, useSegments: () => fixture.segments, useLocalSearchParams: () => fixture.params } : navigation });
    exports.useAssessorProfileLink()('assessor-id');
    assert.equal(pushes.at(-1).params.returnTo, fixture.expected);
    assert.notEqual(pushes.at(-1).params.returnLabel, 'Cộng đồng');
  }
  assert.equal(navigation.safeReturnPath('//evil.example'), undefined);
  assert.equal(navigation.safeReturnPath('/%2fexample.com'), undefined);
  assert.equal(navigation.safeReturnPath('/group/p?tab=verification'), '/group/p?tab=verification');
});

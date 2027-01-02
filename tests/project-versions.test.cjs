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
  function render(verification, width, reportId = null) {
    const detail = { projectId: 'p', projectVersionId: 'v1', version: 1, currentVersion: 2,
      project: { id: 'p', title: 'Project' }, verification };
    const exports = {};
    const jsx = (type, props) => ({ type, props });
    let stateIndex = 0;
    vm.runInNewContext(code, { exports, require: name => {
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' };
      if (name === 'react') return { useState: initial => { const index = stateIndex++; return [index === 0 ? detail : index === 4 ? reportId : initial, () => {}]; }, useCallback: callback => callback };
      if (name === 'expo-router') return { useLocalSearchParams: () => ({ id: 'p', version: '1' }), useFocusEffect: () => {}, router: { push: href => navigation.push(href) } };
      if (name === 'react-native') return { View: 'View', Text: 'Text', ScrollView: 'ScrollView', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width }) };
      if (name === '@/store/auth.store') return { useAuthStore: () => ({ account: { id: 'viewer' }, isAuthenticated: true }) };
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
    const { titles, nodes, navigation } = render(verification, width, verification.id);
    assert.deepEqual(titles.slice(0, 3), ['Project', 'Thẩm định', 'Giới thiệu']);
    const row = nodes.find(node => node.type === 'View' && node.props.style?.flexDirection === 'row' && Array.isArray(node.props.children) && node.props.children.some(child => child.type === 'VerificationBadge'));
    assert.equal(row.props.children.find(child => child.type === 'Score').props.highlight, true);
    assert.equal(nodes.filter(node => node.type === 'VerificationBadge').length, 1);
    assert.equal(nodes.some(node => node.type === 'Text' && node.props.children === 'Đạt thẩm định'), false);
    assert.equal(nodes.find(node => node.type === 'ProjectVersionBadge').props.showIcon, false);
    assert.equal(nodes.find(node => node.type === 'ProjectDossier' && node.props.column === 'sidebar').props.hideRecruitment, true);
    nodes.find(node => node.type === 'HubAction' && node.props.title === 'Xem chi tiết').props.onPress();
    assert.equal(navigation[0].pathname, '/group/verification-result/[id]');
    assert.equal(navigation[0].params.id, verification.id);
    for (const reportId of [null, 'different-report']) {
      assert.equal(render(verification, width, reportId).nodes.some(node => node.props.title === 'Xem chi tiết'), false);
    }
    for (const verification of [null, { status: 'Verified', projectVersion: 2 }, { status: 'Failed', projectVersion: 1 }, { status: 'Pending', projectVersion: 1 }, { status: 'Cancelled', projectVersion: 1 }]) {
      const { titles: unverified } = render(verification, width);
      assert.ok(!unverified.includes('Thẩm định'));
      assert.deepEqual(unverified.slice(0, 2), ['Project', 'Giới thiệu']);
    }
  }
});

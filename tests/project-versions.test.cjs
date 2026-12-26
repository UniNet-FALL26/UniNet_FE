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

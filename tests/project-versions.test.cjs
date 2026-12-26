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

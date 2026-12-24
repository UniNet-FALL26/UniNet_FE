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

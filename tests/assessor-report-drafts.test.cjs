const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const exportsForTest = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/store/assessor-report-drafts.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: exportsForTest });
test('report drafts survive page remounts, stay account-scoped and clear on sign-out', () => {
  const store = exportsForTest.assessorReportDrafts;
  store.set('expert-a:assignment', { findings: 'Work in progress', recommendations: '' });
  assert.equal(store.get('expert-a:assignment').findings, 'Work in progress');
  assert.equal(store.get('expert-b:assignment').findings, '');
  store.remove('expert-a:assignment'); assert.equal(store.get('expert-a:assignment').findings, '');
  store.set('expert-a:assignment', { findings: 'Private draft' }); store.clear(); assert.equal(store.get('expert-a:assignment').findings, '');
});

test('restore drops legacy summary and treats null draft fields as empty', () => {
  const restored = exportsForTest.restoreReportDraft({
    summary: 'Legacy summary', findings: null, recommendations: 'Work in progress', assessment: null,
  });
  assert.deepEqual(Object.keys(restored).sort(), ['assessment', 'findings', 'recommendations']);
  assert.equal(restored.findings, '');
  assert.equal(restored.recommendations, 'Work in progress');
  assert.equal(restored.assessment, null);
});

test('both content fields enforce their trimmed lengths only when applicable', () => {
  const { reportContentFields, reportContent, reportContentError } = exportsForTest;
  assert.equal(reportContentFields.join(','), 'recommendations,findings');
  for (const field of reportContentFields) {
    const max = reportContent[field].maxLength;
    assert.ok(reportContentError(field, '  '));
    assert.equal(reportContentError(field, '  ', false), '');
    assert.equal(reportContentError(field, ' ' + 'a'.repeat(max) + ' '), '');
    assert.ok(reportContentError(field, 'a'.repeat(max + 1), false));
  }
});

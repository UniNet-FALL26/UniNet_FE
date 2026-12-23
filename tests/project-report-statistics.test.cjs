const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, base = 'https://test.example/api', request = async () => ({})) {
  const exports = {};
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  vm.runInNewContext(compiled, {
    exports, URLSearchParams, require: name => {
      if (name === '@/constants/config') return { API_URL: base };
      if (name === '@/services/api') return { ApiError: Error, apiRequest: request };
      throw new Error('unexpected import ' + name);
    }
  });
  return exports;
}
const { canReportProject, projectReportReason, PROJECT_REPORT_REASONS } = load('src/utils/project-report.ts');
const now = Date.parse('2026-12-23T02:00:00Z');
const project = { isOwner: false, status: 1, visibility: 1, recruitment: { status: 1, deadline: '2026-12-24T02:00:00Z' } };

test('only students can report public recruiting projects not owned or verified', () => {
  assert.equal(canReportProject(project, 0, now), true);
  assert.equal(canReportProject({...project, status: 0}, 0, now), true);
  for (const role of [undefined, 1, 2]) assert.equal(canReportProject(project, role, now), false);
  for (const patch of [{ isOwner: true }, { status: 2 }, { status: 3 }, { visibility: 0 },
    { verification: { status: 'Verified' } }, { verification: { status: 1 } },
    { recruitment: null }, { recruitment: { status: 2, deadline: null }},
    { recruitment: { status: 1, deadline: '2026-12-23T02:00:00Z' }}]) {
    assert.equal(canReportProject({...project, ...patch}, 0, now), false);
  }
  assert.equal(canReportProject({...project, recruitment: {status: 1, deadline: null}}, 0, now), true);
});
test('presets submit a concrete reason, Other submits trimmed custom text, no selection stays blank', () => {
  assert.equal(projectReportReason(PROJECT_REPORT_REASONS[0], 'ignored'), PROJECT_REPORT_REASONS[0]);
  assert.equal(projectReportReason('Khác', '  Nội dung khác  '), 'Nội dung khác');
  assert.equal(projectReportReason('Khác', '   '), '');
  assert.equal(projectReportReason('', 'anything'), '');
});
test('new report API posts once to the singular endpoint with reason only; no legacy retry', async () => {
  for (const base of ['https://test.example', 'https://test.example/api']) {
    const calls = [];
    const { projectHubService } = load('src/services/project-hub.service.ts', base, async (path, options) => {
      calls.push({path, options}); return {message: 'Report submitted successfully.'};
    });
    await projectHubService.report('a/b', '  copyright  ');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, (base.endsWith('/api') ? '' : '/api') + '/project-hub/a%2Fb/report');
    assert.equal(calls[0].options.method, 'POST');
    assert.deepEqual(JSON.parse(calls[0].options.body), {reason: 'copyright'});
    assert.equal(calls[0].options.feedback, false);
  }
});
test('statistics use JWT-scoped endpoint with no query parameters and preserve server values', async () => {
  for (const base of ['https://test.example', 'https://test.example/api']) {
    const sample = {weekly: {currentCount: 2, previousCount: 0, difference: 2, growthPercentage: null}};
    const signal = new AbortController().signal;
    const {assessorService} = load('src/services/assessor.service.ts', base, async (path, options) => {
      assert.equal(path, (base.endsWith('/api') ? '' : '/api') + '/assignments/me/statistics');
      assert.equal(options.signal, signal);
      assert.equal(options.feedback, false);
      return sample;
    });
    assert.equal(await assessorService.statistics(signal), sample);
  }
});
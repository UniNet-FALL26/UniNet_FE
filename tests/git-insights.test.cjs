const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, URLSearchParams, Date, require: key => { if (!(key in imports)) throw Error(key); return imports[key]; } });
  return exports;
}
const utils = load('src/utils/git-insights.ts');
const chartUtils = load('src/utils/git-insights-charts.ts');
test('query encodes association IDs and filters without fetching raw pages', () => {
  const ids = ['00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'];
  const query = new URLSearchParams(utils.insightQuery({ startDate: '2026-12-01T00:00:00Z', granularity: 'week', repositoryIds: ids, metrics: ['commits', 'pulse'] }));
  assert.deepEqual(query.getAll('repositoryIds'), ids); assert.deepEqual(query.getAll('metrics'), ['commits', 'pulse']); assert.equal(query.get('granularity'), 'week');
});
test('date input is UTC and rejects invalid calendar dates', () => {
  assert.equal(utils.utcInput('2026-12-01'), '2026-12-01T00:00:00.000Z');
  for (const value of ['2026-02-30', '2026-13-01', '01/12/2026']) assert.throws(() => utils.utcInput(value));
});
test('missing or unavailable data is never presented as verified zero', () => {
  assert.match(utils.insightStatus(), /Chưa đủ/); assert.match(utils.insightStatus({ status: 'UNAVAILABLE' }), /Chưa đủ/);
  assert.match(utils.insightStatus({ status: 'PARTIAL' }), /chưa đầy đủ/);
  assert.match(utils.insightLimitation('RestrictedRepositoriesOmitted'), /hạn chế/);
  assert.doesNotMatch(utils.insightLimitation('internal-error-sensitive-code'), /internal-error/);
});
test('service uses a single authenticated aggregate GET and forwards cancellation', async () => {
  let call; const signal = {};
  const service = load('src/services/git-insights.service.ts', { '@/constants/config': { API_URL: 'https://api.example.test/api' },
    '@/utils/git-insights': utils, '@/services/api': { apiRequest: async (...args) => { call = args; return { projectId: 'fixture' }; } } }).gitInsightsService;
  await service.get('fixture', { startDate: '2026-12-01', granularity: 'day', repositoryIds: [] }, signal);
  assert.match(call[0], /^\/projects\/fixture\/git\/insights\?/); assert.equal(call[1].method, 'GET'); assert.equal(call[1].signal, signal); assert.equal(call[1].cache, 'no-store');
});
test('invalid repository filters reject before requesting', () => {
  assert.throws(() => utils.insightQuery({ startDate: '2026-12-01', granularity: 'day', repositoryIds: ['foreign/raw path'] }));
});

test('hook isolates account/project/filter generations and aborts stale requests', async () => {
  let saved, effect, cleanup, dependencies, user = { id: 'user-a' }, deferred;
  const pending = [];
  const react = { useState: initial => [saved ?? initial, value => { saved = value; }], useEffect: (callback, deps) => {
    if (JSON.stringify(dependencies) !== JSON.stringify(deps)) { cleanup?.(); dependencies = deps; effect = callback; }
  } };
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/hooks/useGitInsights.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const imports = { react, '@/store/auth.store': { useAuthStore: () => ({ account: user, isAuthenticated: !!user }) },
    '@/services/git-insights.service': { gitInsightsService: { get: (project, filter, signal) => new Promise(resolve => { deferred = resolve; pending.push({ project, signal }); }) } } };
  vm.runInNewContext(source, { exports, JSON, AbortController, require: key => imports[key] });
  const filter = { startDate: '2026-12-01', granularity: 'day', repositoryIds: [] };
  const render = (project = 'a', gen = 0) => { const state = exports.useGitInsights(project, filter, gen); if (effect) { cleanup = effect(); effect = null; } return state; };
  assert.equal(render().loading, true); deferred({ projectId: 'a', metrics: {} }); await Promise.resolve();
  assert.equal(render().data.projectId, 'a');
  assert.equal(render('b').data, undefined); assert.equal(pending[0].signal.aborted, true);
  deferred({ projectId: 'wrong-project' }); await Promise.resolve(); assert.match(render('b').error, /không thuộc/);
  user = { id: 'user-b' }; assert.equal(render('b').data, undefined);
  user = null; const loggedOut = render('b'); assert.equal(loggedOut.data, undefined); assert.equal(loggedOut.loading, false); assert.equal(pending.at(-1).signal.aborted, true);
});

test('dashboard renders loading, error and unavailable states without presenting unknown totals', () => {
  let result = { loading: true };
  const element = (type, props) => typeof type === 'function' ? type(props) : { type, props };
  const runtime = { jsx: element, jsxs: element };
  const native = Object.fromEntries(['ActivityIndicator', 'Pressable', 'ScrollView', 'Text', 'TextInput', 'View'].map(name => [name, name]));
  native.Platform = { OS: 'web' };
  native.StyleSheet = { create: value => value };
  const imports = { react: { useState: value => [typeof value === 'function' ? value() : value === false ? true : value, () => {}] }, 'react/jsx-runtime': runtime,
    'react-native': native, '@/hooks/useGitInsights': { useGitInsights: () => result }, '@/utils/git-insights': utils,
    '@/utils/project-members': { projectDisplayMembers: () => [] }, '../hub/ProjectHubUI': { HubAction: 'HubAction', HubIcon: 'HubIcon', hubColors: {} }, '@/utils/git-insights-charts': chartUtils, './GitInsightsCharts': load('src/components/projects/insights/GitInsightsCharts.tsx', { react: { useState: value => [value, () => {}] }, 'react/jsx-runtime': runtime, 'react-native': native, 'react-native-chart-kit/v2': { BarChart: 'BarChart', PieChart: 'PieChart' }, '@/utils/git-insights-charts': chartUtils, '@/utils/git-insights': utils, '../hub/ProjectHubUI': { HubIcon: 'HubIcon', hubColors: {} } }) };
  const exports = {};
  // Reproduce a browser in UTC+7: an unspecified timezone must not be labelled UTC.
  class LocalDisplayDate extends Date {
    toLocaleString(locale, options) { return options?.timeZone === 'UTC' ? '11:00:00' : '18:00:00'; }
  }
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/projects/insights/ProjectGitInsightsPanel.tsx', 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, Date: LocalDisplayDate, Object, Math, require: key => imports[key] });
  const render = () => JSON.stringify(exports.ProjectGitInsightsPanel({ project: { id: 'fixture' } }));
  assert.match(render(), /Đang tải Git Insights/);
  result = { loading: false, error: 'Không có quyền' }; assert.match(render(), /Không có quyền/);
  result = { loading: false, data: { asOf: '2026-12-02T11:00:00Z', startDate: '2026-11-01', endDate: '2026-12-03', repositories: [], coverage: { observations: 0, excludedEvidence: 0,
    restrictedRepositories: 1, incompleteScopes: 0, limitations: ['RestrictedRepositoriesOmitted'] }, metrics: {
      commits: { status: 'UNAVAILABLE', total: 999, buckets: [] } } } };
  const tree = render(); assert.match(tree, /[Kk]hông phải điểm Contribution/); assert.match(tree, /Chưa đủ evidence/);
  assert.doesNotMatch(tree, /999/); assert.match(tree, /hạn chế quyền/);
  assert.match(tree, /11:00:00/); assert.doesNotMatch(tree, /18:00:00/);
});

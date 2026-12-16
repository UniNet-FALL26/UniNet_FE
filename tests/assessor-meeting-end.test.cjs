const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, imports) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, URL, require: name => imports[name] || {} });
  return exports;
}
function render(start, end, status = 0, report = null, scheduledStartAt = '2026-11-02T08:00:00Z', assignedToUserId = 'profile') {
  const key = 'user:assignment';
  const draftStore = load('src/store/assessor-report-drafts.ts', {});
  const states = [{ key, data: { meetingStartAt: start, meetingEndAt: end, joinUrl: 'https://meet.example' } }, { key, data: { assignment: { id: 'assignment', status, scheduledStartAt, assignedToUserId }, report, project: { title: 'Project', projectField: 'Field' } } }, '', '', false, 0, { key, fields: draftStore.emptyAssessorDraft() }, false];
  const calls = [];
  const element = (type, props) => ({ type, props });
  const screen = load('src/app/(assessor)/assessor-assessments/[id].tsx', {
    react: { useState: () => [states.shift(), () => {}], useRef: () => ({ current: false }), useCallback: fn => fn, useEffect: () => {}, useLayoutEffect: () => {} },
    'react/jsx-runtime': { jsx: element, jsxs: element },
    'expo-router': { useLocalSearchParams: () => ({ id: 'assignment' }), useFocusEffect: () => {} },
    'react-native': { useWindowDimensions: () => ({ width: 1000 }) },
    '@/components/assessor/AssignmentDetailContent': { DetailHeader: 'DetailHeader', detailTabs: () => [{ key: 'schedule' }, { key: 'info' }] },
    '@/store/auth.store': { useAuthStore: () => ({ account: { id: 'user', profile: { id: 'profile' } } }) },
    '@/components/assessor/assessor-ui': { assessorDetailStyles: {}, assessorDate: () => '' },
    '@/hooks/useScheduleClock': { useScheduleClock: () => Date.parse('2026-11-02T08:00:00Z') },
    '@/utils/verification-date': { scheduleTimestamp: Date.parse },
    '@/services/assessor.service': { assessorService: { meetingAction: async (...args) => { calls.push(args); } } },
    '@/store/assessor-report-drafts': draftStore,
  }).default;
  const nodes = [];
  function walk(node) { if (Array.isArray(node)) node.forEach(walk); else if (node && typeof node === 'object') { nodes.push(node); walk(node.props?.children); } }
  const detail = screen();
  walk(detail.type(detail.props));
  return { nodes, calls };
}
test('scheduled boundary enables room creation but end requires a started meeting', () => {
  const { nodes } = render(null, null);
  assert.ok(nodes.some(n => n.props?.title === 'Tạo / lấy phòng họp'));
  assert.ok(!nodes.some(n => n.props?.title === 'Kết thúc buổi thẩm định'));
  for (const [schedule, assignee] of [['2026-11-02T08:00:00.001Z', 'profile'], ['invalid', 'profile'], ['2026-11-02T08:00:00Z', 'other']]) {
    const hidden = render(null, null, 0, null, schedule, assignee).nodes;
    assert.ok(!hidden.some(n => n.props?.title === 'Tạo / lấy phòng họp'));
  }
});
test('meeting API start enables end action even if assignment timestamps are missing', async () => {
  const { nodes, calls } = render('2026-11-02T08:00:00Z', null);
  const button = nodes.find(n => n.props?.title === 'Kết thúc buổi thẩm định');
  assert.equal(button.props.disabled, false);
  button.props.onPress();
  assert.equal(JSON.stringify(calls), JSON.stringify([['assignment', 'end']]));
  assert.equal(nodes.some(n => n.props?.title === 'Bắt đầu buổi thẩm định'), false);
});
test('ended or inactive assignments do not offer end action', () => {
  for (const args of [['start', 'end'], ['start', null, 3]]) assert.equal(render(...args).nodes.some(n => n.props?.title === 'Kết thúc buổi thẩm định'), false);
});
test('drafts are available on active assignments before and during meetings', () => {
  const canReport = (...args) => render(...args).nodes.find(n => n.type === 'DetailHeader').props.canReport;
  assert.equal(canReport(null, null), true);
  assert.equal(canReport('start', null), true);
  assert.equal(canReport('start', 'end'), true);
  assert.equal(canReport('start', null, 2), true);
  assert.equal(canReport('start', null, 3), false);
  assert.equal(canReport('start', null, 0, { findings: 'Submitted' }), false);
});
test('end action posts to verificator meeting endpoint without a body', async () => {
  const calls = [];
  const { assessorService } = load('src/services/assessor.service.ts', { '@/services/api': { apiRequest: async (...args) => calls.push(args) } });
  await assessorService.meetingAction('id/encoded', 'end');
  assert.equal(calls[0][0], '/verificator/assignments/id%2Fencoded/meeting/end');
  assert.equal(calls[0][1].method, 'POST');
  assert.equal(calls[0][1].body, undefined);
});

test('report draft and final submission use their own API methods and payloads', async () => {
  const calls = [];
  let draft;
  const { assessorService } = load('src/services/assessor.service.ts', { '@/services/api': {
    apiRequest: async (path, options) => {
      calls.push([path, options]);
      if (options.method === 'PUT') draft = JSON.parse(options.body);
      if (options.method === 'POST') return { outcome: 2, assessment: { totalScore: 0 } };
      return { draft };
    },
  } });
  const fields = { findings: '', recommendations: '', assessment: {
    rubricVersion: '1', scores: [{ code: 'quality', score: null, reason: '' }],
    conditions: [{ code: 'core', passed: null, reason: '' }],
  } };
  await assessorService.saveDraft('id/encoded', fields);
  const signal = new AbortController().signal;
  assert.deepEqual((await assessorService.getDraft('id/encoded', signal)).draft, fields);
  assert.equal(calls[0][0], '/reports/assignments/id%2Fencoded/draft');
  assert.equal(calls[1][0], calls[0][0]);
  assert.equal(calls[1][1].signal, signal);
  fields.assessment.scores[0] = { code: 'quality', score: 0, reason: 'No working demo' };
  fields.assessment.conditions[0] = { code: 'core', passed: false, reason: 'Core feature failed' };
  const result = await assessorService.report({ assignmentId: 'id/encoded', ...fields });
  assert.equal(calls[2][0], '/reports');
  assert.equal(calls[2][1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[2][1].body), { assignmentId: 'id/encoded', ...fields });
  assert.equal(result.outcome, 2);
  assert.equal(result.assessment.totalScore, 0);
});

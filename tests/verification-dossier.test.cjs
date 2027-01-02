const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, Date, Intl, AbortController, setTimeout, clearTimeout, require: name => name in imports ? imports[name] : name === '@/components/projects/hub/ProjectVersionBadge' ? { ProjectVersionBadge: () => null } : name === './verification-dossier' ? load('src/utils/verification-dossier.ts') : name === '@/utils/project-versions' ? load('src/utils/project-versions.ts') : require(name) });
  return exports;
}
const helper = load('src/utils/verification-dossier.ts');
const detail = changes => ({ verification: { id: 'v', projectId: 'project', status: 0, bookingStatus: 0 }, assignments: [], payments: [], meetingEndAt: null, ...changes });
test('cancellation matches backend assignment, meeting, schedule and finalization locks', () => {
  const now = Date.parse('2026-10-22T10:00:00Z');
  assert.equal(helper.canCancelVerification(detail(), now), true);
  for (const patch of [{ assignments: [{ status: 3 }] }, { meetingStartAt: '2026-10-22' }, { meetingEndAt: '2026-10-22' }, { finalResult: { finalizedAt: '2026-10-22' } }, { verification: { status: 1 } }, { verification: { status: 0, bookingStatus: 2, scheduledStartAt: '2026-10-21' } }]) {
    assert.equal(helper.canCancelVerification(detail(patch), now), false);
  }
  assert.equal(helper.canCancelVerification(detail({ verification: { status: 0, bookingStatus: 3, scheduledStartAt: '2026-10-21' } }), now), true);
  // Cancel and refund are separate policies: a paid future, unassigned booking can still be cancelled.
  assert.equal(helper.canCancelVerification(detail({ payments: [{ status: 1 }] }), now), true);
});
test('payment success and a cancelled assignment never fabricate completed verification', () => {
  const steps = helper.dossierSteps(detail({ verification: { status: 0, bookingStatus: 2 }, payments: [{ status: 1 }], assignments: [{ status: 3 }] }));
  assert.equal(steps[1].done, true);
  assert.equal(steps[2].done, false);
  assert.equal(steps[4].done, false);
});

test('paid progress distinguishes pending booking, manual review and confirmed booking', () => {
  const step = (bookingStatus, status = 1, requiresManualReview = false) => helper.dossierSteps(detail({ verification: { status: 0, bookingStatus }, payments: [{ status, requiresManualReview }] }))[1];
  assert.equal(step(3).done, false);
  assert.equal(step(3).statusText, 'Đã thanh toán · Chờ xác nhận lịch');
  assert.match(step(3, 1, true).statusText, /Đã thanh toán · Cần hỗ trợ/);
  assert.equal(step(2, 1, true).done, false);
  assert.equal(step(2).done, true);
  assert.equal(step(2).statusText, 'Đã thanh toán và xác nhận lịch');
  assert.doesNotMatch(step(3, 0, true).statusText, /Đã thanh toán/);
});
test('result and cancellation use actual backend routes, body and abort signal', async () => {
  const calls = [];
  const api = load('src/services/project-verification.service.ts', {
    '@/constants/config': { API_URL: 'https://test/api' },
    '@/services/api': { apiRequest: async (...args) => { calls.push(args); return { status: 2, reports: [] }; } },
  }).projectVerificationService;
  const controller = new AbortController();
  await api.result('v/1', controller.signal);
  await api.cancel('v/1', '  Không còn nhu cầu  ');
  assert.equal(calls[0][0], '/projects/verifications/v%2F1/result');
  assert.equal(calls[0][1].signal, controller.signal);
  assert.equal(calls[1][0], '/projects/verifications/v%2F1/cancel');
  assert.equal(calls[1][1].method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[1][1].body), { reason: 'Không còn nhu cầu' });
});
test('project details find a final report behind pending or cancelled dossiers', async () => {
  const signal = new AbortController().signal;
  for (const status of [0, 1, 2, 3, 4]) {
    const calls = [];
    const result = { status, finalizedAt: '2026-11-18', reports: [] };
    const api = load('src/services/project-verification.service.ts', {
      '@/constants/config': { API_URL: 'https://test/api' },
      '@/services/api': { apiRequest: async (url, options) => {
        assert.equal(options.signal, signal);
        assert.equal(options.feedback, false);
        calls.push(url);
        if (url.endsWith('page=1&pageSize=20')) return { totalPages: 2, verifications: [{ id: 'pending', status: 0 }, { id: 'cancelled', status: 3 }] };
        if (url.endsWith('page=2&pageSize=20')) return { totalPages: 2, verifications: [{ id: 'older', status }] };
        assert.equal(url, '/projects/verifications/older/result');
        return result;
      } },
    }).projectVerificationService;
    const final = status === 1 || status === 2;
    assert.equal(await api.latestFinalResult('project', signal), final ? result : null);
    assert.equal(calls.length, final ? 3 : 2);
  }
});
test('latestFinalResult selects newest failed dossier over older passed/failed dossiers', async () => {
  const signal = new AbortController().signal;
  const calls = [];
  const newestResult = { status: 2, finalizedAt: '2026-11-28T10:00:00Z', reports: [{ id: 'r4', summary: 'Thiếu dữ liệu', findings: null, recommendations: null, submittedAt: '2026-11-28T10:00:00Z', assessment: { totalScore: null, outcome: 2, rubric: { code: 'r', version: '1', passingScore: 65, criteria: [], conditions: [] }, scores: [], conditions: [] } }] };
  const api = load('src/services/project-verification.service.ts', {
    '@/constants/config': { API_URL: 'https://test/api' },
    '@/services/api': { apiRequest: async url => {
      calls.push(url);
      if (url.endsWith('page=1&pageSize=20')) {
        return { totalPages: 1, verifications: [{ id: 'newest-failed', status: 2 }, { id: 'older-passed', status: 1 }, { id: 'oldest-failed', status: 2 }] };
      }
      assert.equal(url, '/projects/verifications/newest-failed/result');
      return newestResult;
    } },
  }).projectVerificationService;
  assert.equal(await api.latestFinalResult('project', signal), newestResult);
  assert.equal(calls.length, 2);
});
test('history requests the selected page without discarding server pagination', async () => {
  const api = load('src/services/verification-payment.service.ts', {
    '@/constants/config': { API_URL: 'https://test/api' },
    '@/services/api': { apiRequest: async url => { assert.equal(url, '/project-verifications/v/payments?page=3&pageSize=10'); return { page: 3, totalPages: 5, transactions: [] }; } },
  }).verificationPaymentService;
  assert.equal((await api.history('v', undefined, 3)).totalPages, 5);
});
function loadReportContent(box) {
  return load('src/components/assessor/AssignmentDetailContent.tsx', {
    '@/components/profile/ProfileSkillIcon': { ProfileSkillIcon: box },
    'react-native': { Text: box, View: box, Pressable: box, StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width: 400 }) },
    'expo-symbols': { SymbolView: () => null },
    './assessor-ui': { assessorDate: value => value },
    '@/constants/colors': { colors: {} },
  });
}

function renderResult(snapshot, { assignmentId, draft } = {}) {
  const box = ({ children }) => React.createElement('div', null, children);
  const reportContent = loadReportContent(box);
  let stateIndex = 0;
  const screen = load('src/components/projects/VerificationResultScreen.tsx', {
    react: { ...React, useState: initial => React.useState(stateIndex++ === 0 && draft ? draft : initial) },
    '@/components/assessor/AssignmentDetailContent': reportContent,
    '@/services/assessor.service': {},
    '@/services/project-hub.service': {},
    '@/services/project-verification.service': {},
    '@/services/api': { ApiError: Error },
    'react-native': { Text: box, View: box },
    'expo-router': { useLocalSearchParams: () => ({ id: 'v', assignmentId }), useFocusEffect() {} },
    '@/components/ui/Button': { Button: ({ title }) => React.createElement('button', null, title) },
    '@/hooks/useVerificationDossier': { useVerificationDossier: () => ({ loading: false, refresh() {}, ...snapshot }) },
    '@/store/auth.store': { useAuthStore: () => ({ account: { id: 'viewer' } }) },
    '@/hooks/useVerificationReportNames': { useVerificationReportNames: () => ({}) },
    '@/utils/verification-report-names': load('src/utils/verification-report-names.ts'),
    '@/utils/project-verification': load('src/utils/project-verification.ts'),
    '@/utils/verification-dossier': helper,
    './VerificationDossierUI': { DossierLayout: box, DossierCard: ({ title, children }) => React.createElement('section', null, title, children), ds: {}, verificationDate: value => value || 'Chưa có' },
  });
  return renderToStaticMarkup(React.createElement(screen.VerificationResultScreen));
}
test('readable drafts only belong to active or overdue assignments in pending dossiers', () => {
  const assignments = [
    { id: 'active', status: 0, hasReportDraft: true },
    { id: 'overdue', status: 2, hasReportDraft: true },
    { id: 'replaced', status: 3, hasReportDraft: true },
    { id: 'completed', status: 1, hasReportDraft: true },
    { id: 'submitted', status: 0, hasReportDraft: true, report: { id: 'r' } },
    { id: 'empty', status: 0, hasReportDraft: false },
  ];
  assert.equal(helper.readableDraftAssignments(detail({ assignments })).map(a => a.id).join(','), 'active,overdue');
  for (const status of [1, 2, 3]) assert.equal(helper.readableDraftAssignments(detail({ verification: { status }, assignments })).length, 0);
});
test('student report screen shows a saved draft with or without an explicit assignment link, never as a final result', () => {
  const assessmentRubric = { code: 'r', version: '2', passingScore: 65, criteria: [{ code: 'c', name: 'Kiểm thử', weight: 100 }], conditions: [{ code: 'condition', description: 'Điều kiện mẫu' }] };
  const snapshot = { detail: detail({ assignments: [{ id: 'a', status: 0, hasReportDraft: true }], assessmentRubric }), result: null };
  const draft = { assignmentId: 'a', savedAt: '2026-12-18', draft: { findings: 'Kết quả đang soạn', recommendations: 'Khuyến nghị nháp', assessment: { rubricVersion: '2', scores: [{ code: 'c', score: 0, reason: 'Nhận xét nháp' }], conditions: [{ code: 'condition', passed: null }] } } };
  for (const assignmentId of [undefined, 'a']) {
    const html = renderResult(snapshot, { assignmentId, draft });
    for (const text of ['Báo cáo thẩm định · Bản nháp', 'chưa phải kết quả thẩm định chính thức', 'Kiểm thử', '0/100', 'Nhận xét nháp', 'Chưa đánh giá', 'Khuyến nghị nháp', 'Kết quả đang soạn', '2026-12-18']) assert.ok(html.includes(text), text);
    assert.ok(!html.includes('Chưa có nội dung báo cáo'));
    assert.ok(!html.includes('✓ Đạt thẩm định'));
  }
  const final = renderResult({ detail: { ...snapshot.detail, verification: { status: 1 } }, result: null }, { assignmentId: 'a', draft });
  assert.ok(!final.includes('Kết quả đang soạn'));
  assert.ok(!renderResult(snapshot, { assignmentId: 'wrong', draft }).includes('Kết quả đang soạn'));
});
test('student result renders actual assessor names, historical passing scores and server outcome, without rubric identity', () => {
  const assignments = [{ id: 'first', assignedToFullName: ' Nguyễn Văn A ' }, { id: 'second', assignedToFullName: 'Trần Văn B' }];
  const report = (id, assignmentId, passingScore) => ({ id, assignmentId, assessment: {
    outcome: 2, totalScore: 90, rubric: { code: 'UAS-SOFTWARE-PROJECT', version: '2.0', passingScore, criteria: [], conditions: [{ code: 'g', description: 'Điều kiện mẫu' }] }, scores: [], conditions: [{ code: 'g', passed: false }],
  } });
  const snapshot = { detail: detail({ assignments, verification: { status: 2 } }), result: { status: 2, reports: [report('one', 'first', 65), report('two', 'second', 70), report('three', 'missing', null)] } };
  const html = renderResult(snapshot);
  for (const label of ['Báo cáo của Nguyễn Văn A', 'Báo cáo của Trần Văn B', 'Báo cáo thẩm định', 'Không đạt thẩm định', 'lớn hơn hoặc bằng 65 cho các tiêu chí và đạt hết các điều kiện bắt buộc', 'lớn hơn hoặc bằng 70']) assert.ok(html.includes(label), label);
  assert.ok(!html.includes('UAS-SOFTWARE-PROJECT'));
  assert.ok(!html.includes('Báo cáo chuyên viên'));
  assert.ok(!html.includes('lớn hơn hoặc bằng  cho'));
  const box = ({ children }) => React.createElement('div', null, children);
  const { VerificationReportContent } = loadReportContent(box);
  const assessorHtml = renderToStaticMarkup(React.createElement(VerificationReportContent, { report: report('one', 'first', 65) }));
  assert.ok(assessorHtml.includes('UAS-SOFTWARE-PROJECT'));
  assert.ok(assessorHtml.includes('Ngưỡng đạt 65/100'));
});
test('assessor project information keeps the team list without duplicating the leader section', () => {
  const box = ({ children }) => React.createElement('div', null, children);
  const { ProjectInformation } = loadReportContent(box);
  const leader = { userId: 'leader', fullName: 'Tên trưởng nhóm', role: 'Leader' };
  const html = renderToStaticMarkup(React.createElement(ProjectInformation, { data: { project: { leader, members: [leader, { userId: 'dev', fullName: 'Tên thành viên', role: 'Developer' }] }, assignment: {} }, onLinkError() {} }));
  assert.equal(html.split('Tên trưởng nhóm').length - 1, 1);
  assert.ok(html.includes('Tên thành viên'));
  assert.ok(!html.includes('Trưởng nhóm'));
});
test('S09 displays current outcomes and historical reports without scores', () => {
  const report = { id: 'r', summary: 'Tóm tắt thật', findings: 'Phát hiện thật', recommendations: 'Khuyến nghị thật', submittedAt: '2026-10-22' };
  const failed = renderResult({ detail: detail({ verification: { status: 2 } }), result: { status: 2, reports: [report], finalizedAt: '2026-10-22' } });
  for (const text of ['Không đạt thẩm định', 'Phát hiện thật', 'Khuyến nghị thật']) assert.ok(failed.includes(text));
  assert.ok(!failed.includes('hai trạng thái độc lập'));
  assert.ok(!failed.includes('Làm mới kết quả'));
  const historical = renderResult({
    detail: detail({ verification: { status: 2 } }),
    result: {
      status: 2,
      finalizedAt: '2026-11-30T10:00:00Z',
      reports: [{
        ...report,
        assessment: {
          totalScore: null,
          outcome: 2,
          rubric: { code: 'rubric', version: '1', passingScore: 65, criteria: [{ code: 'c1', name: 'Chất lượng mã nguồn', weight: 50 }], conditions: [{ code: 'cond1', description: 'Có tài liệu kiểm thử' }] },
          scores: [{ code: 'c1', score: null, reason: 'Chưa cung cấp link repository', evidence: null }],
          conditions: [{ code: 'cond1', passed: null, reason: 'Thiếu biên bản test' }],
        },
      }],
    },
  });
  for (const text of ['Không đạt thẩm định', '2026-11-30T10:00:00Z', 'Chất lượng mã nguồn', 'Nhận xét: Chưa cung cấp link repository', 'Có tài liệu kiểm thử', 'Nhận xét: Thiếu biên bản test', 'Phát hiện thật', 'Khuyến nghị thật']) {
    assert.ok(historical.includes(text), `missing: ${text}`);
  }
  assert.ok(!historical.includes('✓ Đạt thẩm định'));
  assert.ok(!historical.includes('Tóm tắt thật'));
  assert.ok(historical.indexOf('Kết quả kiểm tra') > historical.indexOf('Khuyến nghị thật'));
  assert.ok(!historical.includes('0/100'));
  const waiting = renderResult({ detail: detail({ payments: [{ status: 1 }] }), result: null });
  assert.ok(!waiting.includes('hai trạng thái độc lập'));
  assert.ok(!waiting.includes('Làm mới kết quả'));
  assert.ok(waiting.includes('Đang chờ kết luận thẩm định'));
  assert.ok(!waiting.includes('✓ Đạt thẩm định'));
  const partial = renderResult({ detail: detail(), result: { status: 0, reports: [report] } });
  assert.ok(partial.includes('chưa phải kết luận cuối cùng'));
  const denied = renderResult({ detail: null, result: null, error: 'Không có quyền' });
  assert.ok(!denied.includes('Tóm tắt thật'));
});
test('S07 resumes existing dossier, hides locked cancellation and exposes final results', () => {
  const box = ({ children }) => React.createElement('div', null, children);
  function render(value, { profileId = 'owner-profile', historyCalls = [], focusEffects = [] } = {}) {
    value = { ...value, project: { id: 'project', ownerUserId: 'owner-profile', ...value.project }, verification: { id: 'v', ...value.verification } };
    const screen = load('src/components/projects/VerificationDossierScreen.tsx', {
      'react-native': { Text: box, View: box, ScrollView: box, KeyboardAvoidingView: box, TextInput: () => null, Modal: ({ visible, children }) => visible ? box({ children }) : null, Platform: { OS: 'web' } },
      'react-native-safe-area-context': { SafeAreaView: box },
      'expo-router': { useLocalSearchParams: () => ({ id: 'v' }), useFocusEffect: effect => focusEffects.push(effect), router: {} },
      '@/store/auth.store': { useAuthStore: () => ({ account: { id: 'account', profile: { id: profileId } } }) },
      '@/components/ui/Button': { Button: ({ title }) => React.createElement('button', null, title) },
      '@/hooks/useVerificationDossier': { useVerificationDossier: () => ({ detail: value, loading: false, error: null, refresh() {} }) },
      '@/services/public-profile.service': { publicProfileService: { getById: async () => null } },
      '@/services/project-verification.service': { projectVerificationService: {} },
      '@/services/verification-payment.service': { verificationPaymentService: { history: (...args) => { historyCalls.push(args); return Promise.resolve({ transactions: [], totalPages: 1 }); } } },
      '@/services/api': { ApiError: Error },
      '@/utils/verification-dossier': helper,
      '@/components/assessor/AssignmentDetailContent': { ProjectDossier: () => null },
      '@/hooks/useScheduleClock': { useScheduleClock: Date.now },
      '@/utils/verification-date': load('src/utils/verification-date.ts'),
      '@/utils/verification-meeting': load('src/utils/verification-meeting.ts', { './verification-date': load('src/utils/verification-date.ts') }),
      '@/utils/verification-booking': load('src/utils/verification-booking.ts'),
      '@/utils/project-verification': load('src/utils/project-verification.ts'),
      './VerificationDossierUI': { DossierLayout: box, DossierCard: ({ title, children }) => React.createElement('section', null, title, children), ds: {}, verificationDate: value => value || 'Chưa có' },
    });
    return renderToStaticMarkup(React.createElement(screen.VerificationDossierScreen));
  }
  const pending = render(detail());
  assert.ok(pending.includes('Chưa chọn lịch') && pending.includes('Chọn lịch xác minh') && pending.includes('Hủy hồ sơ'));
  assert.ok(!pending.includes('Chọn gói thẩm định'));
  const assigned = render(detail({ assignments: [{ id: 'a', status: 0, assignedAt: '2026-10-22' }] }));
  assert.ok(assigned.includes('Đã phân công'));
  assert.ok(!assigned.includes('Hủy hồ sơ'));
  const final = render(detail({ verification: { status: 2 } }));
  assert.ok(final.includes('Không đạt thẩm định') && final.includes('Xem kết quả thẩm định'));
  assert.ok(!final.includes('Hủy hồ sơ') && !final.includes('Chọn lịch xác minh'));
  assert.equal(helper.dossierSteps(detail({ verification: { status: 2 } }))[4].done, true);
  const ownerCalls = [], ownerEffects = [];
  const ownerHtml = render(detail({ payments: [{ status: 1 }] }), { historyCalls: ownerCalls, focusEffects: ownerEffects });
  assert.ok(ownerHtml.includes('Lịch sử thanh toán') && ownerHtml.includes('Xem trạng thái thanh toán'));
  const ownerCleanup = ownerEffects[1]();
  assert.equal(ownerCalls.length, 1);
  assert.equal(ownerCalls[0][0], 'v');
  ownerCleanup();
  assert.equal(ownerCalls[0][1].aborted, true);
  const memberCalls = [], memberEffects = [];
  const memberHtml = render(detail({ payments: [{ status: 1 }] }), { profileId: 'member-profile', historyCalls: memberCalls, focusEffects: memberEffects });
  memberEffects[1]();
  assert.equal(memberCalls.length, 0);
  for (const label of ['Lịch sử thanh toán', 'Thử tải lại giao dịch', 'Xem trạng thái thanh toán', 'Chọn lịch xác minh', 'Hủy hồ sơ']) assert.ok(!memberHtml.includes(label), label);
  assert.ok(memberHtml.includes('Xem báo cáo thẩm định'));
  const activeMemberHtml = render(detail({ verification: { status: 0, bookingStatus: 2, bookingConfirmedAt: '2026-01-01', scheduledStartAt: '2026-01-01T08:00:00Z', scheduledEndAt: '2026-01-01T09:00:00Z' }, payments: [{ status: 1 }], assignments: [{ id: 'a', status: 0, hasReportDraft: true }] }), { profileId: 'member-profile' });
  assert.ok(activeMemberHtml.includes('Tham gia buổi thẩm định') && activeMemberHtml.includes('Xem báo cáo thẩm định'));
  assert.ok(!activeMemberHtml.includes('Xem bản nháp'));
});

test('owner permissions use the profile ID and never infer ownership from membership', () => {
  assert.equal(helper.isVerificationOwner(detail({ project: { ownerUserId: 'OWNER', leaderId: 'other' } }), 'owner'), true);
  assert.equal(helper.isVerificationOwner(detail({ project: { ownerUserId: 'OWNER', leaderId: 'other' } }), 'other'), false);
  assert.equal(helper.isVerificationOwner(detail({ project: { leaderId: 'owner' } }), 'owner'), true);
  assert.equal(helper.isVerificationOwner(detail(), 'owner'), false);
  assert.equal(helper.isVerificationOwner(detail({ project: { ownerUserId: 'owner' } }), undefined), false);
});

test('dossier polling performs GET only, pauses in background and aborts on blur', async () => {
  let focus, appChange, timer, abortedSignal;
  const timers = new Map();
  const states = [];
  let cursor = 0;
  let calls = 0;
  const app = { currentState: 'active', addEventListener: (_, fn) => { appChange = fn; return { remove() {} }; } };
  const exports = {};
  const imports = {
    react: { useCallback: fn => fn, useRef: value => ({ current: value }), useState: value => { const index = cursor++; states[index] = typeof value === 'function' ? value() : value; return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }]; } },
    'expo-router': { useFocusEffect: fn => { focus = fn; } },
    'react-native': { AppState: app, Platform: { OS: 'android' } },
    '@/components/notifications/NotificationsProvider': { useNotificationUpdates: () => ({ revision: 0 }) },
    '@/store/auth.store': { useAuthStore: () => ({ account: { id: 'owner' } }) },
    '@/services/api': { ApiError: Error },
    '@/services/project-verification.service': { projectVerificationService: { detail: async (_, signal) => { calls++; abortedSignal = signal; return detail(); } } },
  };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/hooks/useVerificationDossier.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, AbortController, require: name => imports[name], setTimeout: (fn, ms) => { assert.equal(ms, 12000); timer = fn; timers.set(fn, ms); return fn; }, clearTimeout: fn => timers.delete(fn) });
  exports.useVerificationDossier('v');
  const cleanup = focus();
  const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
  await settle();
  assert.equal(calls, 1);
  assert.equal(timers.size, 1);
  app.currentState = 'background'; appChange('background');
  await timer();
  assert.equal(calls, 1);
  app.currentState = 'active'; appChange('active'); await settle();
  assert.equal(calls, 2);
  cleanup();
  assert.equal(abortedSignal.aborted, true);
  assert.equal(timers.size, 0);
});

test('ProjectHub VerificationResultPanel and helpers support a historical failed report with null totalScore', () => {
  const levelHelpers = load('src/utils/project-verification.ts');
  assert.equal(levelHelpers.level2Label(detail({ verification: { status: 2 } }), true), 'Không đạt thẩm định');
  const box = ({ children }) => React.createElement('div', null, children);
  const noop = new Proxy(() => null, { get: () => noop });
  const hub = load('src/components/projects/hub/ProjectHubDetailScreen.tsx', {
    '@/hooks/useAssessorProfileLink': { useAssessorProfileLink: () => () => {} },
    './ProjectVersionHistoryPanel': { ProjectVersionHistoryPanel: box },
    './ProjectVersionBadge': { ProjectVersionBadge: box },
    '@/hooks/useVerificationReportNames': { useVerificationReportNames: () => ({}) },
    '@/utils/verification-report-names': load('src/utils/verification-report-names.ts'),
    '@/store/toast.store': { toast: {} },
    '@/utils/project-report': { canReportProject: () => false },
    './ProjectReportButton': { ProjectReportButton: box },
    react: React,
    'expo-router': { router: {}, useFocusEffect() {}, useLocalSearchParams: () => ({ id: 'p' }) },
    '@/components/profile/PortfolioProjectDetails': {},
    'react-native': { ActivityIndicator: box, Pressable: box, ScrollView: box, StyleSheet: { create: v => v }, Text: box, View: box, useWindowDimensions: () => ({ width: 1200 }) },
    '@/components/navigation/DetailNavigation': { DetailNavigation: box },
    '@/services/api': { ApiError: Error },
    '@/services/project.service': { projectService: {} },
    '@/services/project-hub.service': { projectHubService: {} },
    '@/services/project-verification.service': { projectVerificationService: {} },
    '@/components/assessor/AssignmentDetailContent': loadReportContent(box),
    '@/components/projects/VerificationDossierUI': { ds: {}, verificationDate: value => value || 'Chưa có' },
    '@/utils/project-verification': levelHelpers,
    '@/utils/project-updated-at': { formatProjectUpdatedAt: () => '' },
    '@/utils/project-members': { projectDisplayMembers: () => [] },
    '@/store/auth.store': { useAuthStore: () => ({ account: { id: 'owner' } }) },
    './ProjectHubUI': { HubAction: box, HubIcon: box, HubModal: box, HubPanel: ({ title, children }) => React.createElement('section', null, title, children), HubStatus: box, ProjectCover: box, hubColors: {}, ui: {} },
    './ProjectHubFields': { BulletList: box, messageOf: () => '', openProjectUrl: () => {} },
    './ProjectOverviewModal': { ProjectOverviewModal: box },
    './ProjectOverviewHelp': { ProjectOverviewHelp: box },
    '@/utils/project-overview-content': { overviewGuides: {} },
    './ProjectReceivedInvitation': { ProjectReceivedInvitation: box },
    '../github/ProjectGitMemberRows': { ProjectGitMemberRows: box },
    '../insights/ProjectGitInsightsPanel': { ProjectGitInsightsPanel: box },
    '../contribution/ProjectContributionPanel': { ProjectContributionPanel: box },
    './ProjectSettingsPanel': { ProjectSettingsPanel: box },
    './ProjectDocumentsPanel': { ProjectDocumentsPanel: box },
    './ProjectMediaPanel': { ProjectMediaPanel: box },
    './ProjectSummaryModal': { ProjectSummaryModal: box },
    './ProjectLinksModal': { ProjectLinksModal: box },
    './ProjectLinkIcon': { ProjectLinkIcon: box },
    './ProjectVerificationCard': { ProjectVerificationCard: box },
    '@/utils/project-hub-files': {},
    './PersonalReviewModal': { PersonalReviewModal: box },
    './ProjectPencilButton': { ProjectPencilButton: box },
    './ProjectTechnologiesCard': { ProjectTechnologiesCard: box },
    './ProjectSpecializationModal': { ProjectSpecializationModal: box },
    './ProjectImagePreviewModal': { ProjectImagePreviewModal: box },
    './ProjectCommunityModals': { ApplyProjectModal: box, InviteMemberModal: box, MemberRoleModal: box, PersonAvatar: box, ProjectRequestsModal: box, RecruitmentModal: box },
  });
  const html = renderToStaticMarkup(React.createElement(hub.VerificationResultPanel, {
    result: {
      status: 2,
      finalizedAt: '2026-11-30T11:00:00Z',
      finalizedByUserId: null,
      reports: [{
        id: 'r-4',
        assignmentId: 'a-4',
        summary: 'Chưa đủ minh chứng vận hành',
        findings: 'Thiếu log triển khai',
        recommendations: 'Bổ sung video demo',
        submittedAt: '2026-11-30T11:00:00Z',
        assessment: {
          totalScore: null,
          outcome: 2,
          rubric: { code: 'r', version: '1', passingScore: 65, criteria: [{ code: 'deploy', name: 'Triển khai', weight: 30 }], conditions: [] },
          scores: [{ code: 'deploy', score: null, reason: 'Chưa có link bản chạy thử', evidence: null }],
          conditions: [],
        },
      }],
    },
  }));
  for (const text of ['Kết quả thẩm định', 'Không đạt thẩm định', '2026-11-30T11:00:00Z', 'Triển khai', 'Nhận xét: Chưa có link bản chạy thử', 'Thiếu log triển khai', 'Bổ sung video demo']) {
    assert.ok(html.includes(text), `missing: ${text}`);
  }
  assert.ok(!html.includes('✓ Đạt thẩm định'));
  assert.ok(!html.includes('Chưa đủ minh chứng vận hành'));
  assert.ok(!html.includes('0/100'));
});

test('student meeting reminders preserve project IDs and read every page', async () => {
  const reminder = { startAt: '2026-12-17T07:00:00Z', remindAt: '2026-12-17T06:30:00Z', endAt: '2026-12-17T08:00:00Z' };
  const calls = [];
  const signal = new AbortController().signal;
  const first = { id: 'a', projectId: 'project-a', meetingReminder: reminder };
  const second = { id: 'b', projectId: 'project-b', meetingReminder: reminder };
  const { projectVerificationService } = load('src/services/project-verification.service.ts', {
    '@/constants/config': { API_URL: 'https://test/api' },
    '@/services/api': { apiRequest: async (url, options) => {
      calls.push(url);
      assert.equal(options.signal, signal);
      return { totalPages: 2, verifications: calls.length === 1 ? [first, { id: 'expired', meetingReminder: null }] : [second] };
    } },
  });
  const reminders = await projectVerificationService.myMeetingReminders(signal);
  assert.deepEqual(Array.from(reminders), [first, second]);
  assert.deepEqual(calls, ['/projects/my/verifications?page=1&pageSize=20&status=0', '/projects/my/verifications?page=2&pageSize=20&status=0']);
});

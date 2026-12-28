const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(path, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, Date, URL, URLSearchParams, require: name => { if (!(name in imports)) throw Error(name); return imports[name]; }
  });
  return exports;
}
const dossier = load('src/utils/verification-dossier.ts');
const booking = load('src/utils/verification-booking.ts', { './verification-dossier': dossier });
const payment = load('src/utils/verification-payment.ts', { './verification-dossier': dossier, '@/utils/verification-booking': booking });
const meeting = load('src/utils/verification-meeting.ts', { './verification-date': load('src/utils/verification-date.ts'), './verification-dossier': dossier });
const detail = () => ({ verification: { status: 0, bookingStatus: 2, bookingConfirmedAt: '2026-12-20', scheduledStartAt: '2026-12-21T09:00:00Z', scheduledEndAt: '2026-12-21T10:00:00Z' }, assignments: [{ id: 'old', status: 3, cancelledReason: 'Busy', assignedAt: '2026-12-20' }], payments: [{ status: 1 }], meetingEndAt: null });
test('assessor cancellation waits for replacement without checkout or old meeting', () => {
  const d = detail(), now = Date.parse('2026-12-21T09:00:00Z');
  assert.equal(dossier.awaitingReplacement(d), true);
  assert.equal(meeting.meetingState(d, null, now).canJoin, false);
  assert.equal(payment.canCreateCheckout(d, null, now), false);
  assert.equal(payment.canRenewExpiredCheckout(d, null, now), false);
  assert.equal(payment.paymentPresentation(d, null, now).title, 'Chờ phân công lại');
  d.assignments.push({ id: 'new', status: 0, assignedAt: '2026-12-21' });
  assert.equal(dossier.awaitingReplacement(d), false);
  assert.equal(meeting.meetingState(d, null, now).assignment.id, 'new');
  assert.equal(meeting.meetingState(d, null, now).canJoin, true);
});
test('refund state is backend driven and cancellation is not payment success', () => {
  const d = detail(); d.verification.status = 3; d.verification.bookingStatus = 4;
  for (const [status, label] of [[0, 'Chờ xử lý hoàn tiền'], [1, 'Đã hoàn tiền'], [2, 'Hoàn tiền thất bại']]) {
    d.payments[0].refunds = [{ status }];
    assert.equal(payment.paymentPresentation(d, null, Date.now()).message, label);
    assert.equal(dossier.awaitingReplacement(d), false);
  }
});
test('assessor sends trimmed reason to exact cancellation endpoint', async () => {
  const calls = [];
  const api = load('src/services/assessor.service.ts', { '@/constants/config': { API_URL: 'https://test.example/api' }, '@/services/api': { ApiError: Error, apiRequest: async (...args) => { calls.push(args); return { status: 3 }; } } }).assessorService;
  await api.cancel('a/1', '  Busy  ');
  assert.equal(calls[0][0], '/assignments/a%2F1/cancel');
  assert.equal(calls[0][1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0][1].body), { reason: 'Busy' });
});
test('partner endpoints use singular hub and do not fall back on denied requests', async () => {
  const calls = [];
  const api = load('src/services/project-hub.service.ts', { '@/constants/config': { API_URL: 'https://test/api' }, '@/services/api': { ApiError: Error, apiRequest: async (...args) => { calls.push(args); throw Error('404'); } } }).projectHubService;
  await assert.rejects(api.partnerGet('p'));
  assert.equal(api.partnerVerifiedVersion, undefined);
  assert.deepEqual(calls.map(c => c[0]), ['/project-hub/p']);
  assert.ok(calls.every(c => c[1].method === undefined));
});
test('advertisement refund sends only reason and request key even if caller holds old bank data', async () => {
  const calls = [];
  const api = load('src/services/advertisement.service.ts', { './api': { apiRequest: async (...args) => { calls.push(args); return {}; } } }).advertisementService;
  await api.requestRefund('campaign', { reason: '  Rejected  ', requestKey: 'uuid', manualPayingAccount: 'old' });
  assert.equal(calls[0][0], '/advertisements/campaigns/campaign/refund');
  assert.equal(calls[0][1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[0][1].body), { reason: 'Rejected', requestKey: 'uuid' });
});

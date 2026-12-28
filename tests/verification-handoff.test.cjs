const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(path, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, Date, Intl, URL, URLSearchParams, require: name => { if (!(name in imports)) throw Error(name); return imports[name]; },
  });
  return exports;
}
const dossier = load('src/utils/verification-dossier.ts');
test('payment history hides unknown amounts only, leaving confirmed zero, partial and excess intact', () => {
  for (const paidAmount of [null, undefined, NaN, -1]) {
    assert.equal(dossier.paymentAmountLines({ paidAmount }, 100000, true).length, 0);
    assert.equal(dossier.paymentAmountLines({ paidAmount }, 100000)[0], 'Chưa xác nhận số tiền thực nhận');
  }
  assert.match(dossier.paymentAmountLines({ paidAmount: 0 }, 100000, true)[0], /Đã nhận 0 đ/);
  assert.match(dossier.paymentAmountLines({ paidAmount: 40000 }, 100000, true)[0], /còn thiếu 60.000 đ/);
  assert.match(dossier.paymentAmountLines({ paidAmount: 120000 }, 100000, true)[1], /20.000 đ/);
});
test('comparison timestamps use Vietnam time and distinctly label capture fallback', () => {
  const date = load('src/utils/project-version-dates.ts', { './verification-date': { VERIFICATION_TIME_ZONE: 'Asia/Ho_Chi_Minh' } });
  assert.equal(date.versionTimestampLabel('2026-12-20T08:30:00Z', '2026-12-20T09:00:00Z'), 'Cập nhật: 15:30 20/12/2026');
  assert.equal(date.versionTimestampLabel('2026-12-27T10:45:00Z'), 'Cập nhật: 17:45 27/12/2026');
  assert.equal(date.versionTimestampLabel(null, '2026-12-27T18:00:00Z'), 'Ngày lưu phiên bản: 01:00 28/12/2026');
  assert.equal(date.versionTimestampLabel('2026-12-20', 'invalid'), 'Chưa có thông tin thời gian');
});
test('report titles match specific assignments even after replacement and support name fallback', () => {
  const { reportTitle, reportIdentity } = load('src/utils/verification-report-names.ts');
  const assignments = [{ id: 'old', assignedToFullName: ' Nguyễn Văn A ', assignedToUserId: 'a' }, { id: 'new', assignedToFullName: 'Trần Văn B', assignedToUserId: 'b' }, { id: 'no-name', assignedToUserId: 'c' }];
  assert.equal(reportTitle({ assignmentId: 'old' }, assignments, {}), 'Báo cáo của Nguyễn Văn A');
  assert.equal(reportTitle({ assignmentId: 'new' }, assignments, {}), 'Báo cáo của Trần Văn B');
  assert.equal(reportIdentity({ assignmentId: 'no-name', submittedByUserId: 's' }, assignments).profileId, 's');
  assert.equal(reportTitle({ assignmentId: 'no-name' }, assignments, { c: 'Phạm An' }), 'Báo cáo của Phạm An');
  assert.equal(reportTitle({ assignmentId: 'unknown', submittedByUserId: 'id' }, assignments, {}), 'Báo cáo thẩm định');
});
const booking = load('src/utils/verification-booking.ts', { './verification-dossier': dossier });
const payment = load('src/utils/verification-payment.ts', { './verification-dossier': dossier, '@/utils/verification-booking': booking });
const now = Date.parse('2026-12-28T01:00:00Z'), until = '2026-12-28T01:30:00Z';
const detail = () => ({ verification: { status: 0, bookingStatus: 1, reservedUntil: until, scheduledStartAt: '2026-12-30T02:00:00Z' }, meetingEndAt: null, assignments: [], payments: [] });
const tx = overrides => ({ id: 't', status: 0, amountVnd: 100000, expiredAt: until, qrCode: 'payos-qr', checkoutUrl: 'https://pay.payos.vn/order', ...overrides });

test('pending unpaid can change schedule but cannot create an overlapping checkout; unknown amount stays unknown', () => {
  const d = detail(); d.payments = [{ transactionId: 't', status: 0, paidAmount: null }];
  assert.equal(payment.canEditCheckoutSchedule(d, tx({ paidAmount: null }), now), true);
  assert.equal(payment.canCreateCheckout(d, null, now), false);
  assert.equal(dossier.paymentAmountLines({ paidAmount: null }, 100000)[0], 'Chưa xác nhận số tiền thực nhận');
});
test('partial payment shows received and remaining, reuses only live checkout, and can renew when expired', () => {
  const d = detail(); d.payments = [{ transactionId: 't', status: 0, paidAmount: 40000, failureReason: 'PARTIAL_PAYMENT_PENDING' }];
  const partial = tx({ paidAmount: 40000, remainingAmount: 60000, diagnosticCode: 'PARTIAL_PAYMENT_PENDING', reconciliationRequired: true });
  assert.match(payment.paymentPresentation(d, partial, now).message, /40\.000 đ — còn thiếu 60\.000 đ/);
  assert.equal(payment.canEditCheckoutSchedule(d, partial, now), false);
  assert.equal(payment.canCreateCheckout(d, partial, now), false);
  assert.equal(payment.paymentQrPayload(partial, d, now), 'payos-qr');
  assert.equal(payment.paymentQrPayload(partial, d, Date.parse(until)), null);
  assert.equal(payment.canRenewExpiredCheckout(d, partial, Date.parse(until)), true);
});
test('fully received but still Pending is not successful and cannot be paid a second time', () => {
  const d = detail(); d.payments = [{ transactionId: 't', status: 0, amount: 100000, paidAmount: 100000, failureReason: 'PARTIAL_PAYMENT_PENDING' }];
  const pending = tx({ paidAmount: 100000, remainingAmount: 0, diagnosticCode: 'PARTIAL_PAYMENT_PENDING', reconciliationRequired: true });
  assert.match(payment.paymentPresentation(d, pending, now).title, /chờ xác nhận/);
  assert.equal(payment.paymentQrPayload(pending, d, now), null);
  assert.equal(payment.canEditCheckoutSchedule(d, pending, Date.parse(until)), false);
  assert.equal(payment.canRenewExpiredCheckout(d, pending, Date.parse(until)), false);
  assert.equal(dossier.dossierSteps(d)[1].done, false);
});
test('closed partial refund does not block a new hold; unresolved amount does', () => {
  const d = detail(); d.payments = [{ status: 2, paidAmount: 40000, failureReason: 'CLOSED_PAYMENT_REFUND_REQUIRED', refunds: [{ status: 0, amount: 40000, reason: 'VERIFICATION_CLOSED_PAYMENT' }] }];
  const failed = tx({ status: 2, paidAmount: 40000, diagnosticCode: 'CLOSED_PAYMENT_REFUND_REQUIRED' });
  assert.equal(payment.canCreateCheckout(d, failed, now), true);
  assert.equal(payment.canRenewExpiredCheckout(d, { ...failed, expiredAt: '2026-12-27T01:00:00Z' }, now), false);
  assert.equal(payment.checkoutLink(failed, d, now), null);
  assert.equal(payment.canEditCheckoutSchedule(d, failed, now), true);
  d.payments = [{ status: 2, failureReason: 'CLOSED_PAYMENT_RECONCILIATION_REQUIRED' }];
  assert.equal(payment.canEditCheckoutSchedule(d, null, now), false);
  assert.equal(payment.canCreateCheckout(d, null, now), false);
});
test('manual reconciliation calls the scoped POST without sending money or booking data', async () => {
  const calls = [];
  const api = load('src/services/verification-payment.service.ts', { '@/constants/config': { API_URL: 'https://test/api' }, '@/services/api': { apiRequest: async (...args) => { calls.push(args); return { id: 't', verificationId: 'v', status: 0, amountVnd: 100000, currency: 'VND', requiresReview: false, reconciliationRequired: false, paidAmount: 40000 }; } } }).verificationPaymentService;
  await api.reconcile('v', 't');
  assert.equal(calls[0][0], '/project-verifications/v/payments/t/reconcile');
  assert.equal(calls[0][1].method, 'POST');
  assert.equal(calls[0][1].body, undefined);
});
test('overpaid service payment remains valid and duplicate does not confirm booking or block a valid booking', () => {
  const d = detail(); d.verification.bookingStatus = 2;
  const duplicate = { status: 1, paidAmount: 100000, requiresManualReview: true, failureReason: 'DUPLICATE_PAYMENT_REVIEW_REQUIRED' };
  d.payments = [duplicate];
  assert.equal(dossier.dossierSteps(d)[1].done, false);
  d.payments.push({ status: 1, amount: 100000, paidAmount: 120000, excessAmount: 20000, refunds: [{ status: 0, reason: 'VERIFICATION_OVERPAYMENT', amount: 20000 }] });
  assert.equal(dossier.dossierSteps(d)[1].done, true);
  assert.equal(dossier.hasPaymentReview(d), false);
  assert.match(dossier.paymentRefundStatus(d.payments[1], 'VERIFICATION_OVERPAYMENT'), /20\.000 đ/);
  d.verification.bookingStatus = 1;
  assert.equal(dossier.dossierSteps(d)[1].done, false);
});

function hub(fn) { return load('src/services/project-hub.service.ts', { '@/constants/config': { API_URL: 'https://test/api' }, '@/services/api': { ApiError: Error, apiRequest: fn } }).projectHubService; }
test('current version without snapshot reads only history and live project, never the snapshot endpoint', async () => {
  const calls = [];
  const project = { id: 'p', version: 2, title: 'Live', creator: { id: 'owner' }, details: { startDate: '2026-12-01', actualEndDate: null }, members: [] };
  const api = hub(async url => { calls.push(url); if (url.includes('/versions?')) return { projectId: 'p', items: [{ version: 2, isCurrent: true, projectVersionId: null }], totalVersions: 1, pageSize: 50 }; if (url === '/project-hub/p') return project; throw new Error(url); });
  const view = await api.versionView('p', 2);
  assert.equal(view.projectVersionId, null);
  assert.equal(view.project.title, 'Live');
  assert.equal(view.project.details.startDate, '2026-12-01');
  assert.equal(calls.length, 2);
  await assert.rejects(api.versionView('p', 1, null, undefined, { version: 1, isCurrent: false, projectVersionId: null }), /lịch sử/);
  assert.equal(calls.length, 2);
});
test('a historical snapshot uses its own dates and does not access current project', async () => {
  const calls = [];
  const api = hub(async url => { calls.push(url); return { projectVersionId: 'v1', projectId: 'p', version: 1, currentVersion: 2, project: { id: 'p', details: { startDate: '2025-01-01' } } }; });
  assert.equal((await api.versionView('p', 1, 'v1')).project.details.startDate, '2025-01-01');
  assert.deepEqual(calls, ['/project-hub/p/versions/1']);
});
test('public CV viewer denied internal history can still read an existing public snapshot', async () => {
  const calls = [];
  const api = hub(async url => { calls.push(url); if (url.includes('/versions?')) throw Object.assign(new Error('Forbidden'), { status: 403 }); return { projectVersionId: 'v1', projectId: 'p', version: 1, currentVersion: 2, project: { id: 'p' } }; });
  assert.equal((await api.versionView('p', 1)).projectVersionId, 'v1');
  assert.equal(calls.length, 2);
  assert.equal(calls[1], '/project-hub/p/versions/1');
});
test('project update strips server-controlled dates even when existing details are spread', async () => {
  let body;
  const api = hub(async (_url, options) => { body = JSON.parse(options.body); return {}; });
  await api.update('p', { timeline: { startDate: 'bad' }, details: { description: 'New', startDate: 'bad', actualEndDate: 'bad', completedAt: 'bad', startDateIsCreationDate: true, links: [] } });
  assert.deepEqual(body, { details: { description: 'New', links: [] } });
});

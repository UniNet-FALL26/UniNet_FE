const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(path, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(`src/${path}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, Intl, Date, require: key => { if (key in dependencies) return dependencies[key]; throw Error(key); } });
  return exports;
}
const dossier = load('utils/verification-dossier');
const rules = load('utils/verification-booking', { './verification-dossier': dossier });
const detail = () => ({ verification: { status: 0, bookingStatus: 0, reservedUntil: null }, assignments: [], payments: [], meetingEndAt: null });
test('booking permits unpaid pending attempts but blocks paid, partial, manual review, legacy and every assignment', () => {
  assert.equal(rules.canChooseMeeting(detail()), true);
  for (const status of [0, 1]) { const d = detail(); d.payments = [{ status }]; assert.equal(rules.canChooseMeeting(d), status === 0); }
  const partial = detail(); partial.verification.bookingStatus = 1; partial.verification.reservedUntil = '2099-01-01T01:00:00Z'; partial.payments = [{ status: 0, paidAmount: 40000, failureReason: 'PARTIAL_PAYMENT_PENDING' }]; assert.equal(rules.canChooseMeeting(partial), false);
  for (const status of [0, 1, 2, 3]) { const d = detail(); d.assignments = [{ status }]; assert.equal(rules.canChooseMeeting(d), false); }
  for (const bookingStatus of [2, 4, 5]) { const d = detail(); d.verification.bookingStatus = bookingStatus; assert.equal(rules.canChooseMeeting(d), false); }
  const d = detail(); d.payments = [{ status: 2, requiresManualReview: true }]; assert.equal(rules.canChooseMeeting(d), false);
  d.payments = []; d.meetingStartAt = '2026-10-21T01:00:00Z'; assert.equal(rules.canChooseMeeting(d), false);
});
test('reservation countdown uses server timestamp and never goes negative', () => {
  const d = detail(); d.verification.bookingStatus = 1; d.verification.reservedUntil = '2026-10-21T02:00:00Z';
  assert.equal(rules.holdSeconds(d, Date.parse('2026-10-21T01:58:30Z')), 90);
  assert.equal(rules.holdSeconds(d, Date.parse('2026-10-21T03:00:00Z')), 0);
});
test('slot dates use backend timezone across midnight', () => {
  assert.equal(rules.slotDate('2026-10-21T18:30:00Z', 'Asia/Ho_Chi_Minh'), '2026-10-22');
  assert.equal(rules.slotTime('2026-10-21T18:30:00Z', 'Asia/Ho_Chi_Minh'), '01:30');
});
test('a live hold opens checkout within the booking route', () => {
  const held = detail();
  held.verification = { ...held.verification, id: 'verification', bookingStatus: 1, reservedUntil: '2099-10-21T02:00:00Z' };
  const source = fs.readFileSync('src/components/projects/VerificationBookingScreen.tsx', 'utf8');
  const exports = {};
  const checkout = () => {};
  let state = 0;
  const imports = {
    react: { useState: initial => [state++ === 2 ? held : typeof initial === 'function' ? initial() : initial, () => {}], useRef: () => ({}), useCallback: fn => fn, useEffect() {} },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }) },
    'react-native': { StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width: 1440 }) },
    'expo-router': { useFocusEffect() {}, useLocalSearchParams: () => ({ id: 'project' }) },
    '@/store/auth.store': { useAuthStore: () => ({ account: { id: 'account' } }) },
    '@/constants/colors': { colors: {} },
    '@/utils/verification-booking': rules, '@/utils/verification-dossier': dossier,
    '@/utils/assessor-calendar': { vietnamCalendarDay: () => new Date() },
    './VerificationCheckoutScreen': { VerificationCheckoutScreen: checkout },
  };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, Date, require: key => imports[key] ?? {},
  });
  const screen = exports.VerificationBookingScreen();
  assert.equal(screen.type, checkout);
  assert.equal(screen.props.embedded, true);
  assert.equal(screen.props.verificationId, 'verification');
  assert.equal(screen.props.returnProjectId, 'project');
  assert.equal(typeof screen.props.onEditSchedule, 'function');
});
test('service uses package filters and sends only backend slot timestamps', async () => {
  const calls = [];
  const service = load('services/project-verification.service', { '@/constants/config': { API_URL: 'https://example.test/api' }, '@/services/api': { apiRequest: async (path, options) => { calls.push({ path, options }); return {}; } } }).projectVerificationService;
  await service.packages(2);
  assert.match(calls[0].path, /^\/packages\?type=0&role=0&isActive=true&page=2/);
  await service.create('project', 'package');
  assert.deepEqual(JSON.parse(calls[1].options.body), { packageId: 'package' });
  await service.hold('verification', { startAt: 'start', endAt: 'end', remainingCapacity: 3 });
  assert.equal(calls[2].options.method, 'PUT');
  assert.deepEqual(JSON.parse(calls[2].options.body), { startAt: 'start', endAt: 'end' });
});

test('monthly meeting calendar splits 42 days into legal ranges and deduplicates slots', async () => {
  const from = new Date('2026-12-01T17:00:00Z');
  const to = new Date(from.getTime() + 42 * 86400000);
  const slot = { startAt: '2026-12-20T01:00:00Z', endAt: '2026-12-20T02:00:00Z', remainingCapacity: 1 };
  const calls = [];
  const result = await rules.loadMeetingCalendar(async (start, end) => {
    calls.push([start, end]);
    return { timeZoneId: 'Asia/Ho_Chi_Minh', slots: [slot] };
  }, from, to, new AbortController().signal);
  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], from.toISOString());
  assert.equal(calls[0][1], calls[1][0]);
  assert.equal(calls[1][1], to.toISOString());
  for (const [start, end] of calls) assert.ok(Date.parse(end) - Date.parse(start) <= 31 * 86400000);
  assert.equal(result.slots.length, 1);
});

test('calendar dots and selectable slots exclude past and full slots', () => {
  const now = Date.parse('2026-12-20T02:00:00Z');
  const slots = [
    { startAt: '2026-12-20T01:00:00Z', remainingCapacity: 1 },
    { startAt: '2026-12-20T03:00:00Z', remainingCapacity: 0 },
    { startAt: '2026-12-20T04:00:00Z', remainingCapacity: 2 },
  ];
  assert.equal(rules.availableMeetingSlots(slots, now).length, 1);
  assert.equal(rules.availableMeetingSlots(slots, now)[0], slots[2]);
});

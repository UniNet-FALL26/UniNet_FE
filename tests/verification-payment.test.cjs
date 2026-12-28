const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(path, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(`src/${path}.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, Intl, Date, URL, require: key => { if (key in dependencies) return dependencies[key]; throw Error(key); } });
  return exports;
}
const dossier = load('utils/verification-dossier');
const booking = load('utils/verification-booking', { './verification-dossier': dossier });
const rules = load('utils/verification-payment', { '@/utils/verification-booking': booking, './verification-dossier': dossier });
const now = Date.parse('2026-10-21T01:00:00Z');
const until = '2026-10-21T01:30:00Z';
const detail = () => ({ project: { ownerUserId: 'owner' }, verification: { id: 'v', status: 0, bookingStatus: 1, scheduledStartAt: '2026-10-22T02:00:00Z', reservedUntil: until }, assignments: [], payments: [], meetingEndAt: null });
const transaction = (overrides = {}) => ({ id: 'tx', verificationId: 'v', packageId: 'p', status: 0, amountVnd: 120000, currency: 'VND', checkoutUrl: 'https://pay.payos.vn/web/code', expiredAt: until, requiresReview: false, reconciliationRequired: false, ...overrides });
test('checkout can only be created for a live hold without pending, successful or review payments', () => {
  assert.equal(rules.canCreateCheckout(detail(), null, now), true);
  assert.equal(rules.canCreateCheckout(detail(), transaction({ status: 2 }), now), true);
  for (const tx of [transaction(), transaction({ status: 1 }), transaction({ status: 2, requiresReview: true }), transaction({ status: 2, reconciliationRequired: true })]) assert.equal(rules.canCreateCheckout(detail(), tx, now), false);
  for (const payment of [{ status: 0 }, { status: 1 }, { status: 2, requiresManualReview: true }]) { const d = detail(); d.payments = [payment]; assert.equal(rules.canCreateCheckout(d, null, now), false); }
  assert.equal(rules.canCreateCheckout(detail(), null, Date.parse(until)), false);
  const d = detail(); d.verification.status = 3; assert.equal(rules.canCreateCheckout(d, null, now), false);
});
test('PayOS links require HTTPS, matching live hold and pending clean server transaction', () => {
  assert.equal(rules.checkoutLink(transaction(), detail(), now), 'https://pay.payos.vn/web/code');
  for (const tx of [transaction({ checkoutUrl: 'javascript:alert(1)' }), transaction({ checkoutUrl: 'http://pay.test' }), transaction({ checkoutUrl: 'https://user:pass@pay.test' }), transaction({ expiredAt: 'invalid' }), transaction({ expiredAt: '2026-10-21T01:40:00Z' }), transaction({ requiresReview: true }), transaction({ reconciliationRequired: true }), transaction({ status: 1 }), transaction({ status: 2 })]) assert.equal(rules.checkoutLink(tx, detail(), now), null);
  assert.equal(rules.checkoutLink(transaction(), detail(), Date.parse(until)), null);
});
test('success comes only from backend payment state and confirmed booking', () => {
  const d = detail();
  assert.match(rules.paymentPresentation(d, transaction(), now).title, /Đang chờ/);
  assert.match(rules.paymentPresentation(d, transaction({ status: 1 }), now).title, /Đã ghi nhận/);
  d.verification.bookingStatus = 2;
  assert.equal(rules.paymentPresentation(d, transaction({ status: 1 }), now).title, 'Thanh toán thành công');
  assert.match(rules.paymentPresentation(d, transaction({ status: 1, requiresReview: true }), now).title, /đối soát/);
  assert.match(rules.paymentPresentation(d, transaction({ status: 1, requiresReview: true }), now).message, /Đã ghi nhận thanh toán/);
  assert.doesNotMatch(rules.paymentPresentation(d, transaction({ status: 0, requiresReview: true }), now).message, /Đã ghi nhận thanh toán/);
});

test('QR uses the backend payload only while checkout remains payable', () => {
  const tx = transaction({ qrCode: '000201-bank-payment-payload' });
  assert.equal(rules.paymentQrPayload(tx, detail(), now), tx.qrCode);
  assert.equal(rules.paymentQrPayload({ ...tx, checkoutUrl: null }, detail(), now), tx.qrCode);
  for (const overrides of [{ qrCode: null }, { qrCode: '' }, { qrCode: '  ' }, { qrCode: 'x'.repeat(4097) }, { status: 1 }, { status: 2 }, { requiresReview: true }, { reconciliationRequired: true }]) {
    assert.equal(rules.paymentQrPayload({ ...tx, ...overrides }, detail(), now), null);
  }
  assert.equal(rules.paymentQrPayload(tx, detail(), Date.parse(until)), null);
});
test('failed and expired pending payments cannot lead to reusing an old checkout', () => {
  assert.match(rules.paymentPresentation(detail(), transaction({ status: 2 }), now).title, /chưa thành công/);
  assert.match(rules.paymentPresentation(detail(), transaction(), Date.parse(until)).title, /hết hạn/);
  assert.equal(rules.canCreateCheckout(detail(), transaction(), Date.parse(until)), false);
  assert.match(rules.paymentPresentation(detail(), transaction({ status: 2 }), Date.parse(until)).title, /hết hạn/);
});
test('payment service POST has no client amount/body and status GET stays scoped to verification', async () => {
  const calls = [];
  const service = load('services/verification-payment.service', { '@/constants/config': { API_URL: 'https://example.test/api' }, '@/services/api': { apiRequest: async (path, options) => { calls.push({ path, options }); return transaction(); } } }).verificationPaymentService;
  await service.create('v'); await service.get('v', 'tx');
  assert.equal(calls[0].path, '/project-verifications/v/payments');
  assert.equal(calls[0].options.method, 'POST'); assert.equal(calls[0].options.body, undefined);
  assert.equal(calls[1].path, '/project-verifications/v/payments/tx');
  await assert.rejects(service.get('another-v', 'tx'), /chưa hợp lệ/);
});
test('resume finds an older pending payment even when it is absent from first history page', async () => {
  const calls = [];
  const d = detail(); d.payments = [{ transactionId: 'older-pending', status: 0 }];
  const service = load('services/verification-checkout', {
    '@/utils/verification-dossier': dossier,
    '@/services/project-verification.service': { projectVerificationService: { detail: async () => d } },
    '@/services/verification-payment.service': { verificationPaymentService: {
      history: async () => ({ transactions: [transaction({ id: 'latest-failed', status: 2 })], totalPages: 5 }),
      get: async (v, tx) => { calls.push([v, tx]); return transaction({ id: tx }); },
      package: async () => { throw Error('Should not require an active package to resume pending payment'); },
    } },
  });
  const result = await service.loadVerificationCheckout('v');
  assert.equal(result.transaction.id, 'older-pending');
  assert.deepEqual(calls, [['v', 'older-pending']]);
});
test('screen ignores payment redirect flags and polls via backend GET only', () => {
  const source = fs.readFileSync('src/components/projects/VerificationCheckoutScreen.tsx', 'utf8');
  assert.match(source, /const params = useLocalSearchParams/);
  assert.match(source, /setTimeout\(\(\) => \{ void load\(\); \}, 12000\)/);
  assert.match(source, /document\.removeEventListener\('visibilitychange'/);
  assert.match(source, /failures < 3/);
});

function renderCheckout(snapshot) {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  let stateIndex = 0;
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/components/projects/VerificationCheckoutScreen.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const imports = {
    react: { ...React, useState: initial => { const index = stateIndex++; return React.useState(index === 0 ? snapshot : index === 1 ? false : initial); } },
    'react-native': { ...require('react-native-web'), useWindowDimensions: () => ({ width: 390 }) },
    '@/components/navigation/DetailNavigation': { DetailNavigation: () => null },
    'react-native-safe-area-context': { SafeAreaView: ({ children }) => React.createElement('div', null, children) },
    'expo-router': { router: {}, useFocusEffect() {}, useLocalSearchParams: () => ({ id: 'v', projectId: 'project', status: 'PAID', cancel: 'false' }) },
    'expo-web-browser': { openBrowserAsync() {} },
    '@/components/ui/Button': { Button: props => React.createElement('button', { disabled: props.disabled }, props.title) },
    '@/components/projects/PaymentQrCode': { PaymentQrCode: props => React.createElement('div', { 'data-qr': props.value }, 'QR thanh toán') },
    './hub/ProjectHubUI': { HubIcon: () => null },
    '@/constants/colors': { colors: {} },
    '@/store/auth.store': { useAuthStore: () => ({ isAuthenticated: true, isLoading: false, account: { id: 'account', profile: { id: 'owner' } } }) },
    '@/services/api': { ApiError: class extends Error {} },
    '@/services/verification-checkout': { loadVerificationCheckout() {} },
    '@/services/verification-payment.service': { verificationPaymentService: {} },
    '@/utils/payment-return': { rememberPayment: async () => {} }, '@/components/ui/Loading': {}, '@/utils/verification-date': { verificationDate: value => value },
    '@/utils/verification-payment': rules,
    '@/utils/verification-booking': booking,
  };
  vm.runInNewContext(source, { exports, Intl, Date, require: key => key === '@/utils/verification-dossier' ? dossier : key === './PaymentQrCode' ? (imports['@/components/projects/PaymentQrCode'] ?? {}) : key in imports ? imports[key] : require(key) });
  return renderToStaticMarkup(React.createElement(exports.VerificationCheckoutScreen));
}
test('checkout screen renders ready, pending, successful and expired states without trusting redirect PAID', () => {
  const d = detail(); d.verification.reservedUntil = '2099-10-21T02:00:00Z'; d.verification.scheduledStartAt = '2099-10-22T02:00:00Z';
  let html = renderCheckout({ detail: d, transaction: null, packageData: { name: 'Gói sinh viên', price: 120000 } });
  assert.match(html, /Thanh toán qua PayOS/); assert.doesNotMatch(html, />Thanh toán thành công</);
  html = renderCheckout({ detail: d, transaction: transaction({ expiredAt: d.verification.reservedUntil }), packageData: null });
  assert.match(html, />Thanh toán qua PayOS</); assert.match(html, /Đang chờ xác nhận/); assert.doesNotMatch(html, />Thanh toán thành công</);
  assert.match(html, /Hoàn tất thanh toán trên trang PayOS/);
  html = renderCheckout({ detail: d, transaction: transaction({ expiredAt: d.verification.reservedUntil, qrCode: 'bank-qr-payload' }), packageData: null });
  assert.doesNotMatch(html, /data-qr/);
  d.verification.bookingStatus = 2;
  html = renderCheckout({ detail: d, transaction: transaction({ status: 1, qrCode: 'bank-qr-payload' }), packageData: null });
  assert.doesNotMatch(html, /data-qr/);
  assert.match(html, /Thanh toán thành công/); assert.doesNotMatch(html, />Thanh toán qua PayOS</);
  assert.doesNotMatch(html, /Mã giao dịch:/);
  d.verification.bookingStatus = 3;
  html = renderCheckout({ detail: d, transaction: transaction({ status: 2 }), packageData: null });
  assert.match(html, /Đường dẫn thanh toán đã hết hạn/); assert.match(html, /Thanh toán lại/); assert.ok(!html.includes('Tạo checkout để thử lại'));
});

test('expired QR can be renewed but paid, review, final and assigned cases cannot', () => {
  const d = detail(), tx = transaction();
  d.payments = [{ status: 0 }];
  assert.equal(rules.canRenewExpiredCheckout(d, tx, now), false);
  assert.equal(rules.canRenewExpiredCheckout(d, tx, Date.parse(until)), true);
  for (const changes of [{ status: 1 }, { requiresReview: true }, { reconciliationRequired: true }])
    assert.equal(rules.canRenewExpiredCheckout(d, { ...tx, ...changes }, Date.parse(until)), false);
  for (const payment of [{ status: 1 }, { status: 0, requiresManualReview: true }]) {
    d.payments = [payment]; assert.equal(rules.canRenewExpiredCheckout(d, tx, Date.parse(until)), false);
  }
  d.payments = []; d.assignments = [{ status: 0 }];
  assert.equal(rules.canRenewExpiredCheckout(d, tx, Date.parse(until)), false);
});

test('renewal POST is verification-scoped and sends no amount, slot or deadline', async () => {
  let call;
  const service = load('services/verification-payment.service', { '@/constants/config': { API_URL: 'https://example.test/api' }, '@/services/api': { apiRequest: async (path, options) => { call = { path, options }; return transaction(); } } }).verificationPaymentService;
  await service.renew('v');
  assert.equal(call.path, '/project-verifications/v/payments/renew');
  assert.equal(call.options.method, 'POST'); assert.equal(call.options.body, undefined);
});

test('checkout polling only reads, pauses in background, stops after three failures and cleans up', async () => {
  let focus, appChange, timer;
  let reads = 0, posts = 0, failed = false, paid = false, removed = 0;
  let signal;
  const appState = { currentState: 'active', addEventListener: (_, cb) => { appChange = cb; return { remove() { removed++; } }; } };
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/components/projects/VerificationCheckoutScreen.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const imports = {
    react: { useState: initial => [initial, () => {}], useRef: current => ({ current }), useCallback: fn => fn, useEffect() {} },
    'react-native': { useWindowDimensions: () => ({ width: 1024 }), Platform: { OS: 'android' }, AppState: appState, Linking: { addEventListener: () => ({ remove() { removed++; } }) }, StyleSheet: { create: v => v } },
    '@/components/navigation/DetailNavigation': {},
    'react-native-safe-area-context': {},
    'expo-router': { router: {}, useFocusEffect: cb => { focus = cb; }, useLocalSearchParams: () => ({ id: 'v' }) },
    'expo-web-browser': {}, '@/components/ui/Button': {}, '@/components/projects/PaymentQrCode': {}, '@/constants/colors': { colors: {} }, './hub/ProjectHubUI': {},
    '@/store/auth.store': { useAuthStore: () => ({ isAuthenticated: true, isLoading: false, account: { id: 'a', profile: { id: 'owner' } } }) }, '@/services/api': { ApiError: class extends Error {} },
    '@/services/verification-checkout': { loadVerificationCheckout: async (_, s) => { reads++; signal = s; if (failed) throw Error('Offline'); return { detail: detail(), transaction: transaction({ status: paid ? 1 : 0 }), packageData: null }; } },
    '@/services/verification-payment.service': { verificationPaymentService: { create: () => { posts++; } } },
    '@/utils/payment-return': { rememberPayment: async () => {} }, '@/components/ui/Loading': {}, '@/utils/verification-date': { verificationDate: value => value },
    '@/utils/verification-payment': rules, '@/utils/verification-booking': booking,
  };
  vm.runInNewContext(source, { exports, Intl, Date, AbortController, setInterval: () => 1, clearInterval() {}, setTimeout: cb => { timer = cb; return 1; }, clearTimeout: () => { timer = null; }, require: key => key === '@/utils/verification-dossier' ? dossier : key === './PaymentQrCode' ? (imports['@/components/projects/PaymentQrCode'] ?? {}) : key in imports ? imports[key] : require(key) });
  exports.VerificationCheckoutScreen();
  const cleanup = focus();
  const flush = () => new Promise(resolve => setImmediate(resolve));
  await flush(); assert.equal(reads, 1); assert.equal(posts, 0); assert.ok(timer);
  appState.currentState = 'background'; appChange(); assert.equal(timer, null);
  await flush(); assert.equal(reads, 1);
  appState.currentState = 'active'; appChange(); await flush(); assert.equal(reads, 2);
  failed = true;
  for (let i = 0; i < 3; i++) { assert.ok(timer); const tick = timer; timer = null; tick(); await flush(); }
  assert.equal(timer, null); assert.equal(posts, 0);
  cleanup(); assert.equal(signal.aborted, true); assert.equal(removed, 2);
});

test('renewal opens the PayOS URL even when the refreshed transaction omits it', async () => {
  const expired = { detail: detail(), transaction: transaction(), packageData: null };
  const renewedDetail = detail();
  renewedDetail.verification.reservedUntil = '2099-10-21T02:00:00Z';
  renewedDetail.verification.scheduledStartAt = '2099-10-22T02:00:00Z';
  const renewed = transaction({ id: 'renewed', expiredAt: renewedDetail.verification.reservedUntil });
  const refreshed = { detail: renewedDetail, transaction: { ...renewed, checkoutUrl: null }, packageData: null };
  const buttons = [], redirects = [];
  let stateIndex = 0, renewedPayment = false, focus;
  const Button = () => null;
  const jsx = (type, props) => { if (type === Button) buttons.push(props); };
  const imports = {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    react: { useState: initial => [[expired, false][stateIndex++] ?? initial, () => {}], useRef: current => ({ current }), useCallback: fn => fn, useEffect() {} },
    'react-native': { useWindowDimensions: () => ({ width: 1024 }), Platform: { OS: 'web' }, StyleSheet: { create: v => v },
      AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) }, Linking: { addEventListener: () => ({ remove() {} }) } },
    'expo-router': { router: {}, useFocusEffect: cb => { focus = cb; }, useLocalSearchParams: () => ({ id: 'v' }) },
    '@/store/auth.store': { useAuthStore: () => ({ isAuthenticated: true, account: { id: 'a', profile: { id: 'owner' } } }) },
    '@/services/api': { ApiError: class extends Error {} },
    '@/services/verification-checkout': { loadVerificationCheckout: async () => renewedPayment ? refreshed : expired },
    '@/services/verification-payment.service': { verificationPaymentService: { renew: async () => { renewedPayment = true; return renewed; } } },
    '@/utils/verification-payment': rules, '@/utils/verification-booking': booking,
    '@/constants/colors': { colors: {} }, '@/components/navigation/DetailNavigation': {},
    'react-native-safe-area-context': {}, '@/components/ui/Button': { Button }, './hub/ProjectHubUI': {},
    '@/utils/payment-return': { rememberPayment: async () => {} }, '@/components/ui/Loading': {},
    '@/utils/verification-date': { verificationDate: value => value },
  };
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/components/projects/VerificationCheckoutScreen.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, Intl, Date, AbortController, window: { location: { assign: url => redirects.push(url) } },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}, require: key => key === '@/utils/verification-dossier' ? dossier : key === './PaymentQrCode' ? (imports['@/components/projects/PaymentQrCode'] ?? {}) : key in imports ? imports[key] : require(key) });
  exports.VerificationCheckoutScreen();
  const cleanup = focus();
  await new Promise(resolve => setImmediate(resolve));
  await buttons.find(button => button.title === 'Thanh toán lại').onPress();
  assert.deepEqual(redirects, [renewed.checkoutUrl]);
  cleanup();
});

test('opening or refreshing checkout never creates a payment without user action', async () => {
  const source = ts.transpileModule(fs.readFileSync('src/components/projects/VerificationCheckoutScreen.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  for (const scenario of ['first', 'pending', 'failed', 'paid', 'review', 'expired']) {
    let focus, foreground, timer, reads = 0, posts = 0;
    const d = detail();
    d.verification.reservedUntil = '2099-10-21T02:00:00Z';
    d.verification.scheduledStartAt = '2099-10-22T02:00:00Z';
    let tx = null;
    if (scenario === 'pending') tx = transaction();
    if (scenario === 'failed') tx = transaction({ status: 2 });
    if (scenario === 'paid') d.payments = [{ status: 1 }];
    if (scenario === 'review') d.payments = [{ status: 2, requiresManualReview: true }];
    if (scenario === 'expired') d.verification.reservedUntil = '2000-01-01T00:00:00Z';
    const exports = {};
    const imports = {
      react: { useState: initial => [initial, () => {}], useRef: current => ({ current }), useCallback: fn => fn, useEffect() {} },
      'react-native': { useWindowDimensions: () => ({ width: 1024 }), Platform: { OS: 'android' }, AppState: { currentState: 'active', addEventListener: (_, cb) => { foreground = cb; return { remove() {} }; } }, Linking: { addEventListener: () => ({ remove() {} }) }, StyleSheet: { create: v => v } },
      'expo-router': { router: {}, useFocusEffect: cb => { focus = cb; }, useLocalSearchParams: () => ({ id: 'v' }) },
      '@/store/auth.store': { useAuthStore: () => ({ isAuthenticated: true, isLoading: false, account: { id: 'a', profile: { id: 'owner' } } }) },
      '@/services/api': { ApiError: class extends Error {} },
      '@/services/verification-checkout': { loadVerificationCheckout: async () => { reads++; return { detail: d, transaction: tx, packageData: null }; } },
      '@/services/verification-payment.service': { verificationPaymentService: { create: async () => { posts++; } } },
      '@/utils/verification-payment': rules, '@/utils/verification-booking': booking,
      '@/constants/colors': { colors: {} }, '@/components/navigation/DetailNavigation': {},
      'react-native-safe-area-context': {}, 'expo-web-browser': {}, '@/components/ui/Button': {},
      '@/components/projects/PaymentQrCode': {}, './hub/ProjectHubUI': {},
      '@/utils/payment-return': { rememberPayment() {} }, '@/components/ui/Loading': {},
      '@/utils/verification-date': { verificationDate: value => value },
    };
    vm.runInNewContext(source, { exports, Intl, Date, AbortController, setInterval: () => 1, clearInterval() {}, setTimeout: cb => { timer = cb; return 1; }, clearTimeout: () => { timer = null; }, require: key => key === '@/utils/verification-dossier' ? dossier : key === './PaymentQrCode' ? (imports['@/components/projects/PaymentQrCode'] ?? {}) : key in imports ? imports[key] : require(key) });
    exports.VerificationCheckoutScreen();
    const cleanup = focus(), flush = () => new Promise(resolve => setImmediate(resolve));
    await flush();
    assert.equal(reads, 1);
    assert.equal(posts, 0, scenario);
    if (timer) { timer(); await flush(); }
    foreground(); await flush();
    assert.equal(posts, 0, `${scenario}: polling/focus cannot repeat creation`);
    cleanup();
  }
});

test('refocusing during payment creation releases the busy state and reloads without redirecting', async () => {
  const d = detail();
  d.verification.reservedUntil = '2099-10-21T02:00:00Z';
  d.verification.scheduledStartAt = '2099-10-22T02:00:00Z';
  const snapshot = { detail: d, transaction: null, packageData: { name: 'Verification', price: 120000 } };
  const busy = [], buttons = [];
  let focus, finishCreate, stateIndex = 0, reads = 0, starts = 0, opens = 0;
  const createResponse = new Promise(resolve => { finishCreate = resolve; });
  const Button = () => null;
  const jsx = (type, props) => { if (type === Button) buttons.push(props); };
  const imports = {
    'react/jsx-runtime': { jsx, jsxs: jsx },
    react: { useState: initial => {
      const index = stateIndex++;
      if (index === 0) return [snapshot, () => {}];
      if (index === 1) return [false, () => {}];
      return [initial, index === 2 ? value => busy.push(value) : () => {}];
    }, useRef: current => ({ current }), useCallback: fn => fn, useEffect() {} },
    'react-native': { useWindowDimensions: () => ({ width: 1024 }), Platform: { OS: 'android' }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) }, Linking: { addEventListener: () => ({ remove() {} }), openURL: async () => { opens++; } }, StyleSheet: { create: v => v } },
    'expo-router': { router: {}, useFocusEffect: cb => { focus = cb; }, useLocalSearchParams: () => ({ id: 'v' }) },
    '@/store/auth.store': { useAuthStore: () => ({ isAuthenticated: true, isLoading: false, account: { id: 'a', profile: { id: 'owner' } } }) },
    '@/services/api': { ApiError: class extends Error {} },
    '@/services/verification-checkout': { loadVerificationCheckout: async () => { reads++; return snapshot; } },
    '@/services/verification-payment.service': { verificationPaymentService: { create: () => { starts++; return createResponse; } } },
    '@/utils/verification-payment': rules, '@/utils/verification-booking': booking,
    '@/constants/colors': { colors: {} }, '@/components/navigation/DetailNavigation': {},
    'react-native-safe-area-context': {}, '@/components/ui/Button': { Button }, './hub/ProjectHubUI': {},
    '@/utils/payment-return': { rememberPayment: async () => {} }, '@/components/ui/Loading': {},
    '@/utils/verification-date': { verificationDate: value => value },
  };
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/components/projects/VerificationCheckoutScreen.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, Intl, Date, AbortController, setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}, require: key => key === '@/utils/verification-dossier' ? dossier : key === './PaymentQrCode' ? (imports['@/components/projects/PaymentQrCode'] ?? {}) : key in imports ? imports[key] : require(key) });
  exports.VerificationCheckoutScreen();
  const blur = focus();
  const flush = () => new Promise(resolve => setImmediate(resolve));
  await flush();
  const action = buttons.find(button => button.title === 'Thanh toán qua PayOS').onPress();
  await flush();
  assert.equal(starts, 1);
  blur();
  const cleanup = focus();
  finishCreate(transaction({ expiredAt: d.verification.reservedUntil }));
  await action;
  assert.deepEqual(busy, [true, false]);
  assert.equal(opens, 0);
  assert.equal(reads, 3);
  cleanup();
});

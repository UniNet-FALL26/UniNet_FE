const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, imports = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, URLSearchParams, ...globals, require: name => { if (name in imports) return imports[name]; throw Error(name); } });
  return exports;
}

const loadLinks = globals => load('src/utils/password-reset-link.ts', {}, globals);
test('both routes accept fragment and query, preferring fragment and decoding exactly once', () => {
  const links = loadLinks();
  for (const route of ['forgot-password', 'reset-password']) {
    for (const separator of ['#', '?']) {
      for (const origin of ['https://example.test/', 'uninet://', 'uninet:///', 'exp://localhost:8081/--/', '/']) {
        const result = links.passwordResetLink(`${origin}${route}${separator}token=ABC123`);
        assert.equal(result.route, route);
        assert.equal(result.token, 'ABC123');
      }
    }
  }
  assert.equal(links.passwordResetLink('/forgot-password?token=QUERY#token=FRAGMENT').token, 'FRAGMENT');
  assert.equal(links.passwordResetLink('/reset-password#token=A%2BB%2FC%3D').token, 'A+B/C=');
  assert.equal(links.passwordResetLink('/reset-password?token=A+B/C=').token, 'A+B/C=');
});

test('empty, ambiguous or malformed credentials are invalid, not ordinary forgot visits', () => {
  const links = loadLinks();
  for (const value of ['token=', 'token', 'token=%ZZ', '%74oken=%ZZ', 'token=a%20b', 'token=ABC%0A', 'token=token%3DABC', 'token=A&token=B', 'token=a%2520b', `token=${'A'.repeat(4097)}`]) {
    assert.equal(links.passwordResetLink(`/forgot-password#${value}`).token, '');
  }
  assert.equal(links.passwordResetLink('/forgot-password?token=QUERY#token=').token, '');
  assert.equal(links.passwordResetLink('/forgot-password'), null);
  assert.equal(links.passwordResetLink('/reset-password'), null);
  assert.equal(links.passwordResetLink('/assessor-onboarding/profile#token=ABC'), null);
});

test('web URL is scrubbed immediately; token is only available through a one-use memory handoff', () => {
  const historyState = { id: 123 };
  const window = { location: { href: 'https://example.test/forgot-password?token=ABC#token=DEF', pathname: '/forgot-password' }, history: { state: historyState, replaceState(state, _, url) {
    assert.equal(state, historyState);
    assert.equal(url, '/forgot-password');
    window.location.href = `https://example.test${url}`;
  } } };
  const links = loadLinks({ window });
  assert.equal(links.captureWebPasswordResetLink(), true);
  assert.equal(window.location.href, 'https://example.test/forgot-password');
  assert.equal(links.takePasswordResetLink('reset-password'), null);
  assert.equal(links.takePasswordResetLink('forgot-password').token, 'DEF');
  assert.equal(links.takePasswordResetLink('forgot-password'), null);
  assert.equal(links.captureWebPasswordResetLink(), false);
});

test('native cold and warm links reach clean reset route, without breaking onboarding or normal routes', () => {
  const links = loadLinks();
  const onboarding = load('src/utils/assessor-onboarding.ts');
  const intent = load('src/app/+native-intent.tsx', { '@/utils/password-reset-link': links, '@/utils/assessor-onboarding': onboarding });
  for (const initial of [true, false]) {
    assert.equal(intent.redirectSystemPath({ path: 'uninet://forgot-password#token=ABC123', initial }), '/reset-password');
    assert.equal(links.takePasswordResetLink('reset-password').token, 'ABC123');
    assert.equal(intent.redirectSystemPath({ path: 'uninet://reset-password?token=', initial }), '/reset-password');
    assert.equal(links.takePasswordResetLink('reset-password').token, '');
    assert.equal(intent.redirectSystemPath({ path: 'uninet://reset-password', initial }), '/reset-password');
    assert.equal(links.takePasswordResetLink('reset-password').token, '');
  }
  let received;
  const unsubscribe = links.subscribePasswordResetLink(() => { received = links.takePasswordResetLink('reset-password'); });
  intent.redirectSystemPath({ path: 'uninet://reset-password#token=NEW', initial: false });
  assert.equal(received.token, 'NEW');
  unsubscribe();
  const token = 'A'.repeat(43);
  assert.equal(intent.redirectSystemPath({ path: `uninet:///assessor-onboarding/profile#token=${token}`, initial: false }), '/assessor-onboarding/profile');
  assert.equal(onboarding.consumeOnboardingLink('profile'), token);
  assert.equal(intent.redirectSystemPath({ path: '/forgot-password', initial: false }), '/forgot-password');
});

test('recovery errors use fixed localized messages instead of exposing response data', () => {
  const feedback = load('src/utils/api-feedback.ts');
  const error = (status, code) => feedback.apiErrorMessage('/auth/reset-password', status, { code, message: 'Mã bí mật ABC123' });
  for (const code of ['INVALID_PASSWORD_RESET_TOKEN', 'INVALID_RESET_TOKEN', 'RESET_TOKEN_EXPIRED', 'PASSWORD_RESET_TOKEN_USED']) {
    assert.equal(error(400, code), feedback.recoveryInvalidLink);
  }
  assert.equal(error(400, 'INVALID_PASSWORD'), feedback.recoveryPasswordRule);
  assert.equal(error(400, 'PASSWORD_MISMATCH'), feedback.recoveryMismatch);
  assert.match(error(429), /quá nhiều yêu cầu/);
  assert.match(error(503, 'PASSWORD_RESET_UNAVAILABLE'), /tạm thời không khả dụng/);
  assert.match(feedback.passwordRecoveryErrorMessage(), /Không thể kết nối/);
  assert.ok(!error(400, 'UNKNOWN').includes('ABC123'));
});

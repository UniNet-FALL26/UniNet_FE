// Run against an exported web build; no email, real accounts or API are needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dist = path.resolve(process.env.RECOVERY_WEB_DIST || 'dist/password-reset-test');
const origin = 'https://uninet.test';
const token = 'FixtureResetToken123';
const password = 'NewPassword123';
const invalidMessage = 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu liên kết mới.';

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    let requests = [], responseCode = 204, responseError = '', sessionRestored = false;
    const account = { id: 'other-account', email: 'other@example.test', role: 0, profileComplete: true, profile: { id: 'other-profile', fullName: 'Other Account' } };
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname.includes('/api/')) {
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': '*' } });
        const headers = { 'Access-Control-Allow-Origin': '*' };
        if (url.pathname.endsWith('/auth/me')) {
          await new Promise(resolve => setTimeout(resolve, 400));
          sessionRestored = true;
          return route.fulfill({ headers, json: account });
        }
        if (/\/auth\/(forgot-password|reset-password)$/.test(url.pathname)) {
          requests.push({ path: url.pathname, method: request.method(), headers: request.headers(), body: request.postDataJSON() });
          await new Promise(resolve => setTimeout(resolve, 250));
          if (url.pathname.endsWith('forgot-password')) return route.fulfill({ status: 202, headers, json: { message: 'If the account is eligible, a password reset email will be sent.' } });
          if (responseCode === 204) return route.fulfill({ status: 204, headers });
          return route.fulfill({ status: responseCode, headers, json: { code: responseError } });
        }
        return route.fulfill({ headers, json: [] });
      }
      if (url.origin !== origin) return route.abort();
      const requested = path.resolve(dist, '.' + decodeURIComponent(url.pathname));
      if (!requested.startsWith(dist + path.sep) && requested !== dist) return route.abort();
      const candidates = [requested + '.html', requested, path.join(dist, 'index.html')];
      const file = candidates.find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const leaked = [];
    page.on('console', message => { if (message.text().includes(token)) leaked.push('console'); });
    page.on('pageerror', error => { if (error.message.includes(token)) leaked.push('pageerror'); });
    const heading = title => page.getByRole('heading', { name: title, exact: true });
    const open = async url => { await page.goto(origin + url); };
    const fill = async (value, confirmation) => {
      await page.getByPlaceholder('Nhập mật khẩu mới', { exact: true }).fill(value);
      await page.getByPlaceholder('Nhập lại mật khẩu mới', { exact: true }).fill(confirmation);
    };
    const submit = () => page.getByRole('button', { name: 'Đặt lại mật khẩu', exact: true });
    for (const route of ['forgot-password', 'reset-password']) {
      for (const separator of ['#', '?']) {
        await open(`/${route}${separator}token=${token}`);
        await heading('Đặt lại mật khẩu').waitFor();
        await page.getByPlaceholder('Nhập mật khẩu mới', { exact: true }).waitFor();
        assert.equal(new URL(page.url()).hash, '');
        assert.equal(new URL(page.url()).search, '');
        assert.equal(await page.evaluate(secret => JSON.stringify({ ...localStorage, ...sessionStorage, history: history.state }).includes(secret), token), false);
      }
    }
    assert.equal(requests.length, 0, 'opening links must not submit resets');
    await open('/reset-password');
    await page.getByText(invalidMessage, { exact: true }).waitFor();
    await open('/forgot-password#token=');
    await page.getByText(invalidMessage, { exact: true }).waitFor();
    await page.getByText('Yêu cầu liên kết mới', { exact: true }).click();
    await heading('Quên mật khẩu?').waitFor();
    await page.getByPlaceholder('example@gmail.com').fill('student@example.test');
    await page.getByRole('button', { name: 'Gửi liên kết đặt lại mật khẩu' }).click();
    await heading('Kiểm tra email của bạn').waitFor();
    assert.deepEqual(requests[0].body, { email: 'student@example.test' });

    await open(`/forgot-password#token=${token}`);
    await fill('short', 'short');
    await submit().click();
    await page.getByRole('alert').filter({ hasText: 'Mật khẩu cần có từ 8 đến 1024 ký tự, bao gồm ít nhất một chữ cái và một chữ số.' }).waitFor();
    await fill(password, 'OtherPassword123');
    await submit().click();
    await page.getByText('Mật khẩu xác nhận không khớp.').waitFor();
    assert.equal(requests.length, 1);

    // The same backend error represents invalid, expired and consumed tokens.
    for (const [status, code, message] of [[400, 'INVALID_PASSWORD_RESET_TOKEN', invalidMessage], [429, '', 'Bạn đã thực hiện quá nhiều yêu cầu. Vui lòng thử lại sau.'], [503, 'PASSWORD_RESET_UNAVAILABLE', 'Chức năng đặt lại mật khẩu tạm thời không khả dụng. Vui lòng thử lại sau.']]) {
      responseCode = status; responseError = code;
      await open(`/reset-password#token=${token}`);
      await fill(password, password); await submit().click();
      await page.getByText(message, { exact: true }).waitFor();
    }
    await page.evaluate(() => sessionStorage.setItem('uninet.session.v1', JSON.stringify({ accessToken: 'old-access', refreshToken: 'old-refresh' })));
    responseCode = 204;
    await open(`/forgot-password#token=${token}`);
    await page.waitForFunction(() => document.body.innerText.includes('Đặt lại mật khẩu'));
    await new Promise(resolve => setTimeout(resolve, 1000));
    assert.equal(sessionRestored, true);
    await fill(password, password);
    const before = requests.length;
    await submit().dblclick();
    await heading('Chào mừng trở lại').waitFor();
    assert.equal(requests.length, before + 1);
    const last = requests.at(-1);
    assert.equal(last.headers.authorization, undefined);
    assert.deepEqual(last.body, { token, newPassword: password, confirmPassword: password });
    assert.equal(await page.evaluate(() => sessionStorage.getItem('uninet.session.v1')), null);
    assert.equal(await page.evaluate(secret => JSON.stringify({ ...localStorage, ...sessionStorage, history: history.state }).includes(secret), token), false);
    assert.deepEqual(leaked, []);
    await page.setViewportSize({ width: 390, height: 844 });
    await open(`/reset-password#token=${token}`);
    await page.getByPlaceholder('Nhập mật khẩu mới', { exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, '');
    console.log('PASS: four clean URL formats, invalid/missing token, forgot flow, validation, API errors, session restore, reset success, duplicate submit and no token persistence');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error.message.replaceAll(token, '[fixture-token]')); process.exitCode = 1; });

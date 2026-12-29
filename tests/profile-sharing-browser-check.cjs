const { chromium } = require('C:/Users/minec/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sample = require('../src/data/profile-sample.json');
const origin = process.env.PROFILE_TEST_ORIGIN || 'http://localhost:8081';

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const data = structuredClone(sample);
    data.isOwner = true;
    data.profile = { ...data.profile, id: 'share-profile-id', fullName: 'Nguyễn Minh Anh', displayName: 'Nguyễn Minh Anh', nickname: 'minhanh', avatarUrl: null, coverUrl: null, isVerified: true };
    const account = { id: 'different-account-id', email: 'share@example.test', role: 0, profileComplete: true, profile: data.profile };
    async function fixture(route) {
      const request = route.request(), path = new URL(request.url()).pathname;
      const ok = json => route.fulfill({ json });
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 });
      if (path.endsWith('/auth/login')) return ok({ account, accessToken: 'fixture-access', refreshToken: 'fixture-refresh', requiresProfileCompletion: false });
      if (path.endsWith('/auth/me')) return ok(account);
      if (path.endsWith('/profile/portfolio/me')) return ok(data);
      if (path.endsWith('/profile/public/' + data.profile.id)) {
        if (!request.headers().authorization) return route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED' } });
        return ok({ ...data.profile, role: 0, websites: [] });
      }
      if (path.endsWith('/profile/portfolio/' + data.profile.id)) return ok({ ...data, isOwner: false });
      if (path.endsWith('/notifications')) return ok({ items: [], total: 0, unreadCount: 0, page: 1, pageSize: 1 });
      if (path.endsWith('/notifications/unread-count')) return ok({ count: 0 });
      return ok([]);
    }
    await context.route('**/api/**', fixture);
    // Isolate OS share/clipboard side effects while exercising the real dialog and Expo adapters.
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async value => { if (window.__copyFails) throw new Error('Denied'); window.__copiedProfile = value; },
      } });
      document.execCommand = () => { if (window.__copyFails) throw new Error('Denied'); return false; };
      Object.defineProperty(navigator, 'share', { configurable: true, value: async value => {
        if (window.__shareMode === 'cancel') throw new DOMException('Cancelled', 'AbortError');
        if (window.__shareMode === 'fail') throw new Error('Denied');
        window.__sharedProfile = value;
      } });
    });
    page.setDefaultTimeout(20000);
    await page.goto(origin + '/login', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelectorAll('input').length >= 2 && [...document.querySelectorAll('input')].every(input => Object.keys(input).some(key => key.startsWith('__reactProps') && typeof input[key]?.onChange === 'function')));
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(account.email);
    await page.getByRole('textbox', { name: 'Mật khẩu', exact: true }).fill('fixture-password');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL(url => !url.pathname.includes('/login'));
    await page.goto(origin + '/(tabs)/profile');
    const header = page.getByTestId('student-profile-header');
    const share = page.getByRole('button', { name: 'Chia sẻ hồ sơ', exact: true });
    await share.waitFor().catch(async error => {
      console.error('Profile page:', page.url(), (await page.locator('body').innerText()).slice(0, 1800), errors);
      throw error;
    });
    assert.equal(await header.getByRole('button', { name: 'Chia sẻ hồ sơ', exact: true }).count(), 0);
    const password = page.getByRole('button', { name: 'Đổi mật khẩu', exact: true });
    assert.ok((await share.boundingBox()).y >= (await password.boundingBox()).y + (await password.boundingBox()).height);
    assert.equal(await header.getByRole('tab').count(), 5);
    fs.mkdirSync('dist/profile-sharing', { recursive: true });
    const expected = origin + '/profile/view/' + data.profile.id;
    for (const width of [320, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(origin + (width >= 1200 ? '/(tabs)/profile' : '/settings'));
      await share.scrollIntoViewIfNeeded();
      await share.click();
      const dialog = page.getByRole('dialog', { name: 'Chia sẻ hồ sơ', exact: true });
      await dialog.waitFor();
      assert.equal(await dialog.getByRole('textbox', { name: 'Liên kết hồ sơ' }).inputValue(), expected);
      await dialog.getByRole('button', { name: 'Sao chép liên kết', exact: true }).click();
      await dialog.getByText('Đã sao chép liên kết hồ sơ.', { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => window.__copiedProfile), expected);
      const bounds = await dialog.boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, `Dialog fits ${width}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: `dist/profile-sharing/dialog-${width}.png`, animations: 'disabled' });
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
    }
    // Keyboard activation preserves the selected profile tab.
    await share.focus(); await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Chia sẻ hồ sơ', exact: true });
    await dialog.getByRole('button', { name: 'Chia sẻ qua…' }).click();
    assert.equal((await page.evaluate(() => window.__sharedProfile)).url, expected);
    await page.evaluate(() => { window.__shareMode = 'cancel'; });
    await dialog.getByRole('button', { name: 'Chia sẻ qua…' }).click();
    assert.equal(await dialog.getByRole('alert').count(), 0);
    await page.evaluate(() => { window.__shareMode = 'fail'; });
    await dialog.getByRole('button', { name: 'Chia sẻ qua…' }).click();
    await dialog.getByRole('alert').filter({ hasText: 'Chưa chia sẻ được hồ sơ' }).waitFor();
    await page.evaluate(() => { window.__copyFails = true; });
    await dialog.getByRole('button', { name: 'Sao chép liên kết', exact: true }).click();
    await dialog.getByRole('alert').filter({ hasText: 'Chưa sao chép được liên kết' }).waitFor();
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
    assert.equal(await header.getByRole('tab', { name: 'Hồ sơ', exact: true }).getAttribute('aria-selected'), 'true');
    await page.screenshot({ path: 'dist/profile-sharing/toolbar-1440.png' });

    // A separate browser session opens the copied URL as a recipient.
    const recipientContext = await browser.newContext();
    await recipientContext.route('**/api/**', fixture);
    const recipient = await recipientContext.newPage();
    recipient.on('pageerror', error => errors.push(error.message));
    await recipient.goto(expected);
    await recipient.getByTestId('profile-view-header').waitFor();
    await recipient.getByText(data.profile.fullName, { exact: true }).first().waitFor();
    assert.equal(await recipient.getByTestId('student-profile-edit-action').count(), 0);
    assert.equal(new URL(recipient.url()).pathname, '/profile/view/' + data.profile.id);
    assert.deepEqual(errors, []);
    console.log('Verified share placement, copy/share/cancel/error states, keyboard, 320/768/1024/1440 layouts and recipient public profile; no page errors.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

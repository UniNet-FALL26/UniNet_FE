const { chromium } = require('C:/Users/minec/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sample = require('../src/data/profile-sample.json');
const origin = process.env.FRIEND_TEST_ORIGIN || 'http://localhost:8081';
const targetId = '9a5c1ba7-e8a7-4e2e-495d-96d66e7f0001';

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(15000);
    const errors = [], requests = [], sends = [];
    page.on('pageerror', error => errors.push(error.message));
    const data = structuredClone(sample); data.isOwner = true;
    data.profile = { ...data.profile, id: 'own-profile', fullName: 'Người tìm kiếm', isVerified: true };
    const account = { id: 'own-account', email: 'search@example.test', role: 0, profileComplete: true, profile: data.profile };
    const person = (key, nickname, relationship, profileId = 'profile-' + key) => ({ accountId: key, profileId, fullName: 'Trịnh Trọng Quyền', nickname, avatarUrl: null, role: 0, mutualFriendsCount: 2, relationship, friendshipId: relationship === 'none' ? null : 'friend-' + key, friendshipVersion: 1 });
    const people = [person('exact', 'quyen', 'none', targetId), person('known', 'quyen.dev', 'friends'), person('pending', 'quyen.test', 'outgoing')];
    let failSearch = false;
    const key = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
    await page.route('**/api/**', route => {
      const request = route.request(), url = new URL(request.url()), path = url.pathname;
      const ok = json => route.fulfill({ json });
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 });
      if (path.endsWith('/auth/login')) return ok({ account, accessToken: 'fixture-access', refreshToken: 'fixture-refresh', requiresProfileCompletion: false });
      if (path.endsWith('/auth/me')) return ok(account);
      if (path.endsWith('/profile/portfolio/me')) return ok(data);
      if (path.endsWith('/profile/public/' + targetId)) return ok({ ...people[0], id: targetId, websites: [] });
      if (path.endsWith('/profile/portfolio/' + targetId)) return ok({ ...data, isOwner: false, profile: { ...data.profile, id: targetId, fullName: people[0].fullName, displayName: people[0].fullName } });
      if (path.includes('/relationship/')) return ok(people[0]);
      if (path.endsWith('/messaging/direct/profile-known')) return ok({ conversationId: null, peer: people[1], isBlocked: false });
      if (path.endsWith('/messaging/conversations')) return ok({ items: [], hasMore: false, nextCursor: null });
      if (path.endsWith('/friendships/requests') && request.method() === 'POST') {
        const id = request.postDataJSON().receiverAccountId; sends.push(id);
        const target = people.find(person => person.accountId === id);
        target.relationship = 'outgoing'; target.friendshipId = 'new-friendship';
        return ok(target);
      }
      if (/\/friendships(?:\/people|\/requests\/received)?$/.test(path)) {
        const term = url.searchParams.get('q') || ''; requests.push({ path, term });
        if (failSearch && path.endsWith('/people')) return route.fulfill({ status: 500, json: { message: 'Tìm kiếm tạm thời gián đoạn.' } });
        const items = path.endsWith('/people') ? people.filter(person => key(person.fullName).includes(key(term)) || key(person.nickname).includes(key(term))) : path.endsWith('/received') ? [] : people.filter(person => person.relationship === 'friends');
        return ok({ items, page: 1, pageSize: 20, total: items.length });
      }
      if (path.endsWith('/notifications')) return ok({ items: [], total: 0, unreadCount: 0 });
      if (path.endsWith('/unread-count')) return ok({ count: 0 });
      return ok([]);
    });
    await page.goto(origin + '/login', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelectorAll('input').length >= 2 && [...document.querySelectorAll('input')].every(input => Object.keys(input).some(key => key.startsWith('__reactProps') && typeof input[key]?.onChange === 'function')));
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(account.email);
    await page.getByRole('textbox', { name: 'Mật khẩu', exact: true }).fill('fixture-password');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL(url => !url.pathname.includes('/login'));
    await page.goto(origin + '/(tabs)/profile?tab=friends');
    const input = page.getByRole('textbox', { name: 'Tìm bạn', exact: true });
    const panel = page.getByTestId('friends-panel');
    await panel.getByTestId('friend-person-known').waitFor();
    assert.equal(await page.getByRole('textbox', { name: 'Tìm bạn', exact: true }).count(), 1);
    for (const value of ['Trịnh Trọng Quyền', 'trinh trong quyen', 'TRINH TRONG QUYEN']) {
      await input.fill(value);
      await panel.getByRole('heading', { name: 'Kết quả tìm kiếm (3)', exact: true }).waitFor();
      for (const person of people) await panel.getByText('@' + person.nickname, { exact: true }).waitFor();
    }
    await panel.getByTestId('friend-person-known').getByRole('button', { name: 'Nhắn tin', exact: true }).waitFor();
    await panel.getByTestId('friend-person-known').getByRole('button', { name: 'Nhắn tin', exact: true }).click();
    await page.waitForURL(url => url.pathname === '/messages' && url.searchParams.get('profileId') === 'profile-known');
    await page.goBack(); await input.waitFor();
    await input.fill('quyen');
    await panel.getByRole('heading', { name: 'Kết quả tìm kiếm (3)', exact: true }).waitFor();
    await panel.getByTestId('friend-person-pending').getByText('2 bạn chung · Đã gửi lời mời', { exact: true }).waitFor();
    await panel.getByTestId('friend-person-exact').getByRole('button', { name: 'Kết bạn', exact: true }).click();
    await panel.getByTestId('friend-person-exact').getByRole('button', { name: 'Hủy lời mời', exact: true }).waitFor();
    assert.deepEqual(sends, ['exact']);
    await input.fill('@quyen.dev');
    await panel.getByRole('heading', { name: 'Kết quả tìm kiếm (1)', exact: true }).waitFor();
    assert.ok(requests.some(request => request.path.endsWith('/people') && request.term === 'quyen.dev'));
    await input.fill('no-such-person');
    await panel.getByText('Không tìm thấy người dùng phù hợp.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Xóa tìm kiếm', exact: true }).click();
    await panel.getByRole('heading', { name: 'Bạn bè (1)', exact: true }).waitFor();
    await panel.getByRole('tab', { name: 'Lời mời kết bạn', exact: true }).click();
    await input.fill('quyen.dev');
    await panel.getByRole('heading', { name: 'Kết quả tìm kiếm (1)', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Xóa tìm kiếm', exact: true }).click();
    await panel.getByRole('heading', { name: 'Lời mời kết bạn (0)', exact: true }).waitFor();
    failSearch = true;
    await input.fill('quyen');
    await panel.getByRole('alert').waitFor();
    failSearch = false;
    await panel.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await panel.getByRole('heading', { name: 'Kết quả tìm kiếm (3)', exact: true }).waitFor();
    fs.mkdirSync('dist/friend-search', { recursive: true });
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth, null, { timeout: 5000 }).catch(async error => {
        console.error('Overflow', width, await panel.evaluate(node => [...node.querySelectorAll('*')].filter(element => element.getBoundingClientRect().right > innerWidth + 1).slice(0, 10).map(element => ({ tag: element.tagName, text: element.textContent.slice(0, 70), width: element.getBoundingClientRect().width }))));
        await page.screenshot({ path: `dist/friend-search/overflow-${width}.png`, animations: 'disabled' });
        throw error;
      });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await page.screenshot({ path: `dist/friend-search/results-${width}.png`, animations: 'disabled' });
    }
    const pathBefore = new URL(page.url()).pathname;
    await input.fill(`https://evil.test/profile/view/${targetId}`);
    await panel.getByRole('alert').filter({ hasText: 'Liên kết hồ sơ UniNet không hợp lệ' }).waitFor();
    await input.press('Enter');
    assert.equal(new URL(page.url()).pathname, pathBefore);
    assert.equal(await panel.getByRole('button', { name: 'Tìm', exact: true }).isDisabled(), true);
    for (const method of ['enter', 'button']) {
      await input.fill(`https://uninet-pearl.vercel.app/profile/view/${targetId}`);
      await panel.getByText('Nhấn Tìm hoặc Enter để mở hồ sơ từ liên kết.', { exact: true }).waitFor();
      if (method === 'enter') await input.press('Enter');
      else await panel.getByRole('button', { name: 'Tìm', exact: true }).click();
      await page.waitForURL(url => url.pathname === '/profile/view/' + targetId);
      await page.getByTestId('profile-view-header').waitFor();
      await page.getByText(people[0].fullName, { exact: true }).first().waitFor();
      await page.goBack(); await input.waitFor();
    }
    assert.deepEqual(errors, []);
    console.log('Verified one search field: names/nicknames, discovery and relationship actions, clearing/tabs, retry, link validation/navigation, and mobile/desktop layout. No page errors.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

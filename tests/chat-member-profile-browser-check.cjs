const { chromium } = require('C:/Users/minec/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const sample = require('../src/data/profile-sample.json');
const origin = process.env.PROFILE_TEST_ORIGIN || 'http://localhost:8081';

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const people = ['Trịnh Trọng Quyền', 'KiDe'].map((fullName, index) => ({ fullName, accountId: `chat-account-${index}`, profileId: `chat-profile-${index}`, avatarUrl: avatar }));
    const account = { id: people[0].accountId, email: 'chat-member@example.test', role: 0, profileComplete: true, profile: { ...sample.profile, id: people[0].profileId, fullName: people[0].fullName, isVerified: true } };
    const group = { id: 'member-group', type: 1, name: 'Nhóm kiểm thử', avatarUrl: null, peer: null, relationship: 'group', isBlocked: false, blockedByMe: false, myRole: 2, isPinned: false, mutedUntil: null, unreadCount: 0, createdAt: '2026-12-01T00:00:00Z', lastMessageAt: null, lastMessage: null, project: null,
      members: people.map((person, index) => ({ person, role: index === 0 ? 2 : 0, joinedAt: '2026-12-01T00:00:00Z', leftAt: null, lastReadMessageId: null })) };
    const mutations = [];
    await page.route('**/api/**', route => {
      const request = route.request(), path = new URL(request.url()).pathname;
      const ok = json => route.fulfill({ json });
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 });
      if (path.endsWith('/auth/login')) return ok({ account, accessToken: 'fixture-access', refreshToken: 'fixture-refresh', requiresProfileCompletion: false });
      if (path.endsWith('/auth/me')) return ok(account);
      if (request.method() !== 'GET') mutations.push(path);
      if (path.endsWith('/profile/portfolio/me')) return ok({ ...sample, profile: account.profile, isOwner: true });
      const person = people.find(person => path.endsWith('/' + person.profileId));
      if (person && path.includes('/profile/public/')) return ok({ ...sample.profile, ...person, id: person.profileId, role: 0, websites: [] });
      if (person && path.includes('/profile/portfolio/')) return ok({ ...sample, profile: { ...sample.profile, ...person, displayName: person.fullName, id: person.profileId }, isOwner: person.accountId === account.id });
      if (person && path.includes('/relationship/')) return ok({ ...person, role: 0, nickname: 'fixture', relationship: 'friends', mutualFriendsCount: 0, friendshipId: 'fixture-friendship' });
      if (path.endsWith('/messaging/conversations/' + group.id)) return ok(group);
      if (path.endsWith('/messaging/conversations')) return ok({ items: [group], hasMore: false, nextCursor: null });
      if (path.endsWith('/messages')) return ok({ items: [], hasMore: false, nextCursor: null });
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
    for (const [width, routed] of [[1440, false], [1440, true], [390, true]]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const [index, target] of [[0, 'avatar'], [1, 'name'], [1, 'keyboard']]) {
        if (routed) await page.goto(origin + `/chat/${group.id}/settings?section=members`);
        else {
          await page.goto(origin + `/messages?conversationId=${group.id}`);
          await page.getByRole('button', { name: 'Thông tin cuộc trò chuyện', exact: true }).click();
          await page.getByText('Xem thành viên', { exact: true }).click();
        }
        const person = people[index];
        const identity = page.getByRole('button', { name: `Xem hồ sơ của ${person.fullName}`, exact: true });
        await identity.waitFor();
        if (target === 'avatar') await identity.getByRole('img', { name: person.fullName, exact: true }).click();
        else if (target === 'name') await identity.getByText(person.fullName, { exact: true }).click();
        else { await identity.focus(); await page.keyboard.press('Enter'); }
        await page.waitForURL(url => url.pathname === '/profile/view/' + person.profileId);
        await page.getByTestId('profile-view-header').waitFor();
        await page.getByText(person.fullName, { exact: true }).first().waitFor();
        await page.getByRole('dialog', { name: 'Thành viên nhóm', exact: true }).waitFor({ state: 'hidden' }).catch(error => { throw new Error(`Member popup remains open (width=${width}, routed=${routed}): ${error.message}`); });
        if (routed) {
          await page.goBack();
          await page.getByRole('button', { name: `Xem hồ sơ của ${person.fullName}`, exact: true }).waitFor();
        }
      }
    }
    assert.equal(mutations.some(path => /\/members(?:\/|$)/.test(path)), false);
    assert.deepEqual(errors, []);
    console.log('Verified avatar/name/keyboard profile navigation, modal dismissal, routed back navigation and mobile/desktop layouts. No member mutations or page errors.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

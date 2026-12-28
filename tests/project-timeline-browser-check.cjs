const assert = require('node:assert/strict');
const { chromium } = require('C:/Users/minec/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const sample = require('../src/data/profile-sample.json');
const origin = process.env.PROJECT_TIMELINE_TEST_ORIGIN || 'http://localhost:8086';

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(15000);
    const errors = [], writes = [];
    page.on('pageerror', error => errors.push(error.message));
    const data = structuredClone(sample); data.isOwner = true;
    const account = { id: 'timeline-owner', email: 'timeline@example.test', role: 0, profileComplete: true, profile: data.profile };
    const project = { id: 'timeline-fixture', title: 'Project timeline', description: 'Timeline fixture', technologies: [], status: 1, visibility: 1, mode: 'personal', isOwner: true, isMember: true,
      creator: { id: data.profile.id, fullName: data.profile.fullName, avatarUrl: null }, members: [],
      details: { description: null, features: [], results: {}, documents: [], media: [], links: [], startDate: '2026-01-01', actualEndDate: null, startDateIsCreationDate: true, completedAt: null },
      recruitment: null, myReview: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
    await page.route('**/api/**', async route => {
      const path = new URL(route.request().url()).pathname, method = route.request().method();
      const ok = json => route.fulfill({ json });
      if (method === 'OPTIONS') return route.fulfill({ status: 204 });
      if (path.endsWith('/auth/login')) return ok({ account, accessToken: 'fixture-access', refreshToken: 'fixture-refresh', requiresProfileCompletion: false });
      if (path.endsWith('/auth/me')) return ok(account);
      if (path.endsWith('/profile/portfolio/me')) return ok(data);
      if (path.endsWith('/project-hub/' + project.id + '/requests')) return ok({ items: [] });
      if (path.endsWith('/project-hub/' + project.id + '/complete') && method === 'POST') {
        assert.equal(route.request().postData(), null);
        project.status = 2; project.details.actualEndDate = '2026-01-31'; project.details.completedAt = '2026-01-31';
        return ok(project);
      }
      if (path.endsWith('/project-hub/' + project.id)) {
        if (method === 'PATCH') writes.push(route.request().postDataJSON());
        return ok(project);
      }
      if (path.endsWith('/projects/' + project.id + '/verifications')) return ok({ verifications: [], totalPages: 0, totalItems: 0 });
      if (path.endsWith('/notifications')) return ok({ items: [], total: 0, unreadCount: 0, page: 1, pageSize: 20 });
      if (path.endsWith('/notifications/unread-count')) return ok({ count: 0 });
      return ok([]);
    });
    await page.route('**/hubs/**', route => route.abort());
    // Use the real Metro client bundle without depending on Expo SSR startup.
    await page.route(origin + '/**', route => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{height:100%;margin:0}body{overflow:hidden;display:flex}#root{display:flex;flex:1}</style></head><body><div id="root"></div><script src="/node_modules/expo-router/entry.bundle?platform=web&dev=true&hot=false&transform.routerRoot=src%2Fapp"></script></body></html>' })
      : route.fallback());
    await page.goto(origin + '/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(account.email);
    await page.getByRole('textbox', { name: 'Mật khẩu', exact: true }).fill('fixture-password');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL(url => !url.pathname.includes('/login'));
    const settings = async () => {
      await page.goto(origin + '/group/' + project.id, { waitUntil: 'domcontentloaded' });
      await page.getByRole('tab', { name: /Cài đặt/ }).click();
    };
    await settings();
    const timeline = page.getByRole('region', { name: 'Thời gian dự án', exact: true });
    await timeline.getByText('01/01/2026', { exact: true }).waitFor();
    await timeline.getByText('Chưa hoàn thành', { exact: true }).waitFor();
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(await timeline.getByRole('button').count(), 0);
      assert.equal(await timeline.getByRole('textbox').count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Cập nhật ngày bắt đầu' }).count(), 0);
      assert.equal(await page.getByRole('button', { name: 'Cập nhật ngày kết thúc' }).count(), 0);
    }
    await page.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
    const completion = page.getByRole('dialog', { name: 'Hoàn thành dự án?', exact: true });
    await completion.getByRole('button', { name: 'Xác nhận hoàn thành', exact: true }).click();
    await timeline.getByText('31/01/2026', { exact: true }).waitFor();
    await settings();
    await timeline.getByText('31/01/2026', { exact: true }).waitFor();
    assert.equal(writes.length, 0, 'No client timeline PATCH');
    assert.deepEqual(errors, []);
    console.log('Read-only timeline and server-derived completion date checks passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

// Local web integration only. All API responses are fixtures, never production data.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || path.join(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const sample = require('../src/data/profile-sample.json');
const origin = process.env.VERIFICATION_TEST_ORIGIN || 'http://localhost:8081';
const rubric = { code: 'UAS-SOFTWARE-PROJECT', version: '2.0', passingScore: 65, criteria: [], conditions: [] };
const project = {
  id: 'version-project', version: 2, title: 'Version fixture', description: 'Project overview', status: 2, visibility: 1,
  isOwner: false, isMember: false, creator: { id: 'owner', fullName: 'Owner' }, members: [], technologies: [],
  details: { description: null, features: [], results: {}, documents: [], media: [], links: [], startDate: '2026-12-01', actualEndDate: '2026-12-27' },
  recruitment: null, myReview: null, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-27T10:45:00Z',
  currentVersionVerificationStatus: 'Verified', verification: { id: 'verification', status: 'Verified', projectVersion: 2, totalScore: 90 },
};
const reports = ['old', 'new'].map((id, index) => ({
  id: 'r-' + id, assignmentId: id, findings: 'Internal report ' + id, recommendations: '', submittedAt: '2026-12-28T01:00:00Z',
  assessment: { totalScore: 90, outcome: 1, rubric: { ...rubric, passingScore: index === 0 ? 65 : 70 }, scores: [], conditions: [] },
}));
const result = { status: 1, finalizedAt: '2026-12-28T02:00:00Z', reports };

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    for (const { role, member, width } of [{ role: 0, member: false, width: 1440 }, { role: 1, member: false, width: 390 }, { role: 0, member: true, width: 390 }]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(25000);
      const privateReads = [];
      const profile = { ...sample.profile, id: member ? 'owner' : 'public-viewer', isVerified: true, fullName: 'Fixture viewer', organizationName: 'Fixture Partner', partnerType: 0 };
      const account = { id: 'account-' + role + '-' + member, email: 'fixture@example.test', role, status: 1, profileComplete: true, profile };
      const data = { ...project, isOwner: member, isMember: member };
      await page.addInitScript(() => sessionStorage.setItem('uninet.session.v1', JSON.stringify({ accessToken: 'fixture', refreshToken: 'fixture', expiresAt: '2099-01-01T00:00:00Z' })));
      // Optional static export: resolve dynamic Expo HTML without starting a server.
      if (process.env.VERIFICATION_TEST_EXPORT) await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(origin).origin) return route.abort();
        const root = path.resolve(process.env.VERIFICATION_TEST_EXPORT);
        let name = decodeURIComponent(url.pathname).replace(/^\/+/, '');
        if (name === 'group/version-project') name = 'group/[id].html';
        if (name === 'group/verification-result/verification') name = 'group/verification-result/[id].html';
        if (!name || !path.extname(name)) name = name ? name + '.html' : 'index.html';
        const file = path.resolve(root, name);
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({ status: 404 });
        return route.fulfill({ path: file });
      });
      await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        const p = url.pathname;
        const ok = json => route.fulfill({ json });
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204 });
        if (p.endsWith('/auth/me')) return ok(account);
        if (p.endsWith('/profile/me')) return ok({ profile });
        if (p.includes('/profile/portfolio/')) return ok({ ...sample, profile, isOwner: true });
        if (p.endsWith('/project-hub/version-project/versions/2/changes')) return ok({
          projectId: project.id, version: 2, previousVersion: 1, project: data, capturedAt: '2026-12-27T10:45:01Z',
          previousUpdatedAt: '2026-12-20T08:30:00Z', currentUpdatedAt: '2026-12-27T10:45:00Z', comparisonAvailable: true,
          changes: [{ field: 'title', before: 'Old title', after: project.title }],
        });
        if (p.endsWith('/project-hub/version-project/versions')) return ok({
          projectId: project.id, currentVersion: 2, latestVerifiedVersion: 2, totalVersions: 1, page: 1, pageSize: 20, legacyVerificationCount: 1,
          items: [{ version: 2, projectVersionId: 'version-2', isCurrent: true, verificationCount: 2, verificationStatus: 'Verified', verificationId: 'verification', totalScore: 90 }],
        });
        if (p.endsWith('/project-hub/version-project')) return ok(data);
        if (p.endsWith('/projects/verifications/verification/result') || p.endsWith('/projects/verifications/verification')) {
          privateReads.push(p);
          if (!member) return route.fulfill({ status: 403, json: { message: 'Forbidden' } });
          if (p.endsWith('/result')) return ok(result);
          return ok({ project: data, verification: { id: 'verification', projectId: project.id, projectVersion: 2, status: 1, bookingStatus: 2 }, assignments: [
            { id: 'old', assignedToFullName: 'Nguyễn Văn A', status: 1, report: reports[0] },
            { id: 'new', assignedToFullName: 'Trần Văn B', status: 1, report: reports[1] },
          ], payments: [], finalResult: result });
        }
        if (p.includes('/verifications') || p.includes('/reports/')) {
          if (p.includes('/projects/version-project/verifications') || p.includes('/reports/')) privateReads.push(p);
          return ok({ verifications: [], totalPages: 1 });
        }
        if (p.endsWith('/unread-count')) return ok({ count: 0 });
        return route.fulfill({ status: 404, json: { message: 'Fixture: no data' } });
      });
      await page.goto(origin + '/group/version-project?tab=versions', { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: 'Xem thay đổi', exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Các lần thẩm định', exact: true }).count(), 0);
      assert.equal(await page.getByText(/^\d+ lần thẩm định$/).count(), 0);
      if (!member) {
        assert.equal(await page.getByRole('button', { name: 'Xem hồ sơ', exact: true }).count(), 0);
        assert.equal(await page.getByRole('button', { name: 'Xem hồ sơ cũ', exact: true }).count(), 0);
      }
      await page.getByRole('button', { name: 'Xem thay đổi', exact: true }).click();
      await page.getByText('Cập nhật: 15:30 20/12/2026', { exact: true }).waitFor();
      await page.getByText('Cập nhật: 17:45 27/12/2026', { exact: true }).waitFor();
      assert.equal(await page.getByText('Ảnh chụp dữ liệu ngày', { exact: false }).count(), 0);
      if (!member) assert.equal(privateReads.length, 0, 'Snapshot-only viewer must not fetch dossiers or reports');
      if (member) {
        await page.goto(origin + '/group/verification-result/verification', { waitUntil: 'domcontentloaded' });
        await page.getByText('Báo cáo của Nguyễn Văn A', { exact: true }).waitFor();
        await page.getByText('Báo cáo của Trần Văn B', { exact: true }).waitFor();
        await page.getByText('Để đạt thẩm định thì điểm số đạt được phải lớn hơn hoặc bằng 65 cho các tiêu chí và đạt hết các điều kiện bắt buộc', { exact: true }).waitFor();
        assert.equal(await page.getByText('UAS-SOFTWARE-PROJECT', { exact: false }).count(), 0);
      }
      await page.close();
      console.log('PASS', { role, member, width });
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

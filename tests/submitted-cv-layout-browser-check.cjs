const { chromium } = require('C:/Users/minec/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const sample = require('../src/data/profile-sample.json');
const origin = process.env.PROFILE_TEST_ORIGIN || 'http://localhost:8083';
const portfolio = structuredClone(sample);
portfolio.portfolio.appearance.profile.template = 'developer-landscape';
const project = { id: 'cv-project', title: 'CV project fixture', description: 'Project description', technologies: ['React'], status: 2, visibility: 1, mode: 'personal', origin: 0, isOwner: false, isMember: false, creator: { id: 'student', fullName: 'Student Fixture' }, members: [], details: { features: [], results: {}, documents: [], media: [], links: [] }, recruitment: null };
portfolio.portfolio.projects = [{ projectId: project.id, title: project.title, description: project.description, technologies: project.technologies, featured: false, verification: { status: 'Verified', assessor: { userId: 'assessor-fixture', fullName: 'Assessor Fixture' } } }];
const assessor = { id: 'assessor-fixture', role: 2, fullName: 'Assessor Fixture', nickname: 'Assessor', isVerified: true, assessorJson: null, specializations: [] };
const profile = { id: 'partner', organizationName: 'Fixture Company', partnerType: 0, websites: [], isVerified: true };
const account = { id: 'partner', email: 'partner@example.test', role: 1, profileComplete: true, profile };
const job = { id: 'job', title: 'CV layout fixture', status: 1, workType: 0, employmentType: 0, requiredQualifications: [], preferredQualifications: [], projectAreas: [], skills: [], benefits: [] };
const applicant = { id: 'applicant', fullName: 'Student Fixture', status: 0, applicationRound: 1, appliedAt: '2026-11-01', submittedPortfolio: portfolio };
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(20000);
    page.setDefaultNavigationTimeout(60000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => sessionStorage.setItem('uninet.session.v1', JSON.stringify({ accessToken: 'fixture', refreshToken: 'fixture', expiresAt: '2099-01-01T00:00:00Z' })));
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      const json = path.endsWith('/auth/me') ? account : path.endsWith('/applications') ? [applicant] : path.endsWith('/partner/jobs/job') ? job : path.endsWith('/profile/me') ? account : path.endsWith('/project-hubs/' + project.id) ? project : path.endsWith('/profile/assessor/' + assessor.id) ? assessor : [];
      return route.fulfill({ json });
    });
    for (const width of [1920, 1440, 1024, 375]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`${origin}/job-detail?jobId=job`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: width < 1024 ? 'Xem hồ sơ đã nộp của Student Fixture' : 'Xem CV của Student Fixture', exact: true }).click();
      const cv = page.getByTestId('developer-landscape');
      await cv.waitFor();
      assert.equal(new URL(page.url()).pathname, "/submitted-cv");
      assert.equal(new URL(page.url()).searchParams.get("applicantId"), applicant.id);
      const expectedWidth = width >= 1200 ? Math.min(width, 1800) - 456 : Math.min(width, 1120);
      await page.waitForFunction(({ expectedWidth }) => {
        const element = document.querySelector('[data-testid="developer-landscape"]');
        return element && Math.abs(element.getBoundingClientRect().width - expectedWidth) < 2;
      }, { expectedWidth });
      const bounds = await cv.boundingBox();
      assert.ok(Math.abs(bounds.x + bounds.width / 2 - width / 2) < 2, `CV centered at ${width}px`);
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1, 'CV fits the viewport');
      await page.getByRole('button', { name: 'Xem dự án ' + project.title, exact: true }).click();
      await page.waitForURL('**/group/' + project.id);
      await page.getByTestId('project-detail-hero').waitFor();
      await page.getByRole('button', { name: 'Quay lại', exact: true }).first().click();
      await page.waitForURL(url => url.pathname === '/submitted-cv' && url.searchParams.get('applicantId') === applicant.id);
      await cv.waitFor();
      await page.getByRole('link', { name: 'Xem hồ sơ ' + assessor.fullName, exact: true }).click();
      await page.waitForURL(url => url.pathname === '/profile/view/' + assessor.id);
      await page.getByTestId('public-role-profile').waitFor();
      await page.getByRole('button', { name: 'Quay lại', exact: true }).first().click();
      await page.waitForURL(url => url.pathname === '/submitted-cv' && url.searchParams.get('applicantId') === applicant.id);
      await cv.waitFor();
      await page.getByRole('button', { name: 'Đóng CV', exact: true }).click();
      await cv.waitFor({ state: 'hidden' });
      await page.waitForURL(url => url.pathname === '/job-detail' && url.searchParams.get('jobId') === job.id);
    }
    assert.deepEqual(errors, []);
    console.log('Submitted CV centered and matches student profile width at 375/1024/1440/1920.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });

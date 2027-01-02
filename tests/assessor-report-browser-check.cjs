const assert = require('node:assert/strict');
const path = require('node:path');
const runtime = process.env.CODEX_PLAYWRIGHT_PATH || path.join(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const { chromium } = require(runtime);

const origin = process.env.ASSESSOR_DETAIL_TEST_ORIGIN || 'http://localhost:18121';
const criteria = [
  ['requirements', 'Vấn đề và yêu cầu', 10, 12.5],
  ['architecture', 'Kiến trúc và thiết kế', 15, 18.75],
  ['code_quality', 'Chất lượng mã nguồn', 20, null],
  ['functionality', 'Chức năng và hoàn thiện', 20, 25],
  ['testing', 'Kiểm thử và độ tin cậy', 15, 18.75],
  ['security', 'Bảo mật và dữ liệu', 10, 12.5],
  ['documentation', 'Tài liệu và triển khai', 5, 6.25],
  ['applicability', 'Tính ứng dụng', 5, 6.25],
];
const commonConditions = [
  { code: 'reviewable_evidence', description: 'Có minh chứng kiểm tra được' },
  { code: 'core_functions', description: 'Kiểm tra được các chức năng chính' },
];
const rubrics = ['1.0', '2.0'].map((version, index) => ({
  code: 'UAS-SOFTWARE-PROJECT', version, passingScore: 65,
  criteria: criteria.flatMap(([code, name, ...weights]) => weights[index] == null ? [] : [{ code, name, weight: weights[index] }]),
  conditions: [...commonConditions, ...(index === 0 ? [
    { code: 'no_serious_fabrication', description: 'Không có bằng chứng giả mạo nghiêm trọng' },
    { code: 'no_concealed_critical_vulnerabilities', description: 'Không che giấu lỗ hổng nghiêm trọng' },
  ] : [{ code: 'no_copyright_violation', description: 'Không có dấu hiệu vi phạm bản quyền' }])],
}));

async function checkReport(page, rubric, useMismatch = false) {
  const assignmentId = 'fixture';
  const profile = { id: 'profile', fullName: 'Chuyên gia UniNet', nickname: null, avatarUrl: null, isVerified: false };
  const account = { id: 'user', email: 'fixture@example.com', role: 2, status: 1, profileComplete: true, profile };
  const assignment = {
    id: assignmentId, assignedToUserId: profile.id, projectVerificationId: 'verification', status: 0,
    assignedAt: '2026-11-02T06:19:00Z', scheduledStartAt: '2026-11-02T08:00:00Z',
    meetingStartAt: '2099-01-01T08:00:00Z', meetingEndAt: null,
  };
  const data = { project: { id: 'project', title: 'Dự án kiểm thử' }, assignment, report: null, assessmentRubric: rubric };
  const savedAt = '2026-11-03T08:00:00Z';
  let draft = null;
  let draftError = 'ASSIGNMENT_NOT_FOUND';
  let submitted = null;
  let rubricCalls = 0;
  let rejectVersion = useMismatch;
  await page.addInitScript(() => sessionStorage.setItem('uninet.session.v1', JSON.stringify({ accessToken: 'fixture', refreshToken: 'fixture', expiresAt: '2099-01-01T00:00:00Z' })));
  await page.routeWebSocket('**/hubs/notifications**', socket => socket.onMessage(v => { if (String(v).includes('protocol')) socket.send('{}\x1e'); }));
  await page.route('**/api/**', async route => {
    const pathname = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if (pathname.endsWith('/auth/me')) return route.fulfill({ json: account });
    if (pathname.endsWith('/assignments/fixture')) return route.fulfill({ json: data });
    if (pathname.endsWith('/assignments/fixture/meeting')) return route.fulfill({ json: assignment });
    if (pathname.endsWith('/reports/rubric')) rubricCalls++;
    if (pathname.endsWith('/reports/assignments/fixture/draft')) {
      if (method === 'PUT') draft = route.request().postDataJSON();
      if (!draft) return route.fulfill({ status: 404, json: { code: draftError } });
      return route.fulfill({ json: { assignmentId, draft, savedAt } });
    }
    if (pathname.endsWith('/reports') && method === 'POST') {
      submitted = route.request().postDataJSON();
      if (rejectVersion) {
        rejectVersion = false;
        data.assessmentRubric = rubrics[0];
        return route.fulfill({ status: 409, json: { code: 'RUBRIC_VERSION_MISMATCH' } });
      }
      const { scores, conditions } = submitted.assessment;
      return route.fulfill({
        status: 201,
        json: {
          id: 'report', assignmentId, projectVerificationId: 'verification', submittedByUserId: profile.id, submittedAt: savedAt,
          findings: submitted.findings, recommendations: submitted.recommendations, outcome: 2,
          assessment: { rubric: data.assessmentRubric, scores, conditions, totalScore: 62.25, outcome: 2 },
        },
      });
    }
    return route.fulfill({ json: pathname.endsWith('/unread-count') ? { count: 0 } : [] });
  });

  const openReport = () => page.getByRole('tab', { name: 'Lập báo cáo', exact: true }).click();
  const button = name => page.getByRole('button', { name, exact: true });
  const textbox = name => page.getByRole('textbox', { name, exact: true });
  const findings = textbox('Kết quả kiểm tra');
  const recommendations = textbox('Khuyến nghị');
  const fillAssessment = async current => {
    for (const criterion of current.criteria) {
      await textbox('Điểm ' + criterion.name).fill('80,25');
      await textbox('Nhận xét ' + criterion.name).fill('  Đã đánh giá  ');
    }
    for (const condition of current.conditions) {
      const copyright = condition.code === 'no_copyright_violation';
      await page.getByRole('radiogroup', { name: copyright ? 'Có dấu hiệu vi phạm bản quyền?' : condition.description, exact: true })
        .getByRole('radio', { name: copyright ? 'Không' : 'Đạt', exact: true }).click();
      await textbox('Nhận xét ' + condition.description).fill('Đã xác minh');
    }
  };
  const checkCodes = (assessment, current) => {
    assert.equal(assessment.rubricVersion, current.version);
    assert.deepEqual(assessment.scores.map(row => row.code), current.criteria.map(row => row.code));
    assert.deepEqual(assessment.conditions.map(row => row.code), current.conditions.map(row => row.code));
  };
  const readyToConfirm = async () => {
    await button('Gửi báo cáo').click();
    await button('Xác nhận gửi báo cáo').waitFor();
  };

  await page.goto(origin + '/assessor-assessments/fixture', { timeout: 120_000 });
  await openReport();
  await page.getByText('Không tìm thấy phân công thẩm định hoặc bạn không còn được phân công.').waitFor();
  assert.equal(await findings.count(), 0);
  draftError = 'REPORT_DRAFT_NOT_FOUND';
  await page.reload();
  await openReport();
  await page.getByText('0/2 phần', { exact: true }).waitFor();
  assert.equal(await textbox('Tóm tắt thẩm định').count(), 0);
  assert.equal(await textbox('Điểm Chất lượng mã nguồn').count(), rubric.version === '1.0' ? 1 : 0);
  for (const field of [textbox('Nhận xét ' + rubric.criteria[0].name), textbox('Nhận xét ' + rubric.conditions[0].description)]) {
    const initial = await field.evaluate(el => el.getBoundingClientRect().height);
    await field.fill('Nhận xét chi tiết về kết quả kiểm tra dự án.\n'.repeat(15));
    await page.waitForFunction(({ label, initial }) => [...document.querySelectorAll('textarea')].some(el => el.getAttribute('aria-label') === label && el.getBoundingClientRect().height > initial && el.scrollHeight <= el.clientHeight + 2), { label: await field.getAttribute('aria-label'), initial });
    await field.fill('');
    await page.waitForFunction(({ label, initial }) => [...document.querySelectorAll('textarea')].some(el => el.getAttribute('aria-label') === label && Math.abs(el.getBoundingClientRect().height - initial) <= 2), { label: await field.getAttribute('aria-label'), initial });
  }
  await recommendations.fill('  Bổ sung kiểm thử  ');
  await textbox('Điểm Vấn đề và yêu cầu').fill('75,25');
  await page.getByText('1/2 phần', { exact: true }).waitFor();
  assert.equal(await button('Gửi báo cáo').isDisabled(), true);
  assert.equal(submitted, null);
  await button('Lưu bản nháp').click();
  await page.getByText('Đã lưu bản nháp.', { exact: true }).waitFor();
  assert.deepEqual(Object.keys(draft).sort(), ['assessment', 'findings', 'recommendations']);
  checkCodes(draft.assessment, rubric);
  assert.equal(draft.assessment.scores[0].score, 75.25);
  assert.equal(draft.assessment.conditions[0].passed, null);

  assignment.meetingStartAt = '2026-11-02T08:00:00Z';
  await page.reload();
  await openReport();
  await recommendations.waitFor();
  assert.equal(await recommendations.inputValue(), draft.recommendations);
  assert.equal(await textbox('Điểm Vấn đề và yêu cầu').inputValue(), '75.25');
  await button('Gửi báo cáo').click();
  await page.getByText('Kết quả kiểm tra phải có từ 1 đến 30.000 ký tự.', { exact: true }).waitFor();
  assert.equal(submitted, null);
  await findings.fill('  Đã kiểm tra  ');
  await fillAssessment(rubric);
  await page.getByText('2/2 phần', { exact: true }).waitFor();
  await readyToConfirm();
  assert.equal(submitted, null);
  await button('Xác nhận gửi báo cáo').click();
  if (!useMismatch && rubric.version === '2.0') {
    await page.getByRole('region', { name: 'Tổng điểm', exact: true }).waitFor();
    assert.equal(submitted.assessment.conditions.find(c => c.code === 'no_copyright_violation').passed, true);
  }
  if (useMismatch) {
    await page.getByText(/Bản nháp dùng phiên bản bộ tiêu chí khác/).waitFor();
    assert.equal(await findings.inputValue(), '  Đã kiểm tra  ');
    assert.equal(await recommendations.inputValue(), '  Bổ sung kiểm thử  ');
    assert.equal(await textbox('Điểm Vấn đề và yêu cầu').inputValue(), '');
    checkCodes(submitted.assessment, rubric);
    assert.equal(submitted.assessment.conditions.find(c => c.code === 'no_copyright_violation').passed, true);
    await fillAssessment(rubrics[0]);
    await readyToConfirm();
    await button('Xác nhận gửi báo cáo').click();
  }
  const result = page.getByRole('region', { name: 'Tổng điểm', exact: true });
  await result.getByText('Không đạt thẩm định', { exact: true }).waitFor();
  assert.match(await result.innerText(), /62,25/);
  const version = data.assessmentRubric.version;
  await page.getByText(`UAS-SOFTWARE-PROJECT · Phiên bản ${version} · Ngưỡng đạt 65/100`, { exact: true }).waitFor();
  assert.deepEqual(Object.keys(submitted).sort(), ['assessment', 'assignmentId', 'findings', 'recommendations']);
  checkCodes(submitted.assessment, data.assessmentRubric);
  assert.equal(submitted.findings, 'Đã kiểm tra');
  assert.equal(submitted.recommendations, 'Bổ sung kiểm thử');
  assert.deepEqual(submitted.assessment.scores[0], { code: 'requirements', score: 80.25, reason: 'Đã đánh giá' });
  assert.equal(rubricCalls, 0);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    for (const [rubric, mismatch] of [[rubrics[0], false], [rubrics[1], false], [rubrics[1], true]]) {
      const page = await browser.newPage();
      page.setDefaultTimeout(20_000);
      try { await checkReport(page, rubric, mismatch); } finally { await page.close(); }
      console.log(`PASS: report with rubric ${rubric.version}${mismatch ? ' and a mid-edit version change' : ''}`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

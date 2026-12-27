const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

class ApiError extends Error {
  constructor(status, code) { super(`HTTP ${status}`); this.status = status; this.code = code; }
}

function service(base = 'http://localhost:5239/api', respond = () => ({ id: 'project-1' })) {
  const calls = [];
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/services/project-hub.service.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(source, { exports, URLSearchParams, require: name => {
    if (name === '@/constants/config') return { API_URL: base };
    if (name === '@/services/api') return { ApiError, apiRequest: async (path, options) => { calls.push({ path, options }); return respond(path, options); } };
    throw new Error(`Unexpected import: ${name}`);
  } });
  return { api: exports.projectHubService, calls };
}
test('project-hub endpoint prefix supports API base URLs with and without /api', async () => {
  for (const base of ['http://localhost:5239', 'http://localhost:5239/api']) {
    const { api, calls } = service(base);
    await api.get('a/b');
    assert.equal(calls[0].path, `${base.endsWith('/api') ? '' : '/api'}/project-hub/a%2Fb`);
  }
});
test('public partner project reads only the hub summary and exposes no report request', async () => {
  const summary = { id: 'p', verification: { status: 'Verified', totalScore: 85, verifiedAt: '2026-12-24T00:00:00Z', assessor: { userId: 'assessor', fullName: 'Assessor' } } };
  const { api, calls } = service('http://localhost/api', () => summary);
  assert.equal(await api.partnerGet('p'), summary);
  assert.deepEqual(calls.map(c => c.path), ['/project-hub/p']);
  assert.equal(api.partnerVerifiedVersion, undefined);
  assert.equal(api.partnerVerifiedResult, undefined);
});
test('changing the project image patches only its URL', async () => {
  const { api, calls } = service();
  await api.update('project-1', { logoUrl: 'https://res.cloudinary.com/test/image/upload/project.png' });
  assert.equal(calls[0].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].options.body), { logoUrl: 'https://res.cloudinary.com/test/image/upload/project.png' });
});
test('summary edits patch only title and short description', async () => {
  const { api, calls } = service();
  await api.update('project-1', { title: 'New name', description: 'Short introduction' });
  assert.equal(calls[0].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].options.body), { title: 'New name', description: 'Short introduction' });
});
test('creation sends technology names and the selected specialization on the singular endpoint', async () => {
  const { api, calls } = service();
  await api.create({ title: 'Dự án', description: 'Mô tả', technologies: ['Unity', 'C#'], status: 1, specializationId: '11111111-1111-4111-8111-111111111111' });
  assert.match(calls[0].path, /^\/project-hub\/mine\?/);
  assert.deepEqual(JSON.parse(calls[1].options.body), { title: 'Dự án', description: 'Mô tả', technologies: ['Unity', 'C#'], status: 1, specializationId: '11111111-1111-4111-8111-111111111111' });
  assert.equal(calls[1].options.method, 'POST');
});

test('the student list falls back on route 404 and creation uses the confirmed route once', async () => {
  const { api, calls } = service('https://api.example.test', path => {
    if (path.startsWith('/api/project-hub/')) throw new ApiError(404);
    return { id: 'project-1', items: [] };
  });
  await api.create({ title: 'Project', description: 'Summary' });
  await api.get('project-1');
  assert.deepEqual(calls.map(({ path, options }) => [options.method ?? 'GET', path]), [
    ['GET', '/api/project-hub/mine?page=1&pageSize=12&q='],
    ['GET', '/api/project-hubs/mine?page=1&pageSize=12&q='],
    ['POST', '/api/project-hubs'],
    ['GET', '/api/project-hubs/project-1'],
  ]);
});

test('permission errors and project-specific 404s do not switch routes', async () => {
  for (const failure of [new ApiError(403), new ApiError(404, 'PROJECT_NOT_FOUND')]) {
    const { api, calls } = service(undefined, () => { throw failure; });
    await assert.rejects(api.get('missing'), error => error === failure);
    assert.equal(calls.length, 1);
  }
});
test('search and pagination preserve the abort signal and encode Vietnamese query text', async () => {
  const { api, calls } = service(); const signal = { aborted: false };
  await api.mine(2, 'dự án & game', signal);
  const parsed = new URL(calls[0].path, 'http://localhost');
  assert.equal(parsed.searchParams.get('q'), 'dự án & game');
  assert.equal(parsed.searchParams.get('page'), '2');
  assert.equal(calls[0].options.signal, signal);
});
test('membership decisions and personal reviews use separate endpoints with explicit payloads', async () => {
  const { api, calls } = service();
  await api.decide('request-1', 'accept');
  await api.saveReview('project-1', { lessonsLearned: 'Kiểm thử sớm' });
  assert.equal(calls[0].path, '/project-hub/requests/request-1/decision');
  assert.deepEqual(JSON.parse(calls[0].options.body), { decision: 'accept' });
  assert.equal(calls[1].path, '/project-hub/project-1/review');
  assert.equal(calls[1].options.method, 'PUT');
});
test('version endpoints always use singular hub, preserve signal and never retry plural', async () => {
  const { api, calls } = service('https://api.example.test/api', path => {
    if (path.includes('/versions')) throw new ApiError(404, 'PROJECT_VERSION_NOT_FOUND');
    if (path.startsWith('/project-hub/')) throw new ApiError(404);
    return { items: [] };
  });
  await api.mine();
  const controller = new AbortController();
  await assert.rejects(api.versions('a/b', 2, 20, controller.signal));
  await assert.rejects(api.versionChanges('a/b', 3, controller.signal));
  await assert.rejects(api.versionDetail('a/b', 3, controller.signal));
  assert.deepEqual(calls.slice(-3).map(c => c.path), ['/project-hub/a%2Fb/versions?page=2&pageSize=20', '/project-hub/a%2Fb/versions/3/changes', '/project-hub/a%2Fb/versions/3']);
  assert.equal(calls.at(-1).options.signal, controller.signal);
});

test('deleting a project handles failures inline without emitting an API error toast', async () => {
  const { api, calls } = service();
  await api.remove('project-1');
  assert.equal(calls[0].options.method, 'DELETE');
  assert.equal(calls[0].options.feedback.error, false);
});

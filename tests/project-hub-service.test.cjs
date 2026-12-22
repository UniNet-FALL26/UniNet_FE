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
test('only verified projects request public reports; new projectId works without a snapshot', async () => {
  const result = { status: 1, reports: [] };
  const { api, calls } = service('http://localhost/api', () => ({ projectId: 'P', project: null, result }));
  for (const verification of [undefined, null, { status: 0 }, { status: 2 }, { status: 3 }]) {
    assert.equal(await api.partnerVerifiedResult({ id: 'p', verification }), null);
  }
  assert.equal(calls.length, 0);
  assert.equal(await api.partnerVerifiedResult({ id: 'p', verification: { status: 'Verified' } }), result);
  assert.equal(calls[0].path, '/project-hub/p/verified-version');
  const wrong = service('http://localhost/api', () => ({ projectId: 'other', project: { id: 'p' }, result }));
  assert.equal(await wrong.api.partnerVerifiedResult({ id: 'p', verification: { status: 1 } }), null);
  const legacy = service('http://localhost/api', () => ({ project: { id: 'p' }, result }));
  assert.equal(await legacy.api.partnerVerifiedResult({ id: 'p', verification: { status: 1 } }), result);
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

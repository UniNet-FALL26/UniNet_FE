const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, imports = {}, env = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  new Function('require', 'exports', 'process', code)(name => {
    if (name in imports) return imports[name];
    throw new Error(`Unexpected import: ${name}`);
  }, exports, { env });
  return exports;
}

for (const suffix of ['', '/', '\n', '\r\n', ' \t', '///\n']) {
  test(`notification and teammate requests use one /api with suffix ${JSON.stringify(suffix)}`, async () => {
    const base = 'https://backend.example/api';
    const config = load('src/constants/config.ts', {}, { EXPO_PUBLIC_API_URL: base + suffix });
    const urls = [];
    const imports = {
      '@/constants/config': config,
      '@/services/api': { apiRequest: async request => { urls.push(config.API_URL + request); return {}; } },
      '@/utils/notifications': { parseNotificationPage: value => value },
    };
    const { notificationsService } = load('src/services/notifications.service.ts', imports);
    const { projectHubService } = load('src/services/project-hub.service.ts', imports);
    await notificationsService.list();
    await projectHubService.discover();
    assert.equal(urls[0], base + '/notifications?page=1&pageSize=20&unreadOnly=false');
    assert.equal(urls[1], base + '/project-hubs/discover?page=1&pageSize=12&q=');
    assert.equal(config.API_ORIGIN, 'https://backend.example');
  });
}

test('missing API configuration remains empty', () => {
  const config = load('src/constants/config.ts');
  assert.equal(config.API_URL, '');
  assert.equal(config.API_ORIGIN, '');
});

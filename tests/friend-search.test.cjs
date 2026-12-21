const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function parse(value, origin) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/friend-search.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, URL });
  return JSON.parse(JSON.stringify(exports.parseFriendSearch(value, origin)));
}
const id = '9a5c1ba7-e8a7-4e2e-495d-96d66e7f0001';
test('empty and text input support names and optional @nicknames', () => {
  assert.deepEqual(parse('  '), { kind: 'empty' });
  assert.deepEqual(parse('  Trịnh Trọng Quyền '), { kind: 'text', term: 'Trịnh Trọng Quyền' });
  assert.deepEqual(parse('@KiDe'), { kind: 'text', term: 'KiDe' });
  assert.equal(parse('a'.repeat(101)).kind, 'invalid');
});
test('profile links accept production/current origins and the native share scheme', () => {
  for (const value of [`https://uninet-pearl.vercel.app/profile/view/${id}`, `uninet-pearl.vercel.app/profile/view/${id}`, `UNINET-PEARL.VERCEL.APP/profile/view/${id}`, `uninet://profile/view/${id}`]) {
    assert.deepEqual(parse(value), { kind: 'profile', profileId: id });
  }
  assert.deepEqual(parse(`http://localhost:8081/profile/view/${id}?source=community`, 'http://localhost:8081'), { kind: 'profile', profileId: id });
});
test('reject foreign/malformed links, credentials, wrong routes and missing IDs', () => {
  for (const value of [`https://evil.test/profile/view/${id}`, `https://uninet-pearl.vercel.app.evil.test/profile/view/${id}`, `https://evil@uninet-pearl.vercel.app/profile/view/${id}`, `https://uninet-pearl.vercel.app/profile/editor`, 'https://uninet-pearl.vercel.app/profile/view/not-a-guid', 'https://', 'javascript:alert(1)', `uninet://profile/editor/${id}`]) {
    assert.equal(parse(value).kind, 'invalid', value);
  }
});

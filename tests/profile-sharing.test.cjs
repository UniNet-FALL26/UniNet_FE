const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load({ platform = 'web', navigator = {}, nativeResult = { action: 'sharedAction' } } = {}) {
  const exports = {}, copies = [], shares = [];
  const code = ts.transpileModule(fs.readFileSync('src/utils/share-profile.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(code, { exports, navigator, require: name => {
    if (name === 'expo-linking') return { createURL: path => `https://uninet.example${path}` };
    if (name === 'expo-clipboard') return { setStringAsync: async url => { copies.push(url); return true; } };
    if (name === 'react-native') return { Platform: { OS: platform }, Share: {
      dismissedAction: 'dismissedAction', share: async content => { shares.push(content); return nativeResult; },
    } };
    throw new Error(`Unexpected dependency: ${name}`);
  } });
  return { ...exports, copies, shares };
}

test('profile links use the public viewer and encode the profile identity', () => {
  const { profileShareUrl } = load();
  assert.equal(profileShareUrl('profile-123'), 'https://uninet.example/profile/view/profile-123');
  assert.equal(profileShareUrl('id/?#'), 'https://uninet.example/profile/view/id%2F%3F%23');
});

test('web share includes the sharer name and public profile URL', async () => {
  let shared;
  const helper = load({ navigator: { share: async data => { shared = data; } } });
  assert.equal(await helper.shareProfile('profile-123', 'Nguyễn Minh Anh'), 'shared');
  assert.equal(shared.title, 'Hồ sơ của Nguyễn Minh Anh | UniNet');
  assert.equal(shared.url, helper.profileShareUrl('profile-123'));
  assert.equal(helper.copies.length, 0);
});

test('browsers without a share sheet copy the public link', async () => {
  const helper = load();
  assert.equal(await helper.shareProfile('profile-123', 'Minh Anh'), 'copied');
  assert.deepEqual(helper.copies, ['https://uninet.example/profile/view/profile-123']);
});

test('cancelling sharing is silent and never copies automatically', async () => {
  const helper = load({ navigator: { share: async () => { const error = new Error('Cancelled'); error.name = 'AbortError'; throw error; } } });
  assert.equal(await helper.shareProfile('profile-123', 'Minh Anh'), 'dismissed');
  assert.equal(helper.copies.length, 0);
});

test('share failures remain visible to the dialog', async () => {
  const helper = load({ navigator: { share: async () => { throw new Error('Permission denied'); } } });
  await assert.rejects(helper.shareProfile('profile-123', 'Minh Anh'), /Permission denied/);
});

test('native share opens the public profile link and handles dismissal', async () => {
  for (const action of ['sharedAction', 'dismissedAction']) {
    const helper = load({ platform: 'android', nativeResult: { action } });
    assert.equal(await helper.shareProfile('profile-123', 'Minh Anh'), action === 'dismissedAction' ? 'dismissed' : 'shared');
    assert.equal(helper.shares[0].url, helper.profileShareUrl('profile-123'));
    assert.equal(helper.shares[0].message, helper.profileShareUrl('profile-123'));
    assert.equal(helper.copies.length, 0);
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function setup(width = 400) {
  const renders = [];
  let resized;
  let disconnected = false;
  const element = { clientWidth: width, replaceChildren() {} };
  const exports = {};
  const identity = { initialize() {}, renderButton: (_, options) => renders.push(options) };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/services/google-identity.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, {
    exports,
    process: { env: { EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'test-client' } },
    window: { google: { accounts: { id: identity } } },
    ResizeObserver: class {
      constructor(callback) { resized = callback; }
      observe() {}
      disconnect() { disconnected = true; }
    },
  });
  return { exports, element, renders, resize(width) { element.clientWidth = width; resized?.(); }, get disconnected() { return disconnected; } };
}

test('Google button follows its container when shrinking and expanding', async () => {
  const env = setup();
  const dispose = await env.exports.renderGoogleButton(env.element, () => {}, () => {});
  env.resize(272);
  assert.equal(env.renders.at(-1).width, 272);
  env.resize(360);
  assert.equal(env.renders.at(-1).width, 360);
  env.resize(600);
  assert.equal(env.renders.at(-1).width, 400);
  const count = env.renders.length;
  env.resize(620);
  assert.equal(env.renders.length, count);
  dispose();
  assert.equal(env.disconnected, true);
});

test('Google button waits for a visible container and preserves signup and callbacks', async () => {
  const env = setup(0);
  const onClick = () => {};
  const dispose = await env.exports.renderGoogleButton(env.element, () => {}, onClick, true);
  assert.equal(env.renders.length, 0);
  env.resize(280);
  assert.equal(env.renders.at(-1).width, 280);
  assert.equal(env.renders.at(-1).text, 'signup_with');
  assert.equal(env.renders.at(-1).click_listener, onClick);
  dispose();
});

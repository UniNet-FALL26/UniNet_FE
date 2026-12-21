const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function render({ routed = false } = {}) {
  const exports = {}, events = [];
  let state = 0;
  const members = ['owner', 'member', 'departed'].map((name, index) => ({
    person: { accountId: `account-${name}`, profileId: `profile-${name}`, fullName: name, avatarUrl: null },
    role: index === 0 ? 2 : 0, leftAt: index === 2 ? '2026-12-01' : null,
  }));
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/messaging/ChatDetailsModal.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: name => {
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
    if (name === 'react') return { useEffect: () => {}, useState: value => [state++ === 4 && !routed ? 'members' : value, () => {}] };
    if (name === 'react-native') return { Pressable: 'Pressable', View: 'View', Text: 'Text', StyleSheet: { create: value => value } };
    if (name === 'expo-router') return { router: { push: route => events.push(['push', JSON.parse(JSON.stringify(route))]) } };
    if (name === '@/store/auth.store') return { useAuthStore: () => ({ account: { id: 'account-owner', role: 0 } }) };
    if (name.endsWith('/ProjectHubUI')) return { HubModal: 'HubModal', HubAction: 'HubAction', HubIcon: 'HubIcon' };
    if (name.endsWith('/PersonAvatar')) return { PersonAvatar: 'PersonAvatar' };
    return {};
  } });
  const tree = exports.ChatDetailsModal({
    conversation: { id: 'group-id', type: 1, myRole: 2, members },
    onClose: () => events.push(['close']), onChanged: async () => {},
    ...(routed ? { section: 'members', onSectionChange: () => events.push(['section']) } : {}),
  });
  const nodes = [];
  function walk(node) { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) { node.forEach(walk); return; } nodes.push(node); walk(node.props?.children); }
  walk(tree);
  return { nodes, events };
}

for (const routed of [false, true]) test(`member avatar and name open the correct profile (${routed ? 'routed' : 'modal'} settings)`, () => {
  for (const name of ['owner', 'member']) {
    const { nodes, events } = render({ routed });
    const identity = nodes.find(node => node.props?.accessibilityLabel === `Xem hồ sơ của ${name}`);
    assert.ok(identity, 'member identity is an accessible navigation target');
    assert.equal(identity.type, 'Pressable');
    assert.equal(identity.props.children[0].type, 'PersonAvatar');
    assert.equal(identity.props.children[1].props.children[0].props.children, name === 'owner' ? 'owner (bạn)' : name);
    identity.props.onPress();
    const expected = ['push', { pathname: '/profile/view/[id]', params: { id: `profile-${name}`, source: 'community' } }];
    assert.deepEqual(events, routed ? [expected] : [['close'], expected]);
    assert.equal(nodes.filter(node => node.props?.accessibilityLabel === 'Xem hồ sơ của departed').length, 0);
  }
});

test('role and remove actions remain outside the profile navigation target', () => {
  const { nodes, events } = render();
  const memberRow = nodes.find(node => node.type === 'View' && Array.isArray(node.props?.children) && node.props.children[0]?.props?.accessibilityLabel === 'Xem hồ sơ của member');
  assert.ok(memberRow);
  assert.equal(memberRow.props.children[1].props.title, 'Quyền');
  assert.equal(memberRow.props.children[2].props.title, 'Xóa');
  memberRow.props.children[1].props.onPress();
  assert.deepEqual(events, []);
});

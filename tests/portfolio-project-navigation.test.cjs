const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function loadComponent(filename, resolve) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(`src/components/profile/${filename}.tsx`, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, require: name => {
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
    if (name === 'react-native') return { StyleSheet: { create: value => value }, Text: 'Text', View: 'View' };
    return resolve(name);
  } });
  return exports;
}

function renderCard({ projectId = 'project / 123', thumbnail = false, editing = null, onNavigate, verification } = {}) {
  const navigations = [];
  const details = loadComponent('PortfolioProjectDetails', () => ({ colors: {} }));
  const exports = loadComponent('PortfolioProjectCard', name => {
    if (name === './PortfolioProjectDetails') return details;
    if (name === 'expo-router') return { router: { push: value => navigations.push(value) } };
    if (name.endsWith('/ProfileEditContext')) return { EditPhoto: 'EditPhoto', useProfileEditing: () => editing };
    if (name.endsWith('/profile-media')) return { profileMedia: () => null, isSampleLink: () => true };
    if (name.endsWith('/ProjectHubUI')) return { HubIcon: 'HubIcon', hubColors: {} };
    return {};
  });
  const card = exports.PortfolioProjectCard({ project: { projectId, title: 'Profile project', technologies: [], verification }, width: 300, theme: {}, thumbnail, onNavigate });
  return { card, navigations };
}

test('profile cards show the verification badge only for verified linked projects', () => {
  for (const [projectId, status, expected] of [
    ['project-id', 1, true],
    ['project-id', 'Verified', true],
    ['project-id', 'Rejected', false],
    ['project-id', undefined, false],
    [null, 1, false],
  ]) {
    const verification = status === undefined ? undefined : { status };
    const { card } = renderCard({ projectId, verification });
    const badge = card.props.footer.props.children[0];
    assert.equal(badge.type(badge.props)?.props.children, expected ? 'Đạt thẩm định' : undefined);
  }
});

test('any profile viewer can open a linked project using its identity', () => {
  const { card, navigations } = renderCard();
  assert.equal(typeof card.props.onOpen, 'function');
  card.props.onOpen();
  assert.deepEqual(JSON.parse(JSON.stringify(navigations)), [{ pathname: '/group/[id]', params: { id: 'project / 123' } }]);
});

test('unlinked historical entries, thumbnails and profile editing do not navigate', () => {
  for (const options of [{ projectId: null }, { projectId: '' }, { thumbnail: true }, { editing: {} }]) {
    assert.equal(renderCard(options).card.props.onOpen, undefined);
  }
});

test('project popup closes before detail navigation', () => {
  let closed = false;
  const { card, navigations } = renderCard({ onNavigate: () => { assert.equal(navigations.length, 0); closed = true; } });
  card.props.onOpen();
  assert.equal(closed, true);
  assert.equal(navigations.length, 1);
});

test('verification badge reserves height only when requested for unverified cards', () => {
  const details = loadComponent('PortfolioProjectDetails', () => ({ colors: {} }));
  const unverified = { projectId: 'p1', title: 'Unverified', technologies: [] };
  assert.equal(details.PortfolioProjectVerificationBadge({ project: unverified }), null);
  const placeholder = details.PortfolioProjectVerificationBadge({ project: unverified, reserveSpace: true });
  assert.equal(placeholder.type, 'View');
  assert.equal(placeholder.props['aria-hidden'], true);
  assert.equal(placeholder.props.style.height, 23);
  const verified = { projectId: 'p2', title: 'Verified', technologies: [], verification: { status: 1 } };
  const badge = details.PortfolioProjectVerificationBadge({ project: verified, reserveSpace: true });
  assert.equal(badge.type, 'Text');
  assert.equal(badge.props.children, 'Đạt thẩm định');
});

test('gallery reserves verification space across multi-column rows containing a verified project', () => {
  const details = loadComponent('PortfolioProjectDetails', () => ({ colors: {} }));
  const gallery = loadComponent('ProfileProjectsGallery', name => {
    if (name === 'react') return { useState: initial => [initial, () => {}] };
    if (name === './PortfolioProjectCard') return { PortfolioProjectCard: 'PortfolioProjectCard' };
    if (name === './PortfolioProjectDetails') return details;
    if (name === './ProfileEditContext') return { useProfileEditing: () => null };
    if (name.endsWith('/ProjectHubUI')) return { HubModal: 'HubModal' };
    return {};
  });
  const projects = [
    { projectId: 'p1', title: 'Verified', technologies: [], featured: false, verification: { status: 1 } },
    { projectId: 'p2', title: 'Unverified row 1', technologies: [], featured: false },
    { projectId: 'p3', title: 'Unverified row 2', technologies: [], featured: false },
  ];
  const findCards = node => {
    if (!node || typeof node !== 'object') return [];
    if (Array.isArray(node)) return node.flatMap(findCards);
    if (node.type === 'PortfolioProjectCard') return [node];
    return findCards(node.props?.children);
  };
  const twoColCards = findCards(gallery.ProfileProjectsGallery({ projects, theme: {}, width: 700, heading: () => null }));
  assert.deepEqual([...twoColCards.map(c => c.props.reserveVerificationSpace)], [true, true, false]);
  const oneColCards = findCards(gallery.ProfileProjectsGallery({ projects, theme: {}, width: 400, heading: () => null }));
  assert.deepEqual([...oneColCards.map(c => c.props.reserveVerificationSpace)], [false, false, false]);
});

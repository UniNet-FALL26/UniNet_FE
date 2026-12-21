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
    if (name === 'react-native') return { StyleSheet: { create: value => value }, Text: 'Text', View: 'View', Pressable: 'Pressable', Image: 'Image' };
    return resolve(name);
  } });
  return exports;
}

function renderCard({ projectId = 'project / 123', thumbnail = false, editing = null, onNavigate, dismissDetail, verification, role, completedAt } = {}) {
  const navigations = [];
  const details = loadComponent('PortfolioProjectDetails', () => ({ colors: {} }));
  const exports = loadComponent('PortfolioProjectCard', name => {
    if (name === './PortfolioProjectDetails') return details;
    if (name.endsWith('/NavigationDismissContext')) return { useDismissDetail: () => dismissDetail };
    if (name === 'expo-router') return { router: { push: value => navigations.push(value) } };
    if (name.endsWith('/ProfileEditContext')) return { EditPhoto: 'EditPhoto', useProfileEditing: () => editing };
    if (name.endsWith('/profile-media')) return { profileMedia: () => null, isSampleLink: () => true };
    if (name.endsWith('/ProjectHubUI')) return { HubIcon: 'HubIcon', hubColors: {} };
    return {};
  });
  const card = exports.PortfolioProjectCard({ project: { projectId, title: 'Profile project', technologies: [], verification, role, completedAt }, width: 300, theme: {}, thumbnail, onNavigate });
  return { card, navigations };
}

test('student role and completion date are last in the footer with or without verification', () => {
  for (const verification of [undefined, { status: 'Verified', totalScore: 80 }]) {
    const completedAt = '2026-12-14T12:00:00Z';
    const { card } = renderCard({ verification, role: 'Developer', completedAt });
    const metadata = card.props.footer.props.children.at(-1);
    assert.equal(metadata.props.children[0].props.children[1].props.children, 'Developer');
    assert.equal(metadata.props.children[1].props.children[1].props.children, new Date(completedAt).toLocaleDateString('vi-VN'));
  }
});

test('profile cards display the supplied verification outcome in Vietnamese', () => {
  for (const [projectId, status, expected] of [
    ['project-id', 1, 'Đạt thẩm định'],
    ['project-id', 'Verified', 'Đạt thẩm định'],
    ['project-id', 'Pending', 'Chờ thẩm định'],
    ['project-id', 'Failed', 'Không đạt'],
    ['project-id', 'InsufficientEvidence', undefined],
    ['project-id', 'Cancelled', 'Đã hủy'],
    ['project-id', undefined, undefined],
    [null, 1, undefined],
  ]) {
    const verification = status === undefined ? undefined : { status };
    const { card } = renderCard({ projectId, verification });
    const badge = card.props.footer.props.children[0];
    const rendered = badge.type(badge.props);
    const [logo, label] = rendered?.props.children ?? [];
    assert.equal(label?.props.children, expected);
    assert.equal(logo?.type === 'Image', status === 'Verified');
  }
});

test('assessor link opens the assessor user ID without opening the project card', () => {
  const verification = { status: 'Verified', assessor: { userId: 'assessor-id', fullName: 'Nguyễn An' } };
  const { card, navigations } = renderCard({ verification });
  const assessor = card.props.footer.props.children.find(child => child?.type?.name === "PortfolioProjectAssessor");
  const link = assessor.type(assessor.props);
  let stopped = false;
  link.props.onPress({ stopPropagation: () => { stopped = true; } });
  assert.ok(stopped);
  assert.deepEqual(JSON.parse(JSON.stringify(navigations)), [
    { pathname: '/profile/view/[id]', params: { id: 'assessor-id', source: 'portfolio-assessor' } },
  ]);

  const missing = renderCard({ verification: { status: 'Verified' } }).card.props.footer.props.children.find(child => child?.type?.name === "PortfolioProjectAssessor");
  assert.equal(missing.type(missing.props), null);

  const staticCard = renderCard({ verification: { status: 'Verified', assessor: { fullName: 'Nguyễn An' } } }).card;
  const staticAssessor = staticCard.props.footer.props.children.find(child => child?.type?.name === 'PortfolioProjectAssessor');
  const identity = staticAssessor.type(staticAssessor.props);
  assert.equal(identity.type, 'View');
  assert.equal(identity.props.children.props.children[1].props.children, 'Thẩm định viên: Nguyễn An');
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
  assert.equal(badge.props.children[1].props.children, 'Đạt thẩm định');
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

test('portfolio cards display only the score supplied for that project, including zero', () => {
  for (const [verification, expected] of [
    [{ status: 'Verified', totalScore: 80 }, 'Điểm thẩm định: 80/100'],
    [{ status: 'Failed', totalScore: 0 }, 'Điểm thẩm định: 0/100'],
    [{ status: 'Failed', totalScore: null }, undefined],
    [{ status: 'Verified' }, undefined],
    [undefined, undefined],
  ]) {
    const { card } = renderCard({ verification });
    const score = card.props.footer.props.children.find(child => child?.type?.name === 'PortfolioProjectScore');
    assert.equal(score.type(score.props)?.props.children.flat().join(''), expected);
  }
});

test('project and assessor links dismiss both the gallery and enclosing CV modal before navigation', () => {
  const events = [];
  const { card, navigations } = renderCard({
    onNavigate: () => { assert.equal(navigations.length, events.length / 2); events.push('gallery'); },
    dismissDetail: () => events.push('cv'),
    verification: { status: 'Verified', assessor: { userId: 'assessor-id', fullName: 'Assessor' } },
  });
  card.props.onOpen();
  const assessor = card.props.footer.props.children.find(child => child?.type?.name === 'PortfolioProjectAssessor');
  assessor.type(assessor.props).props.onPress({ stopPropagation() {} });
  assert.deepEqual(events, ['gallery', 'cv', 'gallery', 'cv']);
  assert.equal(navigations.length, 2);
});

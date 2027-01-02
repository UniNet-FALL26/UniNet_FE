const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const versions = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/project-versions.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: versions });
function loadComponent(filename, resolve) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(`src/components/profile/${filename}.tsx`, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, setTimeout: callback => callback(), require: name => {
    if (name === '@/utils/project-versions') return versions;
    if (name === './PortfolioSnapshotContext') return { useHistoricalPortfolio: () => false };
    if (name.endsWith('/ProjectVersionBadge')) return { ProjectVersionBadge: 'ProjectVersionBadge' };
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
    if (name === '@/hooks/useAssessorProfileLink') return { useAssessorProfileLink: () => id => navigations.push({ pathname: '/profile/view/[id]', params: { id, source: 'portfolio-assessor', returnTo: '/profile', returnLabel: 'Hồ sơ cá nhân' } }) };
    if (name.endsWith('/ProfileEditContext')) return { EditPhoto: 'EditPhoto', useProfileEditing: () => editing };
    if (name.endsWith('/profile-media')) return { profileMedia: () => null, isSampleLink: () => true };
    if (name.endsWith('/ProjectHubUI')) return { HubIcon: 'HubIcon', hubColors: {} };
    return {};
  });
  const card = exports.PortfolioProjectCard({ project: { projectId, title: 'Profile project', technologies: [], version: 1, verification: verification && { projectVersion: 1, ...verification }, role, completedAt }, width: 300, theme: {}, thumbnail, onNavigate });
  return { card, navigations };
}

function findComponent(node, name) {
  if (!node || typeof node !== 'object') return undefined;
  if (Array.isArray(node)) return node.map(child => findComponent(child, name)).find(Boolean);
  return node.type?.name === name ? node : findComponent(node.props?.children, name);
}

test('student role and completion date are last in the footer with or without verification', () => {
  for (const verification of [undefined, { status: 'Verified', totalScore: 80 }]) {
    const completedAt = '2026-12-14T12:00:00Z';
    const { card } = renderCard({ verification, role: 'Developer', completedAt });
    const metadata = card.props.footer.props.children.at(-1);
    assert.equal(metadata.props.children[0].props.children[1].props.children, 'Developer');
    assert.equal(metadata.props.children[1].props.children[1].props.children, new Date(completedAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }));
  }
});

test('profile cards display the achieved badge only for verified linked projects', () => {
  for (const [projectId, status, expected] of [
    ['project-id', 1, 'Đạt thẩm định'],
    ['project-id', 'Verified', 'Đạt thẩm định'],
    ['project-id', 'Pending', undefined],
    ['project-id', 'Failed', undefined],
    ['project-id', 'InsufficientEvidence', undefined],
    ['project-id', 'Cancelled', undefined],
    ['project-id', undefined, undefined],
    [null, 1, undefined],
  ]) {
    const verification = status === undefined ? undefined : { status };
    const { card } = renderCard({ projectId, verification });
    const badge = findComponent(card.props.footer, 'PortfolioProjectVerificationBadge');
    const rendered = badge?.type(badge.props);
    const [logo, label] = rendered?.props.children ?? [];
    assert.equal(label?.props.children, expected);
    assert.equal(logo?.type === 'Image', expected === 'Đạt thẩm định');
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
    { pathname: '/profile/view/[id]', params: { id: 'assessor-id', source: 'portfolio-assessor', returnTo: '/profile', returnLabel: 'Hồ sơ cá nhân' } },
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
  assert.ok(!JSON.stringify(card.props.footer).includes('Xem chi tiết'));
  assert.equal(typeof card.props.onOpen, 'function');
  card.props.onOpen();
  assert.deepEqual(JSON.parse(JSON.stringify(navigations)), [{ pathname: '/group/[id]/versions/[version]', params: { id: 'project / 123', version: '1' } }]);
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
  const verified = { projectId: 'p2', title: 'Verified', technologies: [], version: 1, verification: { status: 1, projectVersion: 1 } };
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
    { projectId: 'p1', title: 'Verified', technologies: [], featured: false, version: 1, verification: { status: 1, projectVersion: 1 } },
    { projectId: null, title: 'Manual row 1', technologies: [], featured: false },
    { projectId: null, title: 'Manual row 2', technologies: [], featured: false },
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
    [{ status: 'Verified', totalScore: 80 }, 'Điểm: 80/100'],
    [{ status: 'Verified', totalScore: 0 }, 'Điểm: 0/100'],
    [{ status: 'Failed', totalScore: 0 }, undefined],
    [{ status: 'Failed', totalScore: null }, undefined],
    [{ status: 'Verified' }, undefined],
    [undefined, undefined],
  ]) {
    const { card } = renderCard({ verification });
    const score = findComponent(card.props.footer, 'PortfolioProjectScore');
    const rendered = score?.type(score.props);
    assert.equal(rendered?.props.children.flat().join(''), expected);
    if (rendered) assert.equal(rendered.props.style.backgroundColor, '#FEF3C7');
  }
});

test('verified date is separate from completion date and uses Vietnam time, without guessing explicit null', () => {
  const finalizedAt = '2026-12-20T18:00:00Z';
  const verifiedAt = '2026-12-21T18:00:00Z';
  for (const [verification, expected] of [
    [{ status: 'Verified', finalizedAt, verifiedAt }, 'Ngày đạt thẩm định: 22/12/2026'],
    [{ status: 1, finalizedAt }, 'Ngày đạt thẩm định: 21/12/2026'],
    [{ status: 'Verified', finalizedAt, verifiedAt: null }, undefined],
    [{ status: 'Verified', finalizedAt, verifiedAt: 'invalid' }, undefined],
    [{ status: 'Failed', verifiedAt }, undefined],
    [{ status: 'Pending', verifiedAt }, undefined],
    [{ status: 'Cancelled', verifiedAt }, undefined],
    [undefined, undefined],
  ]) {
    const { card } = renderCard({ verification, completedAt: '2026-12-15T03:00:00Z' });
    assert.equal(findComponent(card.props.footer, 'PortfolioProjectVerifiedDate'), undefined);
    const { PortfolioProjectVerifiedDate } = loadComponent('PortfolioProjectDetails', () => ({ colors: {} }));
    const date = PortfolioProjectVerifiedDate({ project: { projectId: 'p', version: 1, verification: verification && { projectVersion: 1, ...verification } } });
    assert.equal(date?.props.children.flat().join(''), expected);
  }
});

test('latest summary statuses distinguish project lifecycle from assessment status', () => {
  const { verificationStatus } = loadComponent('PortfolioProjectDetails', () => ({ colors: {} }));
  for (const [status, expected] of [[0,'pending'], [1,'verified'], [2,'failed'], [3,'cancelled'], ['Pending','pending'], ['Verified','verified'], ['Failed','failed'], ['Cancelled','cancelled'], ['other','unknown']]) {
    assert.equal(verificationStatus({ status, totalScore: 99 }), expected);
  }
  assert.equal(verificationStatus(null), 'none');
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

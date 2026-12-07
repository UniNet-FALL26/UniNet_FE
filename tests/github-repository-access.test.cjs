const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');

function renderLinkDialog(data, { error, openError } = {}) {
  const scope = ['p', 'connection', '', '', 1, 1].join(':');
  const choice = { account: { id: 'connection', providerAccountId: '11', login: 'fixture' }, installationPage: 1, repositoryPage: 1 };
  const states = [choice, false, false, data ? { scope, value: data } : null, error ? { scope, message: 'Read failed', code: error } : null, false, null, null, ''];
  const calls = { opened: [], authorized: 0, linked: 0, waiting: 0, stopped: 0 };
  const imports = {
    react: { useRef: value => ({ current: value }), useState: () => { const index = cursor++; return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }]; } },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' },
    'react-native': { View: 'View', Text: 'Text', StyleSheet: { create: value => value }, Linking: { openURL: async url => { calls.opened.push(url); if (openError) throw new Error('Synthetic open failure'); } } },
    '@/services/project-github.service': { projectGitService: { linkRepository: () => { calls.linked++; throw new Error('Must not link automatically'); } } },
    '@/utils/project-github': { gitError: () => 'Synthetic open failure' },
    '@/utils/github-oauth': { beginGitHubAppAuthorization: async () => { calls.authorized++; return { opened: true }; }, openGitHubAppAuthorization: () => { throw new Error('Unexpected fallback'); } },
    '@/utils/github-repository-access': load(),
    '@/hooks/useGitHubRevalidation': { useGitHubRevalidation: () => ({ state: 'idle', wait: () => calls.waiting++, stopWaiting: () => calls.stopped++ }) },
    '@/services/api': { ApiError },
    '../hub/ProjectHubUI': { HubAction: 'HubAction', HubModal: 'HubModal', hubColors: {} },
    './GitHubAccountPicker': { GitHubAccountPicker: 'GitHubAccountPicker' },
  };
  let cursor = 0;
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/projects/github/GitRepositoryLinkDialog.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, require: name => { if (!(name in imports)) throw new Error(`Unexpected import: ${name}`); return imports[name]; } });
  const render = () => { cursor = 0; return exports.GitRepositoryLinkDialog({ projectId: 'p', projectName: 'Fixture', onClose() {}, onLinked() { calls.linked++; } }); };
  const nodes = (node, result = []) => {
    if (Array.isArray(node)) node.forEach(child => nodes(child, result));
    else if (node && typeof node === 'object') { result.push(node); nodes(node.props?.children, result); nodes(node.props?.footer, result); }
    return result;
  };
  return { calls, buttons: () => nodes(render()).filter(node => node.type === 'HubAction'), text: () => JSON.stringify(render()),
    async press(title) { const button = this.buttons().find(node => node.props.title === title); assert.ok(button, `Missing button: ${title}`); button.props.onPress(); for (let i = 0; i < 5; i++) await Promise.resolve(); } };
}

const authorizedOptions = (installations = { items: [], page: 1, hasMore: false }) => ({ credentials: [], credential: { credentialId: 'c', gitHubUserId: 11 }, installations, installation: null, repositories: null, linkedIds: [] });

test('authorized account without installations opens App installation, not another OAuth authorization', async () => {
  const view = renderLinkDialog(authorizedOptions());
  await view.press('Cài GitHub App và chọn repository');
  assert.deepEqual(view.calls.opened, ['https://github.com/apps/uninet-contribution/installations/new']);
  assert.equal(view.calls.authorized, 0); assert.equal(view.calls.linked, 0); assert.equal(view.calls.waiting, 1);
});

test('missing or expired App authorization still uses the stateful authorization flow', async () => {
  for (const credentials of [[], [{ credentialId: 'expired', requiresReauthorization: true }]]) {
    const view = renderLinkDialog({ ...authorizedOptions(null), credential: null, credentials });
    await view.press('Cấp quyền GitHub App');
    assert.equal(view.calls.authorized, 1); assert.equal(view.calls.opened.length, 0); assert.equal(view.calls.linked, 0);
  }
});

test('incomplete pages and failed reads are not mistaken for a missing installation', () => {
  for (const installations of [{ items: [], page: 2, hasMore: false }, { items: [], page: 1, hasMore: true }]) {
    const view = renderLinkDialog(authorizedOptions(installations));
    assert.ok(!view.buttons().some(node => node.props.title === 'Cài GitHub App và chọn repository'));
  }
  const failed = renderLinkDialog(authorizedOptions(), { error: 'GITHUB_APP_PROVIDER_ERROR' });
  assert.ok(!failed.buttons().some(node => node.props.title === 'Cài GitHub App và chọn repository'));
});

test('installation open failure is visible, stops waiting and never claims a repository link', async () => {
  const view = renderLinkDialog(authorizedOptions(), { openError: true });
  await view.press('Cài GitHub App và chọn repository');
  assert.match(view.text(), /Synthetic open failure/);
  assert.equal(view.calls.stopped, 1); assert.equal(view.calls.linked, 0); assert.equal(view.calls.authorized, 0);
});

test('existing installation keeps its provider configuration link for adding repositories', async () => {
  const installation = { installationId: 12, ownerLogin: 'fixture', status: 'Active', configurationUrl: 'https://github.com/settings/installations/12' };
  const view = renderLinkDialog({ ...authorizedOptions({ items: [installation], page: 1, hasMore: false }), installation });
  await view.press('Cấp quyền thêm repository');
  assert.deepEqual(view.calls.opened, ['https://github.com/settings/installations/12']);
  assert.equal(view.calls.authorized, 0); assert.equal(view.calls.linked, 0);
});

class ApiError extends Error { constructor(message, status, code) { super(message); this.status = status; this.code = code; } }
function load(git = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/github-repository-access.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, URL, require: name => ({ '@/services/api': { ApiError }, '@/services/project-github.service': { projectGitService: git, allGitPages: async read => (await read(1)).items } })[name],
  });
  return exports;
}
test('configuration link uses provider URL only for matching installation, otherwise official fallback', () => {
  const u = load(); const installation = { installationId: 12 };
  for (const url of ['https://github.com/settings/installations/12', 'https://github.com/organizations/org/settings/installations/12']) {
    const result = u.githubInstallationConfiguration({ ...installation, configurationUrl: url });
    assert.equal(result.url, url); assert.equal(result.direct, true);
  }
  for (const url of [undefined, 'https://github.com/settings/installations/13', 'https://evil.test/12', 'https://github.com@evil.test/12', 'https://github.com/settings/installations/12?next=evil', 'http://github.com/settings/installations/12']) {
    const result = u.githubInstallationConfiguration({ ...installation, configurationUrl: url });
    assert.equal(result.url, 'https://github.com/settings/installations'); assert.equal(result.direct, false);
  }
});
test('credential selection matches verified numeric actor, never login or first credential', () => {
  const a = { credentialId: 'other', gitHubUserId: 99, login: 'same-name' }, b = { credentialId: 'correct', gitHubUserId: 11, login: 'renamed' };
  assert.deepEqual(Array.from(load().credentialsForGitHubAccount([a, b], { providerAccountId: '11', login: 'same-name' })), [b]);
});
test('explicit refresh revalidates same selected identity across pages and returns fresh repo data without linking', async () => {
  const calls = []; let generation = 1;
  const git = {
    credentials: async id => { calls.push(['credentials', id]); return [{ credentialId: 'c', gitHubUserId: 11, requiresReauthorization: false }]; },
    installations: async (id, credential, page) => { calls.push(['installations', id, credential, page]); return { items: [{ installationId: page === 1 ? 99 : 12, status: 'Active' }], page, hasMore: page === 1 }; },
    installationRepositories: async (id, credential, install, page) => { calls.push(['repositories', id, credential, install, page]); return { items: [{ repositoryId: generation }], page, hasMore: false }; },
    repositories: async id => ({ items: [{ projectId: id, repository: { providerRepositoryId: 55 } }, { projectId: 'other-project', repository: { providerRepositoryId: 66 } }], totalCount: 2 }),
    linkRepository: () => { throw new Error('Refresh must never link'); },
  };
  const utility = load(git), account = { providerAccountId: '11' };
  const before = await utility.refreshGitHubRepositoryAccess('p', account, 'c', 12); generation = 2;
  const after = await utility.refreshGitHubRepositoryAccess('p', account, 'c', 12);
  assert.equal(before.repositories.items[0].repositoryId, 1); assert.equal(after.repositories.items[0].repositoryId, 2);
  assert.equal(after.installation.installationId, 12); assert.deepEqual(Array.from(after.linkedIds), [55]);
  assert.equal(calls.filter(x => x[0] === 'credentials').length, 2);
  assert.ok(calls.some(x => x[0] === 'repositories' && x[3] === 12 && x[4] === 1));
});
test('credential replacement, expired credential or actor mismatch cannot silently substitute another authorization', async () => {
  for (const row of [{ credentialId: 'new', gitHubUserId: 11 }, { credentialId: 'old', gitHubUserId: 99 }, { credentialId: 'old', gitHubUserId: 11, requiresReauthorization: true }]) {
    const utility = load({ credentials: async () => [row], installations: async () => { throw new Error('Must fail before discovery'); } });
    await assert.rejects(utility.refreshGitHubRepositoryAccess('p', { providerAccountId: '11' }, 'old', 12), error => error.code === 'GITHUB_APP_REAUTHORIZATION_REQUIRED');
  }
});
test('removed or suspended selected installation fails closed, never chooses the first available one', async () => {
  for (const selected of [{ installationId: 99, status: 'Active' }, { installationId: 12, status: 'Suspended' }]) {
    const utility = load({ credentials: async () => [{ credentialId: 'c', gitHubUserId: 11 }], installations: async () => ({ items: [selected], hasMore: false }), installationRepositories: async () => { throw new Error('Must not load'); } });
    await assert.rejects(utility.refreshGitHubRepositoryAccess('p', { providerAccountId: '11' }, 'c', 12), error => error.code === 'GITHUB_APP_INSTALLATION_UNAVAILABLE');
  }
});
test('wizard skips unique auxiliary choices only after explicit verified account selection', async () => {
  const credential = { credentialId: 'c', gitHubUserId: 11, requiresReauthorization: false };
  let multiple = false, repositoryCalls = 0;
  const git = {
    credentials: async () => [credential],
    installations: async () => ({ items: multiple ? [{ installationId: 1, status: 'Active' }, { installationId: 2, status: 'Active' }] : [{ installationId: 1, status: 'Active' }], page: 1, hasMore: false }),
    installationRepositories: async () => { repositoryCalls++; return { items: [{ repositoryId: 3, eligible: true }], page: 1, hasMore: false }; },
    repositories: async () => ({ items: [], totalCount: 0 }),
  };
  const choice = { account: { id: 'verified', providerAccountId: '11' }, installationPage: 1, repositoryPage: 1 }, signal = new AbortController().signal;
  const utility = load(git);
  const single = await utility.readGitHubLinkOptions('p', choice, signal);
  assert.equal(single.credential.credentialId, 'c'); assert.equal(single.installation.installationId, 1); assert.equal(single.repositories.items[0].repositoryId, 3);
  multiple = true;
  const ambiguous = await utility.readGitHubLinkOptions('p', choice, signal);
  assert.equal(ambiguous.installation, null); assert.equal(ambiguous.repositories, null); assert.equal(repositoryCalls, 1);
  const explicit = await utility.readGitHubLinkOptions('p', { ...choice, installationId: 2 }, signal);
  assert.equal(explicit.installation.installationId, 2);
});

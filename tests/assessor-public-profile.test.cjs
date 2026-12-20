const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(path, resolve) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const jsx = (type, props) => ({ type, props });
  vm.runInNewContext(code, { exports, AbortController, require: name => name === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : resolve(name) });
  return exports;
}

const profile = {
  id: 'profile-id-secret', accountId: 'account-id-secret', role: 2, fullName: 'Nguyễn An', nickname: 'An',
  avatarUrl: null, coverUrl: null, bio: 'Giới thiệu chuyên môn', contactEmail: 'an@example.test', phone: '0900000000', address: 'Đà Nẵng', isVerified: true,
  assessorJson: { jobTitle: 'Software Engineer', companyName: 'UniNet', yearsOfExperience: 0, expertise: ['Backend'], education: 'Thạc sĩ', university: 'Đại học A', linkedInUrl: 'https://example.test/linkedin', gitHubUrl: null, portfolioUrl: null },
  specializations: [{ id: 'specialization-id-secret', code: 'CODE-SECRET', name: 'Kỹ thuật phần mềm', isActive: false }],
  createdAt: '2026-12-20T01:12:48.279Z', updatedAt: '2026-12-20T02:12:48.279Z',
};

test('assessor profile service uses dedicated GET endpoint with profile ID and abort signal', async () => {
  const calls = [];
  const { assessorProfileService } = load('src/services/assessor-profile.service.ts', name => name === '@/services/api' ? {
    apiRequest: async (path, options) => { calls.push({ path, options }); return profile; },
  } : {});
  const signal = new AbortController().signal;
  assert.equal(await assessorProfileService.getPublic(profile.id, signal), profile);
  assert.equal(calls[0].path, '/profile/assessor/profile-id-secret');
  assert.equal(calls[0].options.method, 'GET');
  assert.equal(calls[0].options.signal, signal);
});

test('project assessor navigation loads the dedicated profile, without general or portfolio lookup', async () => {
  const calls = [], states = [], effects = [];
  let stateIndex = 0, initialRender = true;
  const { default: Viewer } = load('src/app/profile/view/[id].tsx', name => {
    if (name === 'react') return {
      useState: initial => {
        const index = stateIndex++;
        if (initialRender) states[index] = initial;
        return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
      },
      useCallback: callback => callback,
      useEffect: effect => { if (initialRender) effects.push(effect); },
    };
    if (name === 'expo-router') return { useLocalSearchParams: () => ({ id: profile.id, source: 'portfolio-assessor' }), useFocusEffect: () => {} };
    if (name === 'react-native') return { View: 'View', Text: 'Text', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width: 1200 }) };
    if (name === '@/hooks/useScreenSafeAreaEdges') return { useScreenSafeAreaEdges: () => [] };
    if (name === '@/store/auth.store') return { useAuthStore: () => ({ account: { id: 'viewer' }, isAuthenticated: true, isLoading: false }) };
    if (name === '@/services/assessor-profile.service') return { assessorProfileService: { getPublic: async id => { calls.push(['assessor', id]); return profile; } } };
    if (name === '@/services/public-profile.service') return { publicProfileService: { getById: async id => { calls.push(['general', id]); } } };
    if (name === '@/services/portfolio.service') return { portfolioService: { getById: async id => { calls.push(['portfolio', id]); } } };
    if (name === '@/constants/colors') return { colors: {} };
    return {};
  });
  Viewer();
  effects.forEach(effect => effect());
  await new Promise(resolve => setImmediate(resolve));
  initialRender = false;
  stateIndex = 0;
  const tree = Viewer();
  const assessorView = tree.props.children[1];
  assert.deepEqual(calls, [['assessor', profile.id]]);
  assert.equal(assessorView.type.name, 'PublicAssessorProfile');
  assert.equal(assessorView.props.profile, profile);
});

function renderCards(input) {
  const constants = load('src/constants/assessor-profile-sections.ts', () => ({}));
  const { AssessorProfileCards } = load('src/components/assessor/AssessorProfileCards.tsx', name => {
    if (name === 'react') return { useState: value => [value, () => {}] };
    if (name === 'react-native') return { View: 'View', Text: 'Text', Pressable: 'Pressable', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width: 1200 }) };
    if (name === '@/constants/assessor-profile-sections') return constants;
    if (name === '@/constants/colors') return { colors: {} };
    return {};
  });
  return AssessorProfileCards({ profile: input, specializations: input.specializations, embedded: true });
}

function visibleText(node) {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(visibleText).join(' ');
  if (typeof node.type === 'function') return visibleText(node.type(node.props));
  return visibleText(node.props?.children);
}

test('read-only assessor cards show professional and contact information, not technical metadata', () => {
  const text = visibleText(renderCards(profile));
  for (const value of ['Giới thiệu chuyên môn', 'Software Engineer', 'UniNet', '0 năm', 'Backend', 'Thạc sĩ', 'Đại học A', 'an@example.test', '0900000000', 'Đà Nẵng', 'LinkedIn', 'Kỹ thuật phần mềm']) assert.ok(text.includes(value), value);
  for (const value of [profile.id, profile.accountId, profile.createdAt, profile.updatedAt, 'specialization-id-secret', 'CODE-SECRET', 'isActive', 'GitHub', 'Tham gia UniNet']) assert.ok(!text.includes(value), value);
});

test('read-only assessor cards tolerate missing assessor details and specializations', () => {
  const text = visibleText(renderCards({ ...profile, assessorJson: null, specializations: [], contactEmail: null }));
  assert.ok(text.includes('Giới thiệu chuyên môn'));
  assert.ok(!text.includes('Chuyên ngành thẩm định'));
  assert.ok(!text.includes('LinkedIn'));
});

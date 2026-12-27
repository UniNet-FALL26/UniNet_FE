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
  vm.runInNewContext(code, { exports, AbortController, URL, require: name => name === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : resolve(name) });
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

function renderCards(input, options = {}) {
  const constants = load('src/constants/assessor-profile-sections.ts', () => ({}));
  const { AssessorProfileCards } = load('src/components/assessor/AssessorProfileCards.tsx', name => {
    if (name === 'react') return { useState: value => [value, () => {}] };
    if (name === 'react-native') return { View: 'View', Text: 'Text', Pressable: 'Pressable', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width: 1200 }) };
    if (name === '@/constants/assessor-profile-sections') return constants;
    if (name === '@/constants/colors') return { colors: {} };
    return {};
  });
  return AssessorProfileCards({ profile: input, specializations: input.specializations, embedded: true, ...options });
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
  for (const value of ['Giới thiệu chuyên môn', 'Software Engineer', 'UniNet', '0 năm', 'Thạc sĩ', 'Đại học A', 'an@example.test', '0900000000', 'Đà Nẵng', 'LinkedIn', 'Kỹ thuật phần mềm']) assert.ok(text.includes(value), value);
  assert.ok(!text.includes('Backend'), 'legacy expertise must not be presented as an assigned specialization');
  for (const value of [profile.id, profile.accountId, profile.createdAt, profile.updatedAt, 'specialization-id-secret', 'CODE-SECRET', 'isActive', 'GitHub', 'Tham gia UniNet']) assert.ok(!text.includes(value), value);
});

test('read-only assessor cards tolerate missing assessor details and specializations', () => {
  const text = visibleText(renderCards({ ...profile, assessorJson: null, specializations: [], contactEmail: null }));
  assert.ok(text.includes('Giới thiệu chuyên môn'));
  assert.ok(!text.includes('Chuyên ngành thẩm định'));
  assert.ok(!text.includes('LinkedIn'));
});

test('public work and assessment specialization cards have distinct accent colors', () => {
  const tree = renderCards(profile);
  const [cards, specializations] = tree.props.children;
  const work = cards.find(card => card.props.testID === 'assessor-card-work');
  const workIcon = work.props.children[0].props.children[0];
  const specializationIcon = specializations.props.children[0].props.children[0];
  const tag = specializations.props.children[1].props.children[0];
  const workBackground = workIcon.props.style.at(-1).backgroundColor;
  const specializationBackground = specializationIcon.props.style.at(-1).backgroundColor;
  assert.notEqual(workBackground, specializationBackground);
  assert.notEqual(workIcon.props.children.props.tintColor, specializationIcon.props.children.props.tintColor);
  assert.equal(tag.props.style.at(-1).backgroundColor, specializationBackground);
  assert.equal(tag.props.children.props.style.at(-1).color, specializationIcon.props.children.props.tintColor);
});

test('assessor introduction exposes and displays years of experience including zero', () => {
  const constants = load('src/constants/assessor-profile-sections.ts', () => ({}));
  assert.ok(constants.assessorCardSection('bio', true).fields.some(([key]) => key === 'yearsOfExperience'));
  assert.ok(!constants.assessorCardSection('work', true).fields.some(([key]) => key === 'yearsOfExperience'));
  assert.match(visibleText(renderCards(profile, { summary: true, sections: ['bio'], onEdit() {} })), /0 năm/);
  assert.match(visibleText(renderCards({ ...profile, assessorJson: { ...profile.assessorJson, yearsOfExperience: 8 } }, { summary: true, sections: ['bio'], onEdit() {} })), /8 năm/);
});
test('saving the introduction sends numeric years of experience and preserves the latest profile details', async () => {
  const calls = [];
  const constants = load('src/constants/assessor-profile-sections.ts', () => ({}));
  const { assessorProfileService, profileSectionInput } = load('src/services/assessor-profile.service.ts', name =>
    name === '@/constants/assessor-profile-sections' ? constants : name === '@/services/api' ? {
      apiRequest: async (path, options) => { calls.push({ path, options }); return { profile }; },
    } : {});
  const values = { bio: profile.bio, jobTitle: profile.assessorJson.jobTitle, companyName: profile.assessorJson.companyName, yearsOfExperience: '8', address: profile.address };
  const signal = new AbortController().signal;
  await assessorProfileService.saveSection('bio', values, signal, true);
  assert.deepEqual(calls.map(call => call.path), ['/profile/me', '/profile/assessor']);
  assert.equal(calls[1].options.method, 'PUT');
  assert.equal(calls[1].options.signal, signal);
  const body = JSON.parse(calls[1].options.body);
  const { expertise, ...details } = profile.assessorJson;
  assert.deepEqual(body.assessorJson, { ...details, yearsOfExperience: 8 });
  assert.ok(!('expertise' in body.assessorJson), 'unrelated edits must preserve existing assignments');
  assert.equal(body.fullName, profile.fullName);
  assert.equal(body.contactEmail, profile.contactEmail);
  assert.equal(body.phone, profile.phone);
  for (const invalid of ['-1', '81', '1.5', 'abc', '']) assert.throws(() => profileSectionInput(profile, 'bio', { ...values, yearsOfExperience: invalid }, true), /0 đến 80/);
  for (const years of ['0', '80']) assert.equal(profileSectionInput(profile, 'bio', { ...values, yearsOfExperience: years }, true).assessorJson.yearsOfExperience, Number(years));
  const emptyProfile = { ...profile, assessorJson: null };
  const zeroValues = { bio: '', jobTitle: '', companyName: '', address: '', yearsOfExperience: '0' };
  assert.equal(profileSectionInput(emptyProfile, 'bio', zeroValues, true).assessorJson.yearsOfExperience, 0);
  assert.equal(profileSectionInput(emptyProfile, 'bio', zeroValues, true, true).assessorJson, null);
  assert.equal(profileSectionInput(profile, 'bio', zeroValues, true, true).assessorJson.yearsOfExperience, 0);
});
test('expertise writes UUIDs only, deduplicates and distinguishes explicit empty from missing', () => {
  const constants = load('src/constants/assessor-profile-sections.ts', () => ({}));
  const { profileSectionInput } = load('src/services/assessor-profile.service.ts', name => name === '@/constants/assessor-profile-sections' ? constants : {});
  const a = 'a4900000-0000-0000-0000-000000000001';
  const b = 'a4900000-0000-0000-0000-000000000002';
  const payload = profileSectionInput(profile, 'work', { expertise: `${a},${b},${a}` }, true);
  assert.deepEqual(JSON.parse(JSON.stringify(payload.assessorJson.expertise)), [a, b]);
  assert.equal(payload.assessorJson.companyName, profile.assessorJson.companyName);
  assert.equal(JSON.stringify(profileSectionInput({ ...profile, assessorJson: null }, 'work', { expertise: '' }, true).assessorJson.expertise), '[]');
  assert.throws(() => profileSectionInput(profile, 'work', {}, true), /Chưa tải/);
  assert.throws(() => profileSectionInput(profile, 'work', { expertise: 'Backend' }, true), /chuyên ngành hợp lệ/);
  assert.throws(() => profileSectionInput(profile, 'work', { expertise: Array.from({length:31}, (_, i) => `a4900000-0000-0000-0000-${String(i).padStart(12,'0')}`).join(',') }, true), /30/);
});

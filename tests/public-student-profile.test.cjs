const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

async function renderViewer({ authenticated = false, missing = false } = {}) {
  const exports = {}, states = [], effects = [], calls = [];
  let index = 0, initial = true;
  const portfolio = { profile: { id: 'shared-student', fullName: 'Nguyễn Minh Anh' }, portfolio: {}, isOwner: false };
  class ApiError extends Error { constructor(message, status) { super(message); this.status = status; } }
  const code = ts.transpileModule(fs.readFileSync('src/app/profile/view/[id].tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, AbortController, Error, require: name => {
    if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
    if (name === 'react') return {
      useState: value => { const key = index++; if (initial) states[key] = value; return [states[key], next => { states[key] = typeof next === 'function' ? next(states[key]) : next; }]; },
      useCallback: fn => fn, useEffect: fn => { if (initial) effects.push(fn); },
    };
    if (name === 'expo-router') return { useLocalSearchParams: () => ({ id: portfolio.profile.id }), useFocusEffect: () => {} };
    if (name === 'react-native') return { View: 'View', Text: 'Text', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width: 1200 }) };
    if (name === '@/hooks/useScreenSafeAreaEdges') return { useScreenSafeAreaEdges: () => [] };
    if (name === '@/store/auth.store') return { useAuthStore: () => ({ account: authenticated ? { id: 'recipient-account', role: 0 } : null, isAuthenticated: authenticated, isLoading: false }) };
    if (name === '@/services/api') return { ApiError };
    if (name === '@/services/public-profile.service') return { publicProfileService: { getById: async id => {
      calls.push(['identity', id]);
      if (!authenticated) throw new ApiError('Phiên đăng nhập đã hết hạn.', 401);
      return { ...portfolio.profile, role: 0 };
    } } };
    if (name === '@/services/portfolio.service') return { portfolioService: { getById: async id => {
      calls.push(['portfolio', id]);
      if (missing) throw new ApiError('Không tìm thấy hồ sơ.', 404);
      return portfolio;
    } } };
    if (name === '@/constants/colors') return { colors: {} };
    return {};
  } });
  exports.default(); effects.forEach(effect => effect());
  await new Promise(resolve => setImmediate(resolve));
  initial = false; index = 0;
  return { tree: exports.default(), calls, portfolio };
}

test('anonymous recipients open shared student portfolios without an authenticated identity lookup', async () => {
  const { tree, calls, portfolio } = await renderViewer();
  assert.deepEqual(calls, [['portfolio', portfolio.profile.id]]);
  assert.equal(tree.props.children[0].props.title, 'Hồ sơ sinh viên');
  assert.equal(tree.props.children[1].type.name, 'StudentPortfolioView');
  assert.equal(tree.props.children[1].props.portfolio, portfolio);
  assert.equal(tree.props.children[1].props.isAuthenticated, false);
});

test('authenticated visitors retain role lookup and student portfolio rendering', async () => {
  const { tree, calls, portfolio } = await renderViewer({ authenticated: true });
  assert.deepEqual(calls, [['identity', portfolio.profile.id], ['portfolio', portfolio.profile.id]]);
  assert.equal(tree.props.children[1].type.name, 'StudentPortfolioView');
});

test('missing anonymous profiles show the public API error instead of a session-expired error', async () => {
  const { tree, calls } = await renderViewer({ missing: true });
  assert.deepEqual(calls, [['portfolio', 'shared-student']]);
  assert.equal(tree.props.children[1].props.children[0].props.children, 'Không tìm thấy hồ sơ.');
});

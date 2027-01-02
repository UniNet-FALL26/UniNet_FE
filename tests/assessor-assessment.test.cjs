const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const out = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/assessor/AssessmentForm.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports: out, require: () => ({}) });
const rubric = { code: 'test', version: '1', passingScore: 65, criteria: [{ code: 'quality', name: 'Chất lượng', weight: 100 }], conditions: [{ code: 'core', description: 'Chức năng cốt lõi' }] };

test('auto-growing report inputs expand on typing and shrink to their minimum after deletion', () => {
  const source = ts.transpileModule(fs.readFileSync('src/components/ui/AutoGrowingTextInput.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  for (const platform of ['web', 'android']) {
    const exports = {}, node = { clientWidth: 280, style: { minHeight: '68px', height: '68px' }, scrollHeight: 20 };
    const state = [], inputChanges = [];
    let index = 0;
    vm.runInNewContext(source, { exports, getComputedStyle: () => ({ boxSizing: 'border-box', borderTopWidth: '1px', borderBottomWidth: '1px', paddingTop: '10px', paddingBottom: '10px' }), require: name => {
      if (name === 'react') return { useRef: () => ({ current: node }), useCallback: callback => callback, useLayoutEffect: callback => callback(), useState: initial => { const i = index++; state[i] = initial; return [initial, next => { state[i] = typeof next === 'function' ? next(state[i]) : next; }]; } };
      if (name === 'react-native') return { Platform: { OS: platform }, TextInput: 'TextInput' };
      if (name === 'react/jsx-runtime') return { jsx: (type, props) => ({ type, props }) };
      return {};
    } });
    const input = exports.AutoGrowingTextInput({ minHeight: 68, multiline: true, value: '', onChangeText: value => inputChanges.push(value) });
    node.scrollHeight = 240;
    input.props.onChangeText('Long text');
    input.props.onContentSizeChange({ nativeEvent: { contentSize: { height: 240 } } });
    assert.ok(state[0] >= 240);
    node.scrollHeight = 20;
    input.props.onChangeText('Short');
    input.props.onContentSizeChange({ nativeEvent: { contentSize: { height: 20 } } });
    assert.equal(state[0], 68);
    assert.equal(input.props.scrollEnabled, false);
    assert.deepEqual(inputChanges, ['Long text', 'Short']);
  }
});
function valid() { const v = out.emptyAssessment(rubric); v.scores[0].reason = 'Đã kiểm tra'; v.conditions[0].reason = 'Đã xác minh'; return v; }
test('draft fields can be empty but final reports require scores and decisions', () => {
  const v = valid();
  assert.equal(v.scores[0].score, null);
  assert.equal(v.conditions[0].passed, null);
  assert.ok(out.assessmentError(rubric, v));
  v.scores[0].score = 0;
  assert.ok(out.assessmentError(rubric, v));
  v.conditions[0].passed = false;
  assert.equal(out.assessmentError(rubric, v), '');
});
test('scored criteria accept decimals without evidence and reject invalid precision or range', () => {
  const v = valid();
  v.conditions[0].passed = true;
  v.scores[0].score = 80.25;
  assert.equal(out.assessmentError(rubric, v), '');
  assert.equal('evidence' in v.scores[0], false);
  for (const score of [-1, 101, 1.234, NaN]) {
    v.scores[0].score = score;
    assert.ok(out.assessmentError(rubric, v));
  }
});
test('rubric version, complete unique codes and reasons are mandatory', () => { const v = valid(); v.rubricVersion = '2'; assert.ok(out.assessmentError(rubric, v)); v.rubricVersion = '1'; v.scores[0].score = 65; v.conditions[0].passed = true; v.scores[0].code = 'unknown'; assert.ok(out.assessmentError(rubric, v)); v.scores[0].code = 'quality'; v.conditions[0].reason = ' '; assert.ok(out.assessmentError(rubric, v)); });

test('partial drafts restore by code within the pinned rubric version', () => {
  const draft = {
    rubricVersion: rubric.version,
    scores: [{ code: 'retired', score: 100, reason: 'Old item' }, { code: 'quality', score: 80.25 }],
  };
  const restored = out.restoreAssessment(rubric, draft);
  assert.equal(restored.scores[0].score, 80.25);
  assert.equal(restored.scores[0].reason, '');
  assert.equal(restored.conditions[0].passed, null);
  assert.equal(restored.scores.map(row => row.code).join(','), rubric.criteria.map(row => row.code).join(','));
  const changed = out.restoreAssessment({ ...rubric, version: '2.0' }, draft);
  assert.equal(changed.scores[0].score, null);
  assert.equal(changed.rubricVersion, '2.0');
});

test('submission trims assessment reasons and validates optional evidence', () => {
  const value = valid();
  value.scores[0].score = 80.25;
  value.scores[0].reason = '  Checked  ';
  value.scores[0].evidence = 'x'.repeat(4001);
  value.conditions[0].passed = false;
  assert.ok(out.prepareAssessment(rubric, value).error);
  value.scores[0].evidence = '  Test notes  ';
  const result = out.prepareAssessment(rubric, value).assessment;
  assert.equal(result.scores[0].reason, 'Checked');
  assert.equal(result.scores[0].evidence, 'Test notes');
  assert.equal(result.conditions[0].passed, false);
  assert.equal(result.rubricVersion, rubric.version);
});

test('weighted preview matches backend and handles unknowns and failed conditions', () => {
  const r = { ...rubric, criteria: [{ code: 'requirements', name: 'Yêu cầu', weight: 10 }, { code: 'other', name: 'Khác', weight: 90 }] };
  const v = out.emptyAssessment(r); v.scores[0].score = 80; v.scores[1].score = 70; v.conditions[0].passed = true;
  assert.equal(v.scores[0].score * r.criteria[0].weight / 100, 8);
  assert.equal(out.assessmentPreview(r, v).total, 71); assert.equal(out.assessmentPreview(r, v).outcome, 1);
  v.conditions[0].passed = false; assert.equal(out.assessmentPreview(r, v).outcome, 2);
  v.conditions[0].passed = null; assert.equal(out.assessmentPreview(r, v).total, null); assert.equal(out.assessmentPreview(r, v).outcome, null);
  v.conditions[0].passed = true; v.scores[0].score = null; assert.equal(out.assessmentPreview(r, v).outcome, null);
});
test('zero is scored and threshold calculations retain legacy decimals', () => {
  const v = valid(); v.conditions[0].passed = true;
  v.scores[0].score = 0; assert.equal(out.assessmentPreview(rubric, v).total, 0); assert.equal(out.assessmentPreview(rubric, v).outcome, 2);
  v.scores[0].score = 65; assert.equal(out.assessmentPreview(rubric, v).outcome, 1);
  v.scores[0].score = 64.99; assert.equal(out.assessmentPreview(rubric, v).total, 64.99); assert.equal(out.assessmentPreview(rubric, v).outcome, 2);
});

test('score below the threshold fails before display rounding', () => {
  const r = { ...rubric, criteria: [{ code: 'quality', weight: 95 }, { code: 'demo', weight: 5 }] };
  const v = out.emptyAssessment(r);
  v.scores[0].score = 65;
  v.scores[1].score = 64.99;
  v.conditions[0].passed = true;
  assert.equal(out.assessmentPreview(r, v).total, 64.9995);
  assert.equal(out.assessmentPreview(r, v).outcome, 2);
});

test('score entry accepts decimal point or comma and distinguishes zero from blank or invalid text', () => {
  for (const [input, expected] of [['0', 0], ['80,25', 80.25], ['.5', 0.5], ['100', 100], ['', null], ['64.999', null], ['1e2', null], ['101', null]]) {
    assert.equal(out.parseCriterionScore(input), expected);
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const transpile = path => ts.transpileModule(fs.readFileSync(path, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }
}).outputText;
const versions = {};
vm.runInNewContext(transpile('src/utils/project-versions.ts'), { exports: versions });
const exportsObject = {};
const jsx = (type, props) => ({ type, props });
const now = Date.parse('2026-12-27T01:00:00Z');
vm.runInNewContext(transpile('src/components/projects/hub/ProjectListCard.tsx'), {
  exports: exportsObject, require: name => ({
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': { Text: 'Text', View: 'View', Image: 'Image', Pressable: 'Pressable', StyleSheet: { create: value => value } },
    '@/utils/project-versions': versions,
    '@/hooks/useScheduleClock': { useScheduleClock: () => now },
    '@/hooks/useAssessorProfileLink': { useAssessorProfileLink: () => () => {} },
    '@/utils/verification-date': { VERIFICATION_TIME_ZONE: 'Asia/Ho_Chi_Minh' },
    'expo-router': { router: {} },
    './ProjectVersionBadge': { ProjectVersionBadge: 'VersionBadge' },
    './ProjectCard': { ProjectCard: 'ProjectCard' },
    './ProjectHubUI': { HubIcon: 'Icon', hubColors: {} },
  })[name] ?? 'image'
});
function flatten(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(flatten);
  return [node, ...flatten(typeof node.type === 'function' ? node.type(node.props) : node.props?.children)];
}
function render(status, verification, reminders) {
  const project = { id: 'p', title: 'Project', creator: { id: 'u' }, members: [], technologies: [], version: 2,
    currentVersionVerificationStatus: status, verification, createdAt: '2026-12-01', updatedAt: '2026-12-02' };
  return flatten(exportsObject.ProjectListCard({ project, width: 320, reminders }).props.footer);
}
function labels(nodes) { return nodes.filter(node => node.type === 'Text').map(node => [node.props.children].flat().join('')); }
test('verified card presents score and status in the same row without date or version icon', () => {
  const nodes = render('Verified', { status: 'Verified', projectVersion: 2, totalScore: 85, verifiedAt: '2026-12-22' });
  assert.equal(nodes.find(n => n.type === 'VersionBadge').props.showIcon, false);
  const score = nodes.find(n => n.type === 'Text' && n.props.style.backgroundColor === '#FEF3C7');
  assert.ok(score);
  assert.ok(nodes.some(n => n.type === 'View' && n.props.style.flexDirection === 'row' && n.props.children?.includes?.(score) && labels(flatten(n)).includes('Đạt thẩm định')));
  assert.ok(!labels(nodes).some(label => label.includes('Ngày đạt')));
});
test('unverified, failed, pending without meeting and mismatched versions show no assessment status or score', () => {
  for (const [status, version] of [['NotVerified', 2], ['Failed', 2], ['Pending', 2], ['Verified', 1], [undefined, 2]]) {
    const nodes = render(status, { status, projectVersion: version, totalScore: 42 });
    assert.ok(!labels(nodes).some(label => /thẩm định|Điểm:/.test(label)));
  }
});
test('only active matching-version meeting reminders appear on a pending card', () => {
  const reminder = { startAt: '2026-12-27T04:00:00Z', remindAt: '2026-12-27T03:30:00Z', endAt: '2026-12-27T05:00:00Z' };
  const item = { id: 'a', status: 0, projectVersion: 2, meetingReminder: reminder };
  assert.ok(labels(render('Pending', null, [item])).some(label => label.includes('Có lịch thẩm định')));
  for (const stale of [{ ...item, projectVersion: 1 }, { ...item, status: 3 }, { ...item, meetingReminder: { ...reminder, endAt: '2026-12-26T05:00:00Z' } }]) {
    assert.ok(!labels(render('Pending', null, [stale])).some(label => label.includes('thẩm định')));
  }
});

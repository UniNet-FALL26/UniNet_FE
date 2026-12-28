import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { ApiError } from '@/services/api';
import { projectHubService } from '@/services/project-hub.service';
import { projectVerificationService } from '@/services/project-verification.service';
import type { JsonValue, ProjectVersionComparison, ProjectVersionHistory, ProjectVersionItem } from '@/types/project-hub';
import type { VerificationPage } from '@/types/project-verification';
import { versionLabel, versionStatusLabels } from '@/utils/project-versions';
import { versionTimestampLabel } from '@/utils/project-version-dates';
import { formatVerificationDate } from '@/components/profile/PortfolioProjectDetails';
import { ProjectDossier } from '@/components/assessor/AssignmentDetailContent';
import { HubAction, HubIcon, HubModal, HubPanel, hubColors as c, ui } from './ProjectHubUI';
import { ProjectVersionBadge } from './ProjectVersionBadge';
import { openProjectUrl, safeUrl } from './ProjectHubFields';

const fields: Record<string, string> = {
  title: 'Tên dự án', description: 'Giới thiệu', projectField: 'Lĩnh vực', specialization: 'Chuyên ngành',
  technologies: 'Công nghệ', 'details.description': 'Mô tả chi tiết', 'details.features': 'Tính năng',
  'details.results': 'Kết quả dự án', 'details.documents': 'Tài liệu', 'details.media': 'Hình ảnh / video',
  'details.links': 'Liên kết', 'details.startDate': 'Ngày bắt đầu', 'details.actualEndDate': 'Ngày kết thúc',
  members: 'Thành viên', leaderId: 'Trưởng dự án', externalDetails: 'Dự án ngoài',
  name: 'Tên', fileName: 'Tên tệp', label: 'Tên liên kết', url: 'Liên kết', role: 'Vai trò', userId: 'Thành viên',
  fullName: 'Họ tên', status: 'Trạng thái', type: 'Loại', problem: 'Vấn đề', solution: 'Giải pháp',
  objectives: 'Mục tiêu', achievements: 'Kết quả', expectedProduct: 'Sản phẩm', expectedValue: 'Giá trị',
};
function errorText(error: unknown, comparison = false) {
  if (error instanceof ApiError) {
    if (error.status === 403) return 'Bạn không có quyền xem lịch sử phiên bản.';
    if (error.status === 401) return 'Phiên đăng nhập hết hạn.';
    if (error.code === 'PROJECT_NOT_FOUND') return 'Không tìm thấy dự án.';
    if (error.code === 'PROJECT_VERSION_NOT_FOUND') return 'Không có dữ liệu phiên bản đáng tin cậy.';
    if (error.status === 404) return comparison ? 'Không tìm thấy dữ liệu phiên bản.' : 'Lịch sử phiên bản chưa khả dụng.';
  }
  return 'Không tải được dữ liệu. Vui lòng thử lại.';
}
function Status({ status }: { status: ProjectVersionItem['verificationStatus'] }) {
  const color = status === 'Verified' ? '#166534' : status === 'Failed' ? '#B91C1C' : status === 'Pending' ? '#9A6700' : c.textSecondary;
  return <Text style={[s.status, { color, backgroundColor: status === 'Verified' ? '#ECFDF3' : status === 'Failed' ? '#FFF1F2' : status === 'Pending' ? '#FFF7D6' : '#F1F5F9' }]}>{versionStatusLabels[status] ?? 'Chưa có thông tin thẩm định'}</Text>;
}
function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return <View style={s.row}><HubAction compact title="Trang trước" disabled={page <= 1} onPress={() => onChange(page - 1)} /><Text style={ui.muted}>{page} / {pages}</Text><HubAction compact title="Trang sau" disabled={page >= pages} onPress={() => onChange(page + 1)} /></View>;
}
function DataValue({ value, names }: { value: JsonValue; names: Record<string, string> }) {
  const [expanded, setExpanded] = useState(false);
  if (value == null || value === '') return <Text style={ui.muted}>Chưa cập nhật</Text>;
  if (Array.isArray(value)) return value.length ? <View style={s.stack}>{value.map((item, i) => <DataValue key={i} value={item} names={names} />)}</View> : <Text style={ui.muted}>Không có</Text>;
  if (typeof value === 'object') {
    const title = value.name || value.fileName || value.fullName || value.label || (typeof value.userId === 'string' && names[value.userId]) || 'Chi tiết';
    return <View style={s.object}><Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={s.row}><Text style={[s.strong, { flex: 1 }]}>{typeof title === 'string' ? title : 'Chi tiết'}</Text><HubIcon name={expanded ? 'close' : 'chevron'} size={16} /></Pressable>
      {expanded && Object.entries(value).map(([key, val]) => <View key={key} style={s.stack}><Text style={s.caption}>{fields[key] ?? key}</Text><DataValue value={val} names={names} /></View>)}</View>;
  }
  if (typeof value === 'string' && safeUrl(value) && /^https?:\/\//i.test(value)) return <Pressable accessibilityRole="link" onPress={() => openProjectUrl(value)}><Text style={{ color: c.primary }} selectable>{value}</Text></Pressable>;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-');
    return <Text selectable style={s.value}>{day}/{month}/{year}</Text>;
  }
  return <Text selectable style={s.value}>{typeof value === 'boolean' ? value ? 'Có' : 'Không' : names[String(value)] ?? String(value)}</Text>;
}
function Comparison({ projectId, version, onClose }: { projectId: string; version: number; onClose: () => void }) {
  const [data, setData] = useState<ProjectVersionComparison | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState(false);
  const [linkError, setLinkError] = useState('');
  const compact = useWindowDimensions().width < 650;
  useEffect(() => {
    const controller = new AbortController(); setData(null); setError('');
    projectHubService.versionChanges(projectId, version, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      if (value.projectId !== projectId || value.version !== version || value.project?.id !== projectId || !Array.isArray(value.changes)) throw new Error('Invalid response');
      setData(value);
    }).catch(cause => { if (!controller.signal.aborted) setError(errorText(cause, true)); });
    return () => controller.abort();
  }, [projectId, version, attempt]);
  const names = Object.fromEntries((data?.project.members ?? []).map(member => [member.userId, member.fullName || member.nickname || member.userId]));
  return <HubModal title={`Nội dung phiên bản ${versionLabel(version)}`} icon="layers" onClose={onClose} compact>
    {!data && !error && <ActivityIndicator color={c.primary} />}
    {!!error && <View style={s.stack}><Text style={ui.error}>{error}</Text><HubAction compact title="Thử lại" onPress={() => setAttempt(n => n + 1)} /></View>}
    {data && <View style={s.stack}>
      <View style={s.row}><HubAction compact title="Thay đổi" variant={!snapshot ? 'primary' : 'secondary'} onPress={() => setSnapshot(false)} /><HubAction compact title="Nội dung phiên bản" variant={snapshot ? 'primary' : 'secondary'} onPress={() => setSnapshot(true)} /></View>
      {snapshot ? <><Text style={ui.muted}>{versionTimestampLabel(data.currentUpdatedAt, data.capturedAt)}</Text><Text style={s.strong}>{data.project.title}</Text><Text style={s.value}>{data.project.description}</Text><ProjectDossier embedded project={data.project} onLinkError={setLinkError} />{data.project.members?.length ? <HubPanel compact title="Thành viên" icon="people">{data.project.members.map(member => <Text key={member.userId} style={s.value}>{member.fullName || member.nickname || member.userId}{member.role ? ` · ${member.role}` : ''}</Text>)}</HubPanel> : null}{!!linkError && <Text style={ui.error}>{linkError}</Text>}</> : <>
        <Text style={s.strong}>{data.previousVersion == null ? 'Phiên bản đầu tiên' : `So sánh ${versionLabel(data.previousVersion)} → ${versionLabel(version)}`}</Text>
        <View style={{ flexDirection: compact ? 'column' : 'row', gap: 10 }}>
          {data.previousVersion != null && <View style={[s.diff, { backgroundColor: '#FFF5F5' }]}><Text style={[s.strong, { color: '#B91C1C' }]}>Trước · {versionLabel(data.previousVersion)}</Text><Text style={ui.muted}>{versionTimestampLabel(data.previousUpdatedAt, data.previousCapturedAt)}</Text></View>}
          <View style={[s.diff, { backgroundColor: '#ECFDF3' }]}><Text style={[s.strong, { color: '#166534' }]}>{data.previousVersion == null ? 'Phiên bản' : 'Sau ·'} {versionLabel(version)}</Text><Text style={ui.muted}>{versionTimestampLabel(data.currentUpdatedAt, data.capturedAt)}</Text></View>
        </View>
        {data.previousVersion != null && data.comparisonAvailable === false && <Text style={ui.muted}>Không còn bản chụp phiên bản trước nên không thể đối chiếu thay đổi. Bạn vẫn có thể xem nội dung phiên bản này.</Text>}
        {data.comparisonAvailable !== false && !data.changes.length && <Text style={ui.muted}>{data.previousVersion == null ? 'Chưa có phiên bản trước để so sánh.' : 'Không phát hiện khác biệt trong các trường được so sánh.'}</Text>}
        {data.comparisonAvailable !== false && data.previousVersion != null && <Text style={ui.muted}>{data.changes.length} trường thay đổi</Text>}
        {data.comparisonAvailable !== false && data.previousVersion != null && data.changes.map((change, index) => <View key={index} style={s.change}><Text style={s.strong}>{fields[change.field] ?? change.field}</Text><View style={{ flexDirection: compact ? 'column' : 'row', gap: 10 }}>
          <View style={[s.diff, { backgroundColor: '#FFF5F5' }]}><Text style={[s.caption, { color: '#B91C1C' }]}>Trước</Text><DataValue value={change.before} names={names} />{Array.isArray(change.before) && Array.isArray(change.after) && change.before.filter(item => !(change.after as JsonValue[]).includes(item)).length > 0 && change.before.every(item => typeof item === 'string') && <Text style={{ color: '#B91C1C', fontSize: 12 }}>Đã bỏ: {change.before.filter(item => !(change.after as JsonValue[]).includes(item)).join(', ')}</Text>}</View>
          <View style={[s.diff, { backgroundColor: '#ECFDF3' }]}><Text style={[s.caption, { color: '#166534' }]}>Sau</Text><DataValue value={change.after} names={names} />{Array.isArray(change.before) && Array.isArray(change.after) && change.after.every(item => typeof item === 'string') && change.after.some(item => !(change.before as JsonValue[]).includes(item)) && <Text style={{ color: '#166534', fontSize: 12 }}>Đã thêm: {change.after.filter(item => !(change.before as JsonValue[]).includes(item)).join(', ')}</Text>}</View>
        </View></View>)}</>}
    </View>}
  </HubModal>;
}
function Attempts({ projectId, version, onClose }: { projectId: string; version: number | null; onClose: () => void }) {
  const [page, setPage] = useState(1), [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<VerificationPage | null>(null), [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController(); setData(null); setError('');
    projectVerificationService.history(projectId, page, controller.signal).then(value => { if (!controller.signal.aborted) setData(value); }).catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)); });
    return () => controller.abort();
  }, [projectId, page, attempt]);
  const rows = data?.verifications.filter(item => (item.projectVersion ?? null) === version) ?? [];
  return <HubModal title={version == null ? 'Hồ sơ chưa xác định phiên bản' : `Các lần thẩm định ${versionLabel(version)}`} onClose={onClose} icon="document" compact>
    <View style={s.stack}>
      {!data && !error && <ActivityIndicator color={c.primary} />}
      {!!error && <><Text style={ui.error}>{error}</Text><HubAction compact title="Thử lại" onPress={() => setAttempt(n => n + 1)} /></>}
      {data && <>{!rows.length && <Text style={ui.muted}>Không có hồ sơ của phiên bản này trên trang hiện tại.</Text>}{rows.map(item => <View key={item.id} style={s.change}><Text style={s.strong}>{['Chờ thẩm định', 'Đạt thẩm định', 'Không đạt thẩm định', 'Đã hủy'][item.status]}</Text><Text style={ui.muted}>{formatVerificationDate(item.submittedAt ?? item.createdAt) ?? 'Chưa có ngày gửi'}</Text><HubAction compact title="Xem hồ sơ" onPress={() => router.push({ pathname: '/group/verification-dossier/[id]', params: { id: item.id } })} /></View>)}<Pager page={page} pages={data.totalPages} onChange={setPage} /></>}
    </View>
  </HubModal>;
}
export function ProjectVersionHistoryPanel({ projectId, canViewVerificationDossier = false }: { projectId: string; canViewVerificationDossier?: boolean }) {
  const [page, setPage] = useState(1), [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<ProjectVersionHistory | null>(null), [error, setError] = useState('');
  const [selection, setSelection] = useState<number | null>(null), [attempts, setAttempts] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController(); setData(null); setError('');
    projectHubService.versions(projectId, page, 20, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      if (value.projectId !== projectId || !Array.isArray(value.items) || !versionLabel(value.currentVersion)) throw new Error('Invalid response');
      setData(value);
    }).catch(cause => { if (!controller.signal.aborted) setError(errorText(cause)); });
    return () => controller.abort();
  }, [projectId, page, attempt]);
  return <HubPanel title="Lịch sử phiên bản" icon="layers">
    {!data && !error && <ActivityIndicator color={c.primary} />}
    {!!error && <><Text style={ui.error}>{error}</Text><HubAction compact title="Thử lại" onPress={() => setAttempt(n => n + 1)} /></>}
    {data && <>
      <View style={s.summary}><View style={s.stack}><Text style={s.caption}>Phiên bản hiện tại</Text><Text style={s.number}>{versionLabel(data.currentVersion) ?? '—'}</Text></View><View style={s.stack}><Text style={s.caption}>Tổng số phiên bản</Text><Text style={s.number}>{data.totalVersions}</Text></View></View>
      {!!data.latestVerifiedVersion && <Text style={ui.muted}>Phiên bản đạt thẩm định gần nhất: {versionLabel(data.latestVerifiedVersion)}. Kết quả chỉ áp dụng cho phiên bản đó.</Text>}
      {!data.items.length && <Text style={ui.muted}>Chưa có lịch sử phiên bản.</Text>}
      {data.items.map(item => <View key={item.version} style={s.change}>
        <View style={s.row}><ProjectVersionBadge version={item.version} />{item.isCurrent && <Text style={s.caption}>Hiện tại</Text>}<View style={{ flex: 1 }} /><Status status={item.verificationStatus} /></View>
        {!!item.snapshotCapturedAt && <Text style={ui.muted}>Ngày lưu: {formatVerificationDate(item.snapshotCapturedAt)}</Text>}
        <View style={s.row}>{typeof item.totalScore === 'number' && ['Verified', 'Failed'].includes(item.verificationStatus) && <Text style={s.strong}>{item.totalScore.toLocaleString('vi-VN')}/100 điểm</Text>}<Text style={ui.muted}>{item.verificationCount} lần thẩm định</Text></View>
        {!!(item.verifiedAt || item.finalizedAt) && <Text style={ui.muted}>{item.verificationStatus === 'Verified' && item.verifiedAt ? 'Ngày đạt: ' : 'Hoàn tất: '}{formatVerificationDate(item.verificationStatus === 'Verified' ? item.verifiedAt ?? item.finalizedAt : item.finalizedAt)}</Text>}
        {item.projectVersionId === null && <Text style={ui.muted}>{item.isCurrent ? 'Chưa có bản chụp — có thể xem thông tin hiện tại.' : 'Không có bản chụp lịch sử.'}</Text>}
        <View style={s.row}><HubAction compact title="Xem phiên bản" icon="layers" disabled={!versionLabel(item.version) || (item.projectVersionId === null && !item.isCurrent)} onPress={() => router.push({ pathname: '/group/[id]/versions/[version]', params: { id: projectId, version: String(item.version), ...(item.projectVersionId ? { versionId: item.projectVersionId } : {}) } } as never)} />{(item.projectVersionId !== null || item.isCurrent) && <HubAction compact title={item.version > 1 ? "Xem thay đổi" : "Thông tin phiên bản"} onPress={() => setSelection(item.version)} />}
          {canViewVerificationDossier && !!item.verificationId && <HubAction compact title="Xem hồ sơ" icon="document" onPress={() => router.push({ pathname: '/group/verification-dossier/[id]', params: { id: item.verificationId! } })} />}
          {canViewVerificationDossier && item.verificationCount > 1 && <HubAction compact title="Các lần thẩm định" variant="quiet" onPress={() => setAttempts(item.version)} />}</View>
      </View>)}
      <Pager page={page} pages={Math.ceil(data.totalVersions / data.pageSize)} onChange={setPage} />
      {canViewVerificationDossier && data.legacyVerificationCount > 0 && <View style={s.change}><Text style={ui.muted}>Có {data.legacyVerificationCount} hồ sơ cũ chưa xác định phiên bản.</Text><HubAction compact title="Xem hồ sơ cũ" onPress={() => setAttempts(null)} /></View>}
    </>}
    {selection !== null && <Comparison key={selection} projectId={projectId} version={selection} onClose={() => setSelection(null)} />}
    {canViewVerificationDossier && attempts !== undefined && <Attempts key={String(attempts)} projectId={projectId} version={attempts} onClose={() => setAttempts(undefined)} />}
  </HubPanel>;
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  stack: { gap: 8 }, summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 32, padding: 15, borderRadius: 10, backgroundColor: c.blueWash },
  number: { fontSize: 23, color: c.ink, fontWeight: '700' },
  strong: { color: c.ink, fontWeight: '700', fontSize: 14 }, caption: { color: c.textSecondary, fontSize: 12, fontWeight: '600' },
  status: { padding: 6, borderRadius: 6, fontSize: 12, fontWeight: '600' },
  change: { borderWidth: 1, borderColor: c.line, borderRadius: 10, padding: 14, gap: 10 },
  diff: { flex: 1, minWidth: 0, borderRadius: 8, padding: 12, gap: 8 }, value: { color: c.ink, fontSize: 13, lineHeight: 20 },
  object: { borderWidth: 1, borderColor: c.line, padding: 8, gap: 8, borderRadius: 6 },
});


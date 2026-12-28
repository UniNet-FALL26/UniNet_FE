import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { colors } from '@/constants/colors';
import { portfolioService } from '@/services/portfolio.service';
import { projectHubService } from '@/services/project-hub.service';
import { ApiError } from '@/services/api';
import type { PortfolioProject } from '@/types/portfolio';
import type { ProjectVersionView, ProjectVersionHistory, ProjectVersionItem } from '@/types/project-hub';
import { portfolioFromSnapshot, versionLabel, versionSelection, versionStatusLabels } from '@/utils/project-versions';
import { formatVerificationDate, PortfolioProjectAssessor, PortfolioProjectScore, PortfolioProjectVerificationBadge, PortfolioProjectVerifiedDate } from './PortfolioProjectDetails';
import { HubAction, HubIcon, HubModal, ProjectCover } from '@/components/projects/hub/ProjectHubUI';

type Props = {
  projects: PortfolioProject[]; limit: number; profileId?: string; visible?: boolean; refresh?: number; notice?: string;
  onApply: (projects: PortfolioProject[]) => void;
  onCreate: (projects: PortfolioProject[]) => void;
  onClose: () => void;
};
function failure(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 403) return 'Bạn không có quyền xem phiên bản dự án này.';
    if (cause.code === 'PROJECT_VERSION_NOT_FOUND') return 'Không tìm thấy snapshot của phiên bản này trên hệ thống. Vui lòng chọn phiên bản khác hoặc thử lại.';
    if (cause.status === 404) return 'API không tìm thấy phiên bản (404). Vui lòng kiểm tra kết nối Backend hoặc thử lại.';
  }
  return 'Không tải được dữ liệu phiên bản. Vui lòng thử lại.';
}

function VersionPicker({ project, saved, profileId, onBack, onSelect, onClose }: {
  project: PortfolioProject; saved?: PortfolioProject; profileId?: string;
  onBack: () => void; onSelect: (p: PortfolioProject) => void; onClose: () => void;
}) {
  const projectId = project.projectId!;
  const [page, setPage] = useState(1), [retry, setRetry] = useState(0), [detailRetry, setDetailRetry] = useState(0);
  const [history, setHistory] = useState<ProjectVersionHistory | null>(null);
  const [selection, setSelection] = useState<{ version: number; id: string | null } | null>(() => saved?.version && versionLabel(saved.version) ? { version: saved.version, id: saved.projectVersionId ?? null } : null);
  const [contribution, setContribution] = useState(saved?.personalContribution ?? '');
  const [featured, setFeatured] = useState(saved?.featured ?? false);
  const [detail, setDetail] = useState<ProjectVersionView | null>(null);
  const [historyError, setHistoryError] = useState(''), [detailError, setDetailError] = useState('');
  const wide = useWindowDimensions().width >= 700;
  useEffect(() => {
    const controller = new AbortController();
    setHistory(null); setHistoryError('');
    projectHubService.versions(projectId, page, 20, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      if (value.projectId !== projectId || !Array.isArray(value.items)) throw Error('Invalid history');
      setHistory(value);
      if (!saved) setSelection(current => {
        const item = value.items.find(v => v.isCurrent && versionLabel(v.version));
        return current ?? (item ? versionSelection(item) : null);
      });
      else setSelection(current => {
        if (!current || current.id) return current;
        const item = value.items.find(v => v.version === current.version);
        return item?.projectVersionId ? { version: item.version, id: item.projectVersionId } : current;
      });
    }).catch(cause => { if (!controller.signal.aborted) setHistoryError(failure(cause)); });
    return () => controller.abort();
  }, [projectId, page, retry, saved]);
  const selectedNumber = selection?.version;
  const selectedId = selection?.id;
  const historyReady = history !== null;
  const row = history?.items.find(item => item.version === selectedNumber);
  useEffect(() => {
    const controller = new AbortController();
    setDetail(null); setDetailError('');
    // History may materialize the current snapshot; wait for it before fetching details.
    if (historyReady && selectedNumber) projectHubService.versionView(projectId, selectedNumber, selectedId, controller.signal, row).then(value => {
      if (controller.signal.aborted) return;
      setDetail(value);
    }).catch(cause => { if (!controller.signal.aborted) setDetailError(failure(cause)); });
    return () => controller.abort();
  }, [projectId, selectedNumber, selectedId, detailRetry, historyReady, row]);
  const preview = detail && selection && detail.projectId === projectId && detail.version === selection.version && (!selection.id || selection.id === detail.projectVersionId) && (!row?.projectVersionId || row.projectVersionId === detail.projectVersionId) ? { ...portfolioFromSnapshot(detail, profileId, saved), personalContribution: contribution, featured } : null;
  const select = (row: ProjectVersionItem) => { const next = versionSelection(row); if (next) setSelection(next); };

  return <HubModal title={saved ? 'Đổi phiên bản dự án' : 'Chọn phiên bản dự án'} subtitle={project.title} icon="layers" maxWidth={900} compact onClose={onClose}
    footer={<View style={s.footer}><HubAction compact title="Quay lại" onPress={onBack} /><View style={s.actions}><HubAction compact title="Hủy" onPress={onClose} /><HubAction compact title={saved ? 'Áp dụng phiên bản' : 'Thêm vào CV'} variant="primary" disabled={!preview || !history || !!historyError} onPress={() => { if (preview && history) onSelect(preview); }} /></View></View>}>
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16 }}>
      <View style={{ flex: 1, gap: 10, minWidth: 0 }}>
        {!history && !historyError && <ActivityIndicator color={colors.primary} />}
        {!!historyError && <><Text style={s.error}>{historyError}</Text><HubAction compact title="Thử lại" onPress={() => setRetry(n => n + 1)} /></>}
        {history && <>
          <Text style={s.hint}>Phiên bản hiện tại: {versionLabel(history.currentVersion)}</Text>
          {!history.items.length && <Text style={s.hint}>Chưa có phiên bản nào có thể chọn.</Text>}
          {history.items.map(row => {
            const selectable = !!versionSelection(row) && (row.projectVersionId !== null || row.isCurrent);
            const checked = row.version === selectedNumber && (!selectedId || !row.projectVersionId || selectedId === row.projectVersionId);
            const statusColor = row.verificationStatus === 'Verified' ? '#166534' : row.verificationStatus === 'Failed' ? '#B91C1C' : row.verificationStatus === 'Pending' ? '#9A6700' : colors.textSecondary;
            return <Pressable key={row.version} accessibilityRole="radio" accessibilityState={{ checked, disabled: !selectable }} disabled={!selectable} onPress={() => select(row)} style={[s.card, { padding: 12, gap: 5 }, checked && s.selected, !selectable && { opacity: .6 }]}>
              <Text style={s.title}>{checked ? '●' : '○'} Phiên bản {row.version}.0 {row.isCurrent ? ' · Hiện tại' : ''}{saved?.version === row.version ? ' · Đang dùng trên CV' : ''}</Text>
              <Text style={{ color: statusColor, fontWeight: '600' }}>{versionStatusLabels[row.verificationStatus] ?? 'Không có thông tin'}</Text>
              {row.verificationStatus === 'Verified' && row.totalScore != null && <Text style={s.hint}>{row.totalScore}/100</Text>}
              {row.verificationStatus === 'Verified' && !!formatVerificationDate(row.verifiedAt ?? row.finalizedAt) && <Text style={s.hint}>Ngày đạt: {formatVerificationDate(row.verifiedAt ?? row.finalizedAt)}</Text>}
              {!selectable && <Text style={s.hint}>Phiên bản không có bản chụp khả dụng</Text>}
            </Pressable>;
          })}
          {history.totalVersions > history.pageSize && <View style={s.footer}><HubAction compact title="Trang trước" disabled={page <= 1} onPress={() => setPage(n => n - 1)} /><Text style={s.hint}>{page}/{Math.ceil(history.totalVersions / history.pageSize)}</Text><HubAction compact title="Trang sau" disabled={page >= Math.ceil(history.totalVersions / history.pageSize)} onPress={() => setPage(n => n + 1)} /></View>}
        </>}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 10 }}>
        <Text style={s.title}>Xem trước trên CV</Text>
        {!!detailError && <><Text style={s.error}>{detailError}</Text><HubAction compact title="Thử lại" onPress={() => setDetailRetry(n => n + 1)} /></>}
        {!!selection && !detail && !detailError && <ActivityIndicator color={colors.primary} />}
        {!!detail && !preview && <Text style={s.error}>Dữ liệu phiên bản không khớp với lịch sử. Vui lòng chọn phiên bản khác.</Text>}
        {!selection && <Text style={s.hint}>Chọn một phiên bản có dữ liệu để xem trước.</Text>}
        {preview && <View style={[s.card, { padding: 12, gap: 8 }]}>
          {detail?.projectVersionId === null && <Text style={s.hint}>Phiên bản hiện tại chưa có bản chụp. Hệ thống sẽ lưu phiên bản khi áp dụng vào CV.</Text>}
          <ProjectCover url={preview.coverUrl ?? null} title={preview.title} height={150} hideTitle />
          <Text style={s.title}>{preview.title}</Text>
          <Text style={s.hint}>Phiên bản {preview.version}.0{preview.currentVersion !== preview.version ? ' · Hiện tại: ' + preview.currentVersion + '.0' : ''}</Text>
          {!!preview.role && <Text style={s.hint}>Vai trò: {preview.role}</Text>}
          {!!formatVerificationDate(preview.completedAt) && <Text style={s.hint}>Hoàn thành: {formatVerificationDate(preview.completedAt)}</Text>}
          {!!preview.description && <Text style={s.hint}>{preview.description}</Text>}
          <View style={s.tags}>{preview.technologies.map((tech, i) => <Text key={i} style={s.tag}>{tech}</Text>)}</View>
          <Text style={s.title}>Đóng góp cá nhân</Text><TextInput accessibilityLabel="Đóng góp cá nhân" multiline value={contribution} onChangeText={setContribution} style={[s.card, { padding: 10, minHeight: 60, color: colors.textPrimary }]} placeholder="Mô tả đóng góp của bạn" />
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: featured }} onPress={() => setFeatured(v => !v)}><Text style={s.title}>{featured ? '☑' : '☐'} Dự án nổi bật</Text></Pressable>
          <PortfolioProjectVerificationBadge project={preview} /><PortfolioProjectScore project={preview} /><PortfolioProjectVerifiedDate project={preview} /><PortfolioProjectAssessor project={preview} />
        </View>}
      </View>
    </View>
  </HubModal>;
}

export function ProfileProjectPicker({ projects, limit, profileId, visible = true, refresh = 0, notice, onApply, onCreate, onClose }: Props) {
  const [draft, setDraft] = useState(projects);
  const [previousProjects, setPreviousProjects] = useState(projects);
  const [options, setOptions] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState(''), [open, setOpen] = useState<PortfolioProject | null>(null);
  const { width } = useWindowDimensions();
  if (previousProjects !== projects) { setPreviousProjects(projects); setDraft(projects); }
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    setLoading(true); setError(''); setOptions([]);
    portfolioService.getEligibleProjects(controller.signal).then(eligible => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(eligible)) throw Error('Invalid eligible projects');
      const unique = new Map<string, PortfolioProject>();
      for (const project of eligible) {
        const projectId = project.projectId ?? project.id;
        if (projectId) unique.set(projectId, { ...project, projectId, technologies: project.technologies ?? [], featured: false });
      }
      setOptions([...unique.values()]);
    }).catch(() => { if (!controller.signal.aborted) setError('Không tải được danh sách dự án. Vui lòng thử lại.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt, refresh, visible]);
  if (!visible) return null;
  if (open) return <VersionPicker key={open.projectId} project={open} saved={draft.find(p => p.projectId === open.projectId)} profileId={profileId} onBack={() => setOpen(null)} onClose={onClose} onSelect={next => {
    setDraft(current => current.some(p => p.projectId === next.projectId) ? current.map(p => p.projectId === next.projectId ? next : p) : current.length < limit ? [...current, next] : current);
    setOpen(null);
  }} />;
  const list = [...options, ...draft.filter(p => !p.projectId || !options.some(o => o.projectId === p.projectId))].filter(p => p.title.toLocaleLowerCase('vi-VN').includes(query.trim().toLocaleLowerCase('vi-VN')));
  return <HubModal title="Thêm dự án vào CV" subtitle="Chọn dự án đã hoàn thành, sau đó chọn phiên bản muốn sử dụng." icon="layers" maxWidth={800} compact onClose={onClose}
    footer={<View style={s.footer}><Text style={s.hint}>Đã chọn: {draft.length} dự án</Text><View style={s.actions}><HubAction compact title="Hủy" onPress={onClose} /><HubAction compact title="Áp dụng vào CV" icon="check" variant="primary" onPress={() => onApply(draft)} /></View></View>}>
    <View testID="profile-project-picker" style={{ gap: 12 }}>
      {!!notice && <Text style={s.hint}>{notice}</Text>}
      <TextInput accessibilityLabel="Tìm dự án" placeholder="Tìm theo tên dự án" value={query} onChangeText={setQuery} style={[s.card, { padding: 12, color: colors.textPrimary }]} />
      {loading && <ActivityIndicator color={colors.primary} />}
      {!!error && <><Text style={s.error}>{error}</Text><HubAction compact title="Thử lại" onPress={() => setAttempt(n => n + 1)} /></>}
      {!loading && !error && !list.length && <Text style={s.hint}>{query ? 'Không tìm thấy dự án phù hợp.' : 'Bạn chưa có dự án đã hoàn thành đủ điều kiện thêm vào CV.'}</Text>}
      {!loading && !error && list.map((project, index) => {
        const saved = draft.find(p => project.projectId ? p.projectId === project.projectId : p === project);
        const unavailable = !project.projectId || !options.some(o => o.projectId === project.projectId);
        return <View key={project.projectId ?? 'manual-' + index} style={[s.card, saved && s.selected, { padding: 10, gap: 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ProjectCover url={project.coverUrl ?? null} title={project.title} height={64} hideTitle style={{ width: width < 400 ? 68 : 90, borderRadius: 7 }} />
            <View style={{ flex: 1, gap: 4 }}><Text style={s.title}>{project.title}</Text>
              {!!project.role && <Text style={s.hint}>{project.role}</Text>}
              {!!project.version && <Text style={s.hint}>Hiện tại: {versionLabel(project.currentVersion ?? project.version)}</Text>}
              {!!formatVerificationDate(project.completedAt) && <Text style={s.hint}>Hoàn thành: {formatVerificationDate(project.completedAt)}</Text>}
              {saved && <Text style={{ color: colors.primary, fontWeight: '600' }}>Đã thêm {saved.version ? '· ' + versionLabel(saved.version) : ''}</Text>}
            </View>
          </View>
          <View style={s.actions}>
            {!unavailable && <HubAction compact title={saved ? 'Đổi phiên bản' : 'Chọn phiên bản'} variant="primary" disabled={!saved && draft.length >= limit} onPress={() => setOpen(project)} />}
            {saved && <HubAction compact title="Bỏ chọn" onPress={() => setDraft(current => current.filter(p => p !== saved))} />}
          </View>
          {unavailable && project.projectId && <Text style={s.hint}>Dự án không còn đủ điều kiện chọn phiên bản mới.</Text>}
        </View>;
      })}
      {draft.length >= limit && <Text style={s.hint}>Hồ sơ đã đạt giới hạn {limit} dự án.</Text>}
      <Pressable accessibilityRole="button" onPress={() => onCreate(draft)} style={[s.card, { padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }]}><HubIcon name="plus" size={20} /><Text style={s.title}>Thêm dự án mới</Text></Pressable>
    </View>
  </HubModal>;
}
const s = StyleSheet.create({
  card: { borderWidth: 1, borderColor: '#E2E8F3', borderRadius: 9, backgroundColor: colors.surface },
  selected: { borderColor: '#75A4FF', backgroundColor: '#F0F5FF' },
  title: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 }, tag: { fontSize: 11, color: colors.primary, backgroundColor: '#E3EDFF', borderRadius: 9, padding: 5 },
  footer: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 12, lineHeight: 19, color: colors.textSecondary }, error: { color: colors.error, fontSize: 13 },
});

import { createElement, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { HubProject } from '@/types/project-hub';
import type { GitInsightsFilter, InsightGranularity, InsightRecentCommit } from '@/types/git-insights';
import { useGitInsights } from '@/hooks/useGitInsights';
import { gitInsightsService } from '@/services/git-insights.service';
import { insightLimitation, insightQuery, utcInput } from '@/utils/git-insights';
import { projectDisplayMembers } from '@/utils/project-members';
import { HubAction, HubIcon, hubColors as c } from '../hub/ProjectHubUI';

import { InsightChartCard, InsightKpi, CommitTimelineChart, ContributorBarChart, GitActivityHeatmap, RepositoryPulseDonut } from './GitInsightsCharts';
import { categoryTotal, contributorCount, metricTotal } from '@/utils/git-insights-charts';

export function ProjectGitInsightsPanel({ project, onOpenSettings }: { project: HubProject; onOpenSettings?: () => void }) {
  const [start, setStart] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [end, setEnd] = useState(''), [repositoryText, setRepositoryText] = useState('');
  const [granularity, setGranularity] = useState<InsightGranularity>('day'), [member, setMember] = useState<string>();
  const [generation, setGeneration] = useState(0), [inputError, setInputError] = useState('');
  const [panelWidth, setPanelWidth] = useState(320);
  const [filtersOpen, setFiltersOpen] = useState(false), [coverageOpen, setCoverageOpen] = useState(false);
  const [repositoriesOpen, setRepositoriesOpen] = useState(false);
  const [fullHistory, setFullHistory] = useState(false);
  const [recentCommits, setRecentCommits] = useState<InsightRecentCommit[]>([]);
  const [recentCursor, setRecentCursor] = useState<string>();
  const [recentHasMore, setRecentHasMore] = useState(false);
  const [recentLoading, setRecentLoading] = useState(true);
  const [recentError, setRecentError] = useState('');
  const recentLock = useRef(false);
  const twoColumns = panelWidth >= 830;
  const chartWidth = Math.max(180, (twoColumns ? (panelWidth - 16) / 2 : panelWidth) - 34);
  const [filter, setFilter] = useState<GitInsightsFilter>(() => ({ startDate: utcInput(start), repositoryIds: [], granularity: 'day' }));
  const state = useGitInsights(project.id, filter, generation), data = 'data' in state ? state.data : undefined;
  useEffect(() => {
    const controller = new AbortController();
    recentLock.current = false;
    setRecentCommits([]); setRecentCursor(undefined); setRecentHasMore(false); setRecentError(''); setRecentLoading(true);
    void gitInsightsService.recentCommits(project.id, undefined, controller.signal).then(page => {
      if (controller.signal.aborted) return;
      setRecentCommits(page.items); setRecentCursor(page.nextCursor ?? undefined); setRecentHasMore(page.hasMore);
    }).catch(error => {
      if (!controller.signal.aborted) setRecentError(error instanceof Error ? error.message : 'Không thể tải commit gần đây.');
    }).finally(() => { if (!controller.signal.aborted) setRecentLoading(false); });
    return () => controller.abort();
  }, [project.id]);
  async function loadMoreCommits() {
    if (!recentHasMore || !recentCursor || recentLock.current) return;
    recentLock.current = true; setRecentLoading(true); setRecentError('');
    try {
      const page = await gitInsightsService.recentCommits(project.id, recentCursor);
      setRecentCommits(current => [...current, ...page.items]);
      setRecentCursor(page.nextCursor ?? undefined); setRecentHasMore(page.hasMore);
    } catch (error) { setRecentError(error instanceof Error ? error.message : 'Không thể tải thêm commit.'); }
    finally { recentLock.current = false; setRecentLoading(false); }
  }
  const members = projectDisplayMembers(project).filter(x => x.status === 0);
  const label = (id: string) => members.find(m => m.userId === id)?.fullName ?? 'Thành viên';
  function apply() {
    try {
      const next: GitInsightsFilter = { startDate: utcInput(start), endDate: fullHistory ? undefined : end ? utcInput(end) : undefined,
        fullHistory, repositoryIds: repositoryText.split(',').map(x => x.trim()).filter(Boolean), granularity, memberId: member };
      insightQuery(next); setFilter(next); setGeneration(x => x + 1); setInputError(''); setRepositoriesOpen(false);
    } catch (error) { setInputError(error instanceof Error ? error.message : 'Bộ lọc không hợp lệ.'); }
  }
  const toggleRepository = (id: string) => {
    const ids = repositoryText.split(',').map(x => x.trim()).filter(Boolean);
    setRepositoryText(ids.includes(id) ? ids.filter(x => x !== id).join(',') : [...ids, id].join(','));
  };
  // Only a successful, unrestricted, unfiltered response establishes that no
  // repository is linked. Failed requests and restricted repositories remain distinct.
  const unlinked = !!data && data.repositories.length === 0 && data.coverage.restrictedRepositories === 0 && filter.repositoryIds.length === 0;
  if (unlinked) return <View style={s.root}>
    <View style={s.card}>
      <View style={s.headerIcon}><HubIcon name="branch" size={28} /></View>
      <Text accessibilityRole="header" style={s.title}>Dự án chưa liên kết GitHub</Text>
      <Text style={s.muted}>Hãy vào Cài đặt của dự án để liên kết repository GitHub. Sau khi repository được liên kết và đồng bộ dữ liệu, bạn có thể xem các biểu đồ Git Insights tại đây.</Text>
      {!project.isOwner && <Text style={s.muted}>Nếu bạn chưa có quyền liên kết repository, hãy nhờ trưởng nhóm hoặc người quản lý Git của dự án hỗ trợ.</Text>}
      {onOpenSettings && <HubAction title="Mở Cài đặt dự án" icon="settings" onPress={onOpenSettings} />}
      <HubAction title="Kiểm tra lại liên kết" icon="refresh" compact onPress={() => setGeneration(x => x + 1)} />
    </View>
  </View>;
  return <View style={s.root} onLayout={e => setPanelWidth(e.nativeEvent.layout.width)}>
    <View style={s.header}><View style={s.headingGroup}><View style={s.headerIcon}><HubIcon name="branch" size={28} /></View><View style={{ flex: 1 }}><Text accessibilityRole="header" style={s.title}>Git Insights</Text><Text style={s.muted}>Thống kê hoạt động GitHub của dự án — dữ liệu quan sát được, có thể chưa đầy đủ.</Text></View></View><HubAction title={filtersOpen ? 'Đóng bộ lọc' : 'Bộ lọc'} icon="settings" compact onPress={() => setFiltersOpen(!filtersOpen)} /></View>
    <View style={s.filterSummary}><Text style={s.muted}>{filter.fullHistory ? 'Toàn bộ lịch sử đã đồng bộ' : data ? `${data.repositories.length} repository · ${data.startDate.slice(0, 10)} → ${data.endDate.slice(0, 10)}` : 'Phạm vi repository được phép truy cập'} · {{day: 'Theo ngày', week: 'Theo tuần', month: 'Theo tháng'}[filter.granularity]} · UTC</Text><Text style={s.note}>Không phải điểm Contribution chính thức.</Text></View>
    {twoColumns && <View style={s.desktopFilters}>
      <View style={{ flex: 1, minWidth: 155, gap: 5 }}><Text style={s.label}>Kho mã nguồn</Text><Pressable accessibilityRole="button" accessibilityLabel="Chọn repository" accessibilityState={{ expanded: repositoriesOpen }} onPress={() => setRepositoriesOpen(!repositoriesOpen)} style={s.repositoryPicker}><HubIcon name="branch" size={16} /><Text numberOfLines={1} style={[s.label, { flex: 1 }]}>{repositoryText ? repositoryText.split(',').length === 1 ? data?.repositories.find(r => r.associationId === repositoryText)?.fullName ?? '1 repository đã chọn' : `${repositoryText.split(',').length} repository đã chọn` : 'Tất cả repository'}</Text><HubIcon name="chevron" size={14} /></Pressable></View>
      <View style={s.inlineDate}><DateFilterInput label="Từ ngày UTC" value={start} onChange={setStart} disabled={fullHistory} /></View>
      <View style={s.inlineDate}><DateFilterInput label="Đến ngày UTC (loại trừ)" value={end} onChange={setEnd} disabled={fullHistory} allowEmpty /></View>
      <Choice dense label="Toàn bộ lịch sử" selected={fullHistory} onPress={() => { const next = !fullHistory; setFullHistory(next); if (next) setGranularity('month'); }} />
      <View style={{ gap: 5 }}><Text style={s.label}>Tần suất</Text><View style={s.wrap}>{(['day', 'week', 'month'] as const).map(g => <Choice key={g} dense label={{ day: 'Ngày', week: 'Tuần', month: 'Tháng' }[g]} selected={granularity === g} onPress={() => setGranularity(g)} />)}</View></View>
      <HubAction title="Áp dụng bộ lọc" onPress={apply} busy={state.loading} compact />
    </View>}
    {twoColumns && repositoriesOpen && <View style={s.card}><Text style={s.label}>Chọn repository rồi áp dụng bộ lọc</Text><ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled><View style={s.wrap}><Choice label="Tất cả repository" selected={!repositoryText} onPress={() => setRepositoryText('')} />{data?.repositories.map(repo => <Choice key={repo.associationId} label={repo.fullName} selected={repositoryText.split(',').includes(repo.associationId)} onPress={() => toggleRepository(repo.associationId)} />)}</View></ScrollView><Text style={s.note}>Repository không xuất hiện trong danh sách có thể được chọn bằng association ID ở bộ lọc nâng cao; quyền truy cập vẫn do Backend kiểm tra.</Text></View>}
    {filtersOpen && <View style={s.card}>
      {!twoColumns && <><View style={s.wrap}>
        <View style={[s.field, { minWidth: 220 }]}><DateFilterInput label="Từ ngày UTC" value={start} onChange={setStart} disabled={fullHistory} /></View>
        <View style={[s.field, { minWidth: 220 }]}><DateFilterInput label="Đến ngày UTC (loại trừ)" value={end} onChange={setEnd} disabled={fullHistory} allowEmpty /></View>
      </View>
      <View style={s.wrap}><Choice label="Toàn bộ lịch sử đã đồng bộ" selected={fullHistory} onPress={() => { const next = !fullHistory; setFullHistory(next); if (next) setGranularity('month'); }} /></View>
      <View style={s.wrap}>{(['day', 'week', 'month'] as const).map(g => <Choice key={g} label={{ day: 'Ngày', week: 'Tuần', month: 'Tháng' }[g]} selected={granularity === g} onPress={() => setGranularity(g)} />)}</View></>}
      <Text style={s.label}>Repository associations (trống = tất cả, tối đa 100)</Text>
      <TextInput accessibilityLabel="Repository association IDs" value={repositoryText} onChangeText={setRepositoryText} placeholder="ID phân cách bằng dấu phẩy; lấy từ danh sách repository" style={s.input} />
      {!!data?.repositories.length && <View style={s.wrap}>{data.repositories.map(repo => <Choice key={repo.associationId} label={repo.fullName} selected={repositoryText.split(',').includes(repo.associationId)} onPress={() => toggleRepository(repo.associationId)} />)}</View>}
      <Text style={s.label}>Thành viên (attribution đã xác minh)</Text>
      <View style={s.wrap}><Choice label="Tất cả / ngoài dự án / chưa xác định" selected={!member} onPress={() => setMember(undefined)} />{members.map(m => <Choice key={m.userId} label={m.fullName} selected={member === m.userId} onPress={() => setMember(m.userId)} />)}</View>
      {!!inputError && <Text accessibilityRole="alert" style={s.error}>{inputError}</Text>}
      {!twoColumns && <HubAction title="Áp dụng bộ lọc" onPress={apply} busy={state.loading} />}
    </View>}
    {state.loading && <ActivityIndicator accessibilityLabel="Đang tải Git Insights" color={c.primary} />}
    {'error' in state && !!state.error && <View style={s.card}><Text accessibilityRole="alert" style={s.error}>{state.error}</Text><Text style={s.muted}>Không suy ra thống kê bằng 0 khi thiếu quyền, chưa có API hoặc vượt giới hạn đọc.</Text><HubAction title="Thử đọc lại" onPress={() => setGeneration(x => x + 1)} /></View>}
    {data && <>
      {data.repositories.length > 0 && data.coverage.restrictedRepositories === 0 && Object.values(data.metrics).length > 0 && Object.values(data.metrics).every(metric => metric?.status === 'UNAVAILABLE') && <View style={s.card}>
        <Text accessibilityRole="header" style={s.label}>Repository đã liên kết, chưa có dữ liệu để thống kê</Text>
        <Text style={s.muted}>Trong khoảng thời gian đang chọn chưa có dữ liệu Git đủ để hiển thị biểu đồ. Bạn có thể chọn khoảng thời gian khác hoặc vào Cài đặt dự án để kiểm tra trạng thái đồng bộ repository.</Text>
        {onOpenSettings && <HubAction title="Kiểm tra repository trong Cài đặt" icon="settings" compact onPress={onOpenSettings} />}
      </View>}
      <View style={s.kpiGrid}>{[
        {label: 'Commit quan sát', value: metricTotal(data.metrics.commits), icon: 'branch' as const, note: 'Dedup theo repository + SHA'},
        {label: 'Contributor quan sát', value: contributorCount(data.metrics.contributors), icon: 'people' as const, note: 'Author trong evidence được chọn'},
        {label: 'Pull request events', value: categoryTotal(data.metrics.pulse, ['pr.opened', 'pr.merged', 'pr.closed_unmerged']), icon: 'code' as const, note: 'Mở / merge / đóng chưa merge'},
        {label: 'Issue events', value: categoryTotal(data.metrics.pulse, ['issue.opened', 'issue.closed']), icon: 'info' as const, note: 'Sự kiện mở / đóng đã quan sát'},
      ].map(item => <View key={item.label} style={{ width: panelWidth >= 830 ? '23.8%' : '48.4%', flexGrow: 1 }}><InsightKpi {...item} compact={panelWidth < 600} /></View>)}</View>
      <View style={[s.chartRow, !twoColumns && s.stacked]}>
        <InsightChartCard width={chartWidth + 34} title="Biểu đồ commit" subtitle="Số commit theo thời gian · committer UTC" metric={data.metrics.commits}>{data.metrics.commits && <CommitTimelineChart key={JSON.stringify(filter)} metric={data.metrics.commits} width={chartWidth} />}</InsightChartCard>
        <InsightChartCard width={chartWidth + 34} title="Hoạt động cộng tác viên" subtitle="Authored commits · bao gồm author chưa gán thành viên" metric={data.metrics.contributors}>{data.metrics.contributors && <ContributorBarChart key={JSON.stringify(filter)} metric={data.metrics.contributors} width={chartWidth} memberLabel={label} />}</InsightChartCard>
      </View>
      <View style={[s.chartRow, !twoColumns && s.stacked, twoColumns && s.secondaryRow]}>
        <InsightChartCard width={chartWidth + 34} title="Heatmap hoạt động Git" subtitle="Commit, PR, review và issue events · ngày UTC" metric={data.metrics.heatmap}>{data.metrics.heatmap && <GitActivityHeatmap key={JSON.stringify(filter)} metric={data.metrics.heatmap} width={chartWidth} compact={panelWidth < 600} />}</InsightChartCard>
        <InsightChartCard width={chartWidth + 34} title="Repository Pulse" subtitle="Tổng quan các sự kiện được hỗ trợ trong khoảng đã chọn" metric={data.metrics.pulse}>{data.metrics.pulse && <RepositoryPulseDonut key={JSON.stringify(filter)} metric={data.metrics.pulse} width={chartWidth} />}</InsightChartCard>
      </View>
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.heading}>Commit gần đây</Text>
        {recentError && <Text accessibilityRole="alert" style={s.error}>{recentError}</Text>}
        {recentLoading && recentCommits.length === 0
          ? <ActivityIndicator accessibilityLabel="Đang tải commit gần đây" color={c.primary} />
          : recentCommits.length === 0
            ? <Text style={s.muted}>Chưa có commit kèm nội dung trong dữ liệu đã đồng bộ.</Text>
            : recentCommits.map(commit => <View key={`${commit.associationId}:${commit.sha}`} style={s.recentCommit}>
              <View style={s.recentCommitHeader}>
                <Text numberOfLines={1} style={[s.label, { flex: 1 }]}>{commit.repositoryFullName}</Text>
                <Text style={s.note}>{new Date(commit.committedAt).toLocaleString('vi-VN', { timeZone: 'UTC' })} UTC</Text>
              </View>
              <Text style={s.note}>Tác giả: {commit.authorName || (commit.authorLogin ? `@${commit.authorLogin}` : 'Chưa xác định')}{commit.authorName && commit.authorLogin ? ` · @${commit.authorLogin}` : ''}</Text>
              <Text selectable style={s.commitMessage}>{commit.message ?? 'Nội dung commit không có trong dữ liệu đã đồng bộ.'}</Text>
              <View style={s.recentCommitFooter}><Text selectable style={s.note}>SHA: {commit.sha.slice(0, 12)}</Text><HubAction compact title="Mở commit" icon="link" variant="quiet" onPress={() => void Linking.openURL(commit.htmlUrl)} /></View>
            </View>)}
        {recentHasMore && <HubAction title="Tải thêm commit" compact busy={recentLoading} disabled={recentLoading} onPress={() => void loadMoreCommits()} />}
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: coverageOpen }} onPress={() => setCoverageOpen(!coverageOpen)} style={s.coverageToggle}><HubIcon name="info" size={17} /><Text style={s.coverageLabel}>Phạm vi dữ liệu · {data.coverage.observations} observations · {data.coverage.restrictedRepositories} repository bị hạn chế quyền</Text><HubIcon name="chevron" size={16} /></Pressable>
      {coverageOpen && <View style={s.card}><Text style={s.label}>Phạm vi dữ liệu</Text><Text style={s.muted}>Đọc lúc {new Date(data.asOf).toLocaleString('vi-VN', { timeZone: 'UTC' })} · UTC · {data.coverage.observations} observations</Text>
        <Text style={s.muted}>Evidence bị loại: {data.coverage.excludedEvidence} · Repository bị hạn chế: {data.coverage.restrictedRepositories} · Scope sync chưa hoàn tất: {data.coverage.incompleteScopes}</Text>
        {data.repositories.map(r => <Text key={r.associationId} style={s.muted}>{r.fullName}: {r.lastSuccessfulSyncAt ? new Date(r.lastSuccessfulSyncAt).toLocaleString('vi-VN', { timeZone: 'UTC' }) : 'Chưa có sync thành công'}{r.stale ? ' — dữ liệu cũ/chưa đồng bộ' : ''}</Text>)}
        <Text style={s.muted}>Có thể thiếu lịch sử GitHub; dữ liệu không đủ không được coi là không có hoạt động. Heatmap đếm các event Pulse; contributor đếm commit theo author.</Text>
        {data.coverage.limitations.map(code => <Text key={code} style={s.muted}>• {insightLimitation(code)}</Text>)}
      </View>}
    </>}
  </View>;
}
function Choice({ label, selected, onPress, dense }: { label: string; selected: boolean; onPress: () => void; dense?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[s.choice, dense && { paddingHorizontal: 9 }, selected && s.selected]}><Text style={s.label}>{label}</Text></Pressable>;
}
function DateFilterInput({ label, value, onChange, disabled = false, allowEmpty = false }: {
  label: string; value: string; onChange: (value: string) => void; disabled?: boolean; allowEmpty?: boolean;
}) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const date = new Date(`${value || today}T12:00:00Z`);
  const localDate = (selected: Date) => selected.toISOString().slice(0, 10);
  const openCalendar = () => {
    if (disabled) return;
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: date, mode: 'date', onChange: (event, selected) => {
        if (event.type === 'set' && selected) onChange(localDate(selected));
      } });
      return;
    }
    setCalendarOpen(open => !open);
  };
  return <View style={{ gap: 5, width: '100%' }}>
    <Text style={s.label}>{label}</Text>
    {Platform.OS === 'web' ? createElement('input', {
      type: 'date', 'aria-label': label, value, disabled,
      style: { width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 44, padding: '8px 10px', border: `1px solid ${c.line}`, borderRadius: 8, backgroundColor: disabled ? c.canvas : '#FFFFFF', color: c.ink, fontFamily: 'inherit', fontSize: 13, colorScheme: 'light' },
      onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    }) : <View style={s.dateInputRow}>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!disabled}
        placeholder={allowEmpty ? 'Để trống: hiện tại' : 'YYYY-MM-DD'} style={[s.input, { flex: 1, minWidth: 0 }, disabled && { backgroundColor: c.canvas }]} />
      <HubAction compact title="Lịch" icon="calendar" disabled={disabled} onPress={openCalendar} />
      {Platform.OS === 'ios' && calendarOpen && <View style={s.datePicker}>
        <DateTimePicker value={date} mode="date" display="spinner" locale="vi-VN"
          onChange={(_, selected) => { if (selected) onChange(localDate(selected)); }} />
        <HubAction compact title="Xong" onPress={() => setCalendarOpen(false)} />
      </View>}
    </View>}
  </View>;
}
const s = StyleSheet.create({
  root: { gap: 14, minWidth: 0, width: '100%', paddingBottom: 80 }, title: { fontSize: 22, fontWeight: '700', color: c.ink },
  card: { borderWidth: 1, borderColor: c.line, backgroundColor: '#fff', borderRadius: 12, padding: 16, gap: 12 },
  muted: { color: c.textSecondary, lineHeight: 21, fontSize: 13 }, heading: { color: c.ink, fontSize: 17, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '500', color: c.ink }, value: { color: c.ink, fontSize: 17, fontWeight: '600' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, field: { minWidth: 190, flexGrow: 1, gap: 6 },
  input: { borderColor: c.line, borderWidth: 1, borderRadius: 8, padding: 10, color: c.ink, minHeight: 44 },
  dateInputRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, datePicker: { width: '100%', gap: 6 },
  choice: { borderWidth: 1, borderColor: c.line, borderRadius: 8, paddingHorizontal: 12, minHeight: 44, justifyContent: 'center', maxWidth: '100%' }, selected: { borderColor: c.primary, backgroundColor: '#EDF5FF' },
  error: { color: '#A62935', lineHeight: 21 }, row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  headingGroup: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 200, gap: 12 }, headerIcon: { padding: 12, borderRadius: 13, backgroundColor: '#EAF2FF' },
  filterSummary: { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: '#F3F7FE', borderRadius: 9, gap: 3 }, note: { fontSize: 11, lineHeight: 17, color: '#64748B' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, chartRow: { flexDirection: 'row', gap: 16, alignItems: 'stretch' }, stacked: { flexDirection: 'column' },
  desktopFilters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 10 }, inlineDate: { width: 144, gap: 5 }, repositoryPicker: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderWidth: 1, borderColor: c.line, borderRadius: 8, paddingHorizontal: 10, gap: 7, backgroundColor: '#FFFFFF' }, secondaryRow: { alignItems: 'flex-start' },
  coverageToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 12, borderRadius: 9, backgroundColor: '#F0F5FC' }, coverageLabel: { color: '#526581', fontSize: 12, lineHeight: 18, flex: 1 },
  recentCommit: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12, gap: 7 }, recentCommitHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, recentCommitFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, commitMessage: { color: c.ink, fontSize: 13, lineHeight: 20 },
});

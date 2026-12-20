import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DetailNavigation } from '@/components/navigation/DetailNavigation';
import { ProjectDossier, VerificationReportContent, VerificationScores } from '@/components/assessor/AssignmentDetailContent';
import { projectHubService, type PartnerVerifiedVersion } from '@/services/project-hub.service';
import { projectService } from '@/services/project.service';
import { ApiError } from '@/services/api';
import type { AssessorProject } from '@/services/assessor.service';
import type { HubDetails, HubFile, HubProject } from '@/types/project-hub';
import { useAuthStore } from '@/store/auth.store';
import { verificationDate } from '@/utils/verification-date';
import { ProjectDocumentsPanel } from './ProjectDocumentsPanel';
import { ProjectMediaPanel } from './ProjectMediaPanel';
import { HubAction, HubPanel, HubStatus, ProjectCover, hubColors as c, ui } from './ProjectHubUI';
import { messageOf, safeUrl } from './ProjectHubFields';

function publicDetails(details?: Partial<HubDetails> | null): HubDetails {
  const normalize = (files: HubFile[] = []) => files.filter(file => safeUrl(file.url)).map(file => {
    let name = file.name?.trim();
    if (!name) {
      try { name = decodeURIComponent(new URL(file.url).pathname.split('/').pop() || 'Tệp đính kèm'); }
      catch { name = 'Tệp đính kèm'; }
    }
    return { ...file, name };
  });
  return {
    description: details?.description ?? null, features: details?.features ?? [], results: details?.results ?? {},
    documents: normalize(details?.documents), media: normalize(details?.media), links: details?.links ?? [],
    startDate: details?.startDate ?? null, actualEndDate: details?.actualEndDate ?? null, completedAt: details?.completedAt ?? null,
  };
}
function liveProject(project: HubProject): AssessorProject {
  return {
    id: project.id, title: project.title, description: project.description, projectField: '', status: project.status,
    leaderId: project.creator?.id ?? null, leader: project.creator ? { userId: project.creator.id, fullName: project.creator.fullName, avatarUrl: project.creator.avatarUrl, nickname: null } : null, logoUrl: project.logoUrl, technologies: project.technologies,
    specialization: project.specialization, details: project.details,
    members: project.members?.filter(m => m.status === 0).map(m => ({ ...m, nickname: null })),
  };
}

export function PartnerProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account } = useAuthStore();
  const [tab, setTab] = useState<'current' | 'verified'>('current');
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [project, setProject] = useState<AssessorProject | null>(null);
  const [version, setVersion] = useState<PartnerVerifiedVersion | null>(null);
  const [versionLoading, setVersionLoading] = useState(true), [versionError, setVersionError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController(), signal = controller.signal;
    setProject(null); setVersion(null); setError(''); setVersionError(''); setNotice('');
    setLoading(true); setVersionLoading(true);
    async function load() {
      try {
        const hub = await projectHubService.partnerGet(id, signal);
        if (signal.aborted) return;
        if (hub.id?.toLowerCase() !== id.toLowerCase() || hub.visibility !== 1 || ![0, 1, 2].includes(hub.status)) throw new Error('Không tìm thấy dự án công khai.');
        setProject(liveProject(hub)); setLoading(false);
        // Legacy details are supplemental only, never a fallback for a forbidden/private hub.
        void projectService.getProjectById(id, signal, false).then(legacy => {
          if (!signal.aborted && legacy.visibility === 1 && [0, 1, 2].includes(legacy.status) && legacy.externalDetails) {
            setProject(current => current ? { ...current, externalDetails: legacy.externalDetails, technologies: current.technologies?.length ? current.technologies : legacy.skills.map(s => s.skillName) } : current);
          }
        }).catch(() => {});
        try {
          const result = await projectHubService.partnerVerifiedVersion(id, signal);
          if (signal.aborted) return;
          if (result.project?.id?.toLowerCase() !== id.toLowerCase() || result.result?.status !== 1 || !result.result.finalizedAt) {
            setVersionError('Chưa có phiên bản thẩm định đã xác nhận.');
          } else setVersion(result);
        } catch (cause) {
          if (signal.aborted) return;
          if (cause instanceof ApiError && cause.status === 404 && cause.code === 'VERIFIED_VERSION_NOT_AVAILABLE') return;
          setVersionError(messageOf(cause));
          if (cause instanceof ApiError && ([401, 403].includes(cause.status ?? 0) || cause.code === 'PROJECT_NOT_FOUND')) { setProject(null); setError('Dự án không còn khả dụng.'); }
        } finally { if (!signal.aborted) setVersionLoading(false); }
      } catch (cause) {
        if (!signal.aborted) { setError(messageOf(cause)); setLoading(false); setVersionLoading(false); }
      }
    }
    if (id && account?.role === 1) void load();
    else { setError('Không tìm thấy dự án.'); setLoading(false); setVersionLoading(false); }
    return () => controller.abort();
  }, [id, account?.id, account?.role, attempt]));
  const selected = tab === 'current' ? project : version?.project;
  const details = publicDetails(selected?.details);
  const resources = { details, isOwner: false, isMember: false };
  const readOnly = { busy: false, error: '', onAdd: () => {}, onUpdate: async () => {} };
  return <View style={styles.screen}>
    <DetailNavigation title={project?.title ?? 'Chi tiết dự án'} crumbs={[{ label: project?.title ?? 'Chi tiết dự án' }]} fallback="/(company)/profile" />
    <ScrollView contentContainerStyle={styles.page}>
      {loading ? <ActivityIndicator color={c.primary} /> : error || !project ? <HubPanel title="Không thể xem dự án"><Text style={ui.error}>{error}</Text><HubAction compact title="Thử lại" onPress={() => setAttempt(v => v + 1)} /></HubPanel> : <>
        <View style={styles.tabs}>{(['current', 'verified'] as const).map(key => <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: key === tab }} onPress={() => { setTab(key); setNotice(''); }} style={[styles.tab, key === tab && styles.activeTab]}><Text style={{ color: key === tab ? c.primary : c.textSecondary, fontWeight: '600' }}>{key === 'current' ? 'Thông tin dự án' : 'Phiên bản đã thẩm định'}</Text></Pressable>)}</View>
        {tab === 'current' ? <Text style={ui.muted}>Thông tin hiện tại của dự án. Nội dung có thể đã thay đổi sau thẩm định.</Text> : versionLoading ? <ActivityIndicator color={c.primary} /> : versionError ? <HubPanel><Text style={ui.error}>{versionError}</Text><HubAction compact title="Thử lại" onPress={() => setAttempt(v => v + 1)} /></HubPanel> : !version ? <HubPanel><Text style={ui.muted}>Chưa có phiên bản dự án đạt thẩm định.</Text></HubPanel> : <HubPanel title="Đạt thẩm định" icon="check">
          <Text style={ui.muted}>Phiên bản được lưu lúc: {verificationDate(version.capturedAt)} · Hoàn tất: {verificationDate(version.result?.finalizedAt)}</Text>
          <Text style={ui.muted}>Nội dung dưới đây là phiên bản đã thẩm định, không phải dữ liệu dự án hiện tại.</Text>
          <VerificationScores reports={version.result?.reports ?? []} />
        </HubPanel>}
        {selected && <View key={tab} style={styles.content}>
          <HubPanel><ProjectCover url={selected.logoUrl && safeUrl(selected.logoUrl) ? selected.logoUrl : null} title={selected.title} />
            <Text style={styles.title}>{selected.title}</Text><HubStatus status={selected.status} />
            {!!selected.leader?.fullName && <Text style={ui.muted}>Chủ dự án: {selected.leader.fullName}</Text>}
            {!!selected.specialization?.name && <Text style={ui.muted}>Chuyên ngành: {selected.specialization.name}</Text>}
            <Text selectable style={styles.body}>{selected.description}</Text>
          </HubPanel>
          {!!notice && <Text accessibilityRole="alert" style={ui.error}>{notice}</Text>}
          <ProjectDossier project={{ ...selected, details, recruitment: null }} hideResources onLinkError={setNotice} />
          <ProjectDocumentsPanel project={resources} {...readOnly} />
          <ProjectMediaPanel project={resources} {...readOnly} />
          {selected.externalDetails && <HubPanel title="Thông tin thực hiện" icon="info">
            {!!selected.externalDetails.startDate && <Text style={styles.body}>Bắt đầu: {selected.externalDetails.startDate}</Text>}
            {!!selected.externalDetails.endDate && <Text style={styles.body}>Kết thúc: {selected.externalDetails.endDate}</Text>}
            {!!selected.externalDetails.submitterRole && <Text style={styles.body}>Vai trò người nộp: {selected.externalDetails.submitterRole}</Text>}
            {!!selected.externalDetails.submitterContribution && <Text style={styles.body}>{selected.externalDetails.submitterContribution}</Text>}
            {selected.externalDetails.members?.map((m, i) => <Text key={i} style={styles.body}>{m.name}{m.role ? ` · ${m.role}` : ''}</Text>)}
          </HubPanel>}
          {!!selected.members?.length && <HubPanel title="Thành viên" icon="people">{selected.members.filter(m => m.status === 0).map(m => <View key={m.userId}><Text style={styles.body}>{m.fullName || m.nickname || 'Thành viên'}</Text><Text style={ui.muted}>{m.role}</Text></View>)}</HubPanel>}
          {tab === 'verified' && version?.result?.reports.map(report => <VerificationReportContent key={report.id} report={report} hideScore />)}
        </View>}
      </>}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.canvas },
  page: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: 16, gap: 14 },
  content: { gap: 14 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderBottomWidth: 1, borderColor: c.line },
  tab: { padding: 12, borderBottomWidth: 2, borderColor: 'transparent' },
  activeTab: { borderColor: c.primary },
  title: { color: c.ink, fontSize: 24, fontWeight: '700' },
  body: { color: c.ink, lineHeight: 22, fontSize: 14 },
});

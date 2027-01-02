import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { projectHubService } from '@/services/project-hub.service';
import { ApiError } from '@/services/api';
import { DetailNavigation } from '@/components/navigation/DetailNavigation';
import { ProjectDossier } from '@/components/assessor/AssignmentDetailContent';
import { HubAction, HubPanel, ProjectCover, hubColors as c, ui } from '@/components/projects/hub/ProjectHubUI';
import { ProjectVersionBadge } from '@/components/projects/hub/ProjectVersionBadge';
import { PortfolioProjectAssessor, PortfolioProjectScore, PortfolioProjectVerificationBadge, PortfolioProjectVerifiedDate } from '@/components/profile/PortfolioProjectDetails';
import { useAssessorProfileLink } from '@/hooks/useAssessorProfileLink';
import { isVerifiedPortfolioProject, portfolioFromSnapshot, versionLabel } from '@/utils/project-versions';
import type { ProjectVersionView } from '@/types/project-hub';

export default function VersionRoute() {
  const { id, version, versionId } = useLocalSearchParams<{ id: string; version: string; versionId?: string }>();
  const { account, isLoading, isAuthenticated } = useAuthStore();
  if (isLoading) return <ActivityIndicator color={c.primary} />;
  if (typeof id !== 'string' || typeof version !== 'string' || !versionLabel(Number(version))) return <Text style={ui.error}>Phiên bản không hợp lệ.</Text>;
  if (!isAuthenticated) return <Redirect href={{ pathname: '/(auth)/login', params: { versionProject: id, versionNumber: version, ...(versionId ? { versionId } : {}) } }} />;
  return <VersionDetail key={account?.id + ':' + id + ':' + version + ':' + versionId} id={id} version={Number(version)} versionId={versionId} role={account?.role} />;
}
function VersionDetail({ id, version, versionId, role }: { id: string; version: number; versionId?: string; role?: number }) {
  const wide = useWindowDimensions().width >= 1000;
  const [data, setData] = useState<ProjectVersionView | null>(null), [error, setError] = useState(''), [retry, setRetry] = useState(0), [linkError, setLinkError] = useState('');
  const openAssessor = useAssessorProfileLink('Chi tiết phiên bản');
  useFocusEffect(useCallback(() => {
    const controller = new AbortController(); setError(''); setData(null);
    projectHubService.versionView(id, version, versionId, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setData(value);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof ApiError && cause.status === 403 ? 'Bạn không có quyền xem phiên bản này.' : cause instanceof ApiError && cause.status === 404 ? 'Không thể xem phiên bản này do dữ liệu lịch sử không còn đầy đủ hoặc tính năng chưa khả dụng.' : 'Không thể tải phiên bản dự án. Vui lòng thử lại.');
    });
    return () => controller.abort();
  }, [id, version, versionId, retry, role]));
  const project = data?.project;
  const card = data && portfolioFromSnapshot(data);
  const verified = !!card && isVerifiedPortfolioProject(card);
  const reportId = verified && (role === 0 || role === 1) ? card?.verification?.id : undefined;
  const fallback = role === 1 ? '/(company)/profile' : role === 2 ? '/(assessor)/assessor-assessments' : '/(tabs)/profile';
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={s.page}>
    <DetailNavigation title="Chi tiết phiên bản" crumbs={[{ label: 'Chi tiết phiên bản ' + version + '.0' }]} fallback={fallback} />
    {!data && !error && <ActivityIndicator color={c.primary} />}
    {!!error && <HubPanel title="Không thể xem phiên bản" icon="layers"><Text style={ui.error}>{error}</Text><HubAction title="Thử lại" onPress={() => setRetry(n => n + 1)} /><HubAction title="Quay lại" onPress={() => router.canGoBack() ? router.back() : router.replace(fallback as never)} /></HubPanel>}
    {data && project && card && <>
      <HubPanel>
        <View style={[s.header, wide && s.headerWide]}>
          <View style={s.projectHeader}>
            <Text accessibilityRole="header" style={s.projectTitle}>{project.title}</Text>
            <View style={s.projectIdentity}>
              <ProjectCover url={project.logoUrl ?? project.imageUrl ?? null} title={project.title} height={110} hideTitle style={{ width: 150, borderRadius: 10 }} />
              <View style={s.identityDetails}><ProjectVersionBadge version={version} showIcon={false} />
                {!!project.specialization?.name && <Text style={s.body}><Text style={s.label}>Chuyên ngành: </Text>{project.specialization.name}</Text>}
                <Text style={ui.muted}>{data.projectVersionId === null ? 'Phiên bản hiện tại - chưa có bản chụp, đang hiển thị thông tin dự án hiện tại.' : data.currentVersion === version ? 'Phiên bản hiện tại' : 'Bạn đang xem nội dung tại phiên bản ' + version + '.0.'}</Text>
              </View>
            </View>
          </View>
          {verified && <View style={[s.verification, wide && s.verificationWide]}>
            <Text accessibilityRole="header" style={s.verificationTitle}>Thẩm định</Text>
            <View style={s.verificationRow}><PortfolioProjectVerificationBadge project={card} /><PortfolioProjectScore project={card} highlight /></View>
            <PortfolioProjectVerifiedDate project={card} />
            <PortfolioProjectAssessor project={card} onOpen={openAssessor} />
            {!!reportId && <HubAction compact title="Xem hồ sơ thẩm định" icon="document" style={{ alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/group/verification-result/[id]', params: { id: reportId, projectId: id, version: String(version), ...(data.projectVersionId ? { versionId: data.projectVersionId } : {}) } })} />}
          </View>}
        </View>
      </HubPanel>
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: 16 }}>
        <View style={{ flex: wide ? 2 : undefined, width: wide ? undefined : '100%', minWidth: 0, gap: 12 }}>
          <HubPanel title="Giới thiệu" icon="info"><Text selectable style={s.body}>{project.description || project.externalDetails?.description || 'Chưa có thông tin'}</Text></HubPanel>
          <ProjectDossier project={project} onLinkError={setLinkError} column="main" documentsInSidebar />
        </View>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', minWidth: 0, gap: 12 }}>
          <ProjectDossier project={project} onLinkError={setLinkError} column="sidebar" hideRecruitment documentsInSidebar versionSavedAt={data.createdAt} />
          <HubPanel title="Thành viên" icon="people">
            {project.members?.length ? project.members.map(member => <View key={member.userId} style={{ gap: 3 }}><Text style={s.body}>{member.fullName || member.nickname || 'Thành viên'}</Text>{!!member.role && <Text style={ui.muted}>{member.role}</Text>}</View>) : <Text style={ui.muted}>Chưa có thông tin thành viên.</Text>}
            {project.externalDetails?.members?.map((member, index) => <View key={'external-' + index}><Text style={s.body}>{member.name}</Text><Text style={ui.muted}>{member.role}</Text></View>)}
          </HubPanel>
        </View>
      </View>
      {!!linkError && <Text style={ui.error}>{linkError}</Text>}
    </>}
  </ScrollView>;
}
const s = StyleSheet.create({ page: { padding: 16, gap: 14, width: '100%', maxWidth: 1350, alignSelf: 'center' }, body: { fontSize: 14, lineHeight: 22, color: c.ink }, header: { gap: 20 }, headerWide: { flexDirection: 'row', alignItems: 'stretch' }, projectHeader: { flex: 1, minWidth: 0, gap: 12 }, projectTitle: { color: c.ink, fontSize: 19, fontWeight: '700', lineHeight: 26 }, projectIdentity: { flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' }, identityDetails: { flexGrow: 1, flexBasis: 180, minWidth: 0, gap: 8 }, label: { fontWeight: '700' }, verification: { gap: 10, borderTopWidth: 1, borderColor: c.line, paddingTop: 14 }, verificationWide: { width: '34%', minWidth: 260, borderTopWidth: 0, borderLeftWidth: 1, paddingLeft: 20, paddingTop: 0, justifyContent: 'center' }, verificationTitle: { color: c.ink, fontWeight: '700', fontSize: 16 }, verificationRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 } });

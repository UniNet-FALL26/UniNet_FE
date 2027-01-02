import { currentVerification, currentVersionStatus, versionLabel } from '@/utils/project-versions';
import { ProjectVersionHistoryPanel } from './ProjectVersionHistoryPanel';
import { useAssessorProfileLink } from '@/hooks/useAssessorProfileLink';
import { canReportProject } from '@/utils/project-report';
import { ProjectReportButton } from './ProjectReportButton';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { formatVerificationDate, verificationStatus } from '@/components/profile/PortfolioProjectDetails';
import { DetailNavigation } from '@/components/navigation/DetailNavigation';
import { projectService } from '@/services/project.service';
import { ApiError } from '@/services/api';
import { projectHubService } from '@/services/project-hub.service';
import { projectVerificationService } from '@/services/project-verification.service';
import type { VerificationDetail, VerificationFinalResult } from '@/types/project-verification';
import { useVerificationReportNames } from '@/hooks/useVerificationReportNames';
import { reportTitle } from '@/utils/verification-report-names';
import { VerificationReportContent, VerificationScores } from '@/components/assessor/AssignmentDetailContent';
import { ds, verificationDate } from '@/components/projects/VerificationDossierUI';
import { formatProjectUpdatedAt } from '@/utils/project-updated-at';
import { projectDisplayMembers } from '@/utils/project-members';
import { toast } from '@/store/toast.store';
import { useAuthStore } from '@/store/auth.store';
import type { ProjectDetail, ProjectSpecialization } from '@/types/project';
import type { HubFile, HubMember, HubProject } from '@/types/project-hub';
import { HubAction, HubIcon, HubModal, HubPanel, HubStatus, ProjectCover, hubColors as c, ui, type HubIconName } from './ProjectHubUI';
import { BulletList, messageOf, openProjectUrl, safeUrl } from './ProjectHubFields';
import { ProjectOverviewModal } from './ProjectOverviewModal';
import { ProjectOverviewHelp } from './ProjectOverviewHelp';
import { overviewGuides, type OverviewGuideId } from '@/utils/project-overview-content';
import { ProjectReceivedInvitation } from './ProjectReceivedInvitation';
import { ProjectGitMemberRows } from '../github/ProjectGitMemberRows';
import { ProjectContributionPanel } from '../contribution/ProjectContributionPanel';
import { ProjectGitInsightsPanel } from '../insights/ProjectGitInsightsPanel';
import { ProjectSettingsPanel } from './ProjectSettingsPanel';
import { ProjectDocumentsPanel } from './ProjectDocumentsPanel';
import { ProjectMediaPanel } from './ProjectMediaPanel';
import { ProjectSummaryModal } from './ProjectSummaryModal';
import { ProjectLinksModal } from './ProjectLinksModal';
import { ProjectLinkIcon } from './ProjectLinkIcon';
import { ProjectVerificationCard } from './ProjectVerificationCard';
import { pickProjectAsset, releaseProjectImage, selectProjectImage, type ProjectImageAsset } from '@/utils/project-hub-files';
import { PersonalReviewModal } from './PersonalReviewModal';
import { ProjectPencilButton } from './ProjectPencilButton';
import { ProjectTechnologiesCard } from './ProjectTechnologiesCard';
import { ProjectSpecializationModal } from './ProjectSpecializationModal';
import { ProjectImagePreviewModal } from './ProjectImagePreviewModal';
import { ApplyProjectModal, InviteMemberModal, MemberRoleModal, PersonAvatar, ProjectRequestsModal, RecruitmentModal } from './ProjectCommunityModals';

type Tab = 'overview' | 'members' | 'documents' | 'media' | 'verification' | 'settings' | 'contribution' | 'insights' | 'versions';
type ModalKind = 'links' | 'summary' | 'overview' | 'specialization' | 'community' | 'invite' | 'requests' | 'review' | 'apply' | 'complete' | 'delete' | 'leave' | null;
const date = (value: string | null) => value ? new Date(value.slice(0, 10) + 'T12:00:00').toLocaleDateString('vi-VN') : 'Chưa cập nhật';
const overviewTabs: { id: Tab; label: string; icon: HubIconName }[] = [
  { id: 'overview', label: 'Tổng quan', icon: 'folder' }, { id: 'members', label: 'Thành viên', icon: 'people' },
  { id: 'documents', label: 'Tài liệu', icon: 'document' }, { id: 'media', label: 'Hình ảnh & Video demo', icon: 'image' }, { id: 'settings', label: 'Cài đặt', icon: 'settings' }, { id: 'contribution', label: 'Đóng góp', icon: 'trophy' }, { id: 'insights', label: 'Git Insights', icon: 'chart' },
];
export function ProjectHubDetailScreen({ partner = false }: { partner?: boolean } = {}) {
  const params = useLocalSearchParams<{ id?: string | string[]; tab?: string }>();
  const projectId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { account } = useAuthStore();
  const [project, setProject] = useState<HubProject | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0), [tab, setTab] = useState<Tab>(() => params.tab === 'verification' || params.tab === 'members' || params.tab === 'documents' || params.tab === 'media' || params.tab === 'versions' || (!partner && (params.tab === 'settings' || params.tab === 'contribution' || params.tab === 'insights')) ? params.tab : 'overview'), [modal, setModal] = useState<ModalKind>(null);
  const [member, setMember] = useState<HubMember | null>(null), [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false), [mutationError, setMutationError] = useState('');
  const [imageFile, setImageFile] = useState<ProjectImageAsset | null>(null), [pickingImage, setPickingImage] = useState(false), [imageError, setImageError] = useState('');
  const imageRequest = useRef(0), pickerLocked = useRef(false), resourceLocked = useRef(false);
  const [addingResource, setAddingResource] = useState<'documents' | 'media' | null>(null);
  const [resourceError, setResourceError] = useState<{ kind: 'documents' | 'media'; message: string } | null>(null);
  const [verification, setVerification] = useState<{ key: string; result: VerificationFinalResult; assignments: VerificationDetail['assignments'] } | null>(null);
  const [cancelledVerification, setCancelledVerification] = useState<{ key: string; id: string } | null>(null);
  const [pendingVerification, setPendingVerification] = useState<{ key: string; id: string } | null>(null);
  const [specialization, setSpecialization] = useState<ProjectSpecialization | null | undefined>(undefined);
  const [recruitmentClock, setRecruitmentClock] = useState<{ deadline: string; now: number } | null>(null);
  const recruitmentDeadline = project?.recruitment?.deadline;
  const viewerKey = account?.id && projectId ? `${account.id}:${projectId}` : null;
  const [loadedViewerKey, setLoadedViewerKey] = useState<string | null>(null);
  const contextRef = useRef(viewerKey); contextRef.current = viewerKey;
  const lastLoadedVersion = useRef<{ key: string | null; version?: number }>({ key: null });
  useEffect(() => { setTab(params.tab === 'verification' || params.tab === 'members' || params.tab === 'documents' || params.tab === 'media' || params.tab === 'versions' || (!partner && (params.tab === 'settings' || params.tab === 'contribution' || params.tab === 'insights')) ? params.tab : 'overview'); }, [params.tab, viewerKey, partner]);
  const accessKey = projectReportAccessKey(project, projectId, viewerKey, loadedViewerKey, partner || account?.role !== 0);
  const canReadVersions = projectVersionAccessKey(project, projectId, viewerKey, loadedViewerKey, account?.role);
  const verificationKey = accessKey ? `${accessKey}:${project?.version ?? 'legacy'}:${project?.verification?.id ?? ''}` : null;
  const [externalDetails, setExternalDetails] = useState<ProjectDetail['externalDetails']>(null);
  const rawVerificationResult = verificationKey && verification?.key === verificationKey ? verification.result : null;
  const currentSummary = currentVerification(project);
  const versionStatus = currentVersionStatus(project);
  const currentSummaryStatus = verificationStatus(currentSummary);
  const verificationResult = (currentSummaryStatus === 'verified' && rawVerificationResult?.status === 1) ||
    (currentSummaryStatus === 'failed' && rawVerificationResult?.status === 2) ? rawVerificationResult : null;
  const pendingVerificationId = verificationKey && versionStatus === 'Pending' ? (currentSummary?.id ?? (pendingVerification?.key === verificationKey ? pendingVerification.id : undefined)) : undefined;
  const { width } = useWindowDimensions(); const compact = width < 800; const columns = width >= 1050;
  useFocusEffect(useCallback(() => {
    const controller = new AbortController(); setLoading(true); setProject(null); setLoadedViewerKey(null); setExternalDetails(null); setSpecialization(undefined); setError(''); setModal(null); setMember(null); setNotice(''); setImageFile(null); setImageError(''); setPickingImage(false); pickerLocked.current = false; setResourceError(null); setAddingResource(null); resourceLocked.current = false;
    if (!projectId || (partner && account?.role !== 1)) { setLoading(false); setError('Không tìm thấy mã dự án.'); return () => controller.abort(); }
    const signal = controller.signal;
    const load = partner ? projectHubService.partnerGet : projectHubService.get;
    void load(projectId, signal).then(value => {
      if (signal.aborted) return;
      if (value.id?.toLowerCase() !== projectId.toLowerCase()) throw new Error('Không tìm thấy dự án.');
      if (partner && (value.id?.toLowerCase() !== projectId.toLowerCase() || value.visibility !== 1 || ![0, 1, 2].includes(value.status))) throw new Error('Không tìm thấy dự án công khai.');
      if (!partner && value.status === 3 && !value.isOwner && !value.isMember) throw new Error('Không tìm thấy dự án.');
      const visible = partner ? partnerPublicProject(value) : value;
      const previous = lastLoadedVersion.current;
      if (previous.key === viewerKey && previous.version && value.version && value.version > previous.version) toast.success(`Đã cập nhật dự án lên phiên bản ${versionLabel(value.version)}.`);
      lastLoadedVersion.current = { key: viewerKey, version: value.version };
      setProject(visible); setLoadedViewerKey(viewerKey);
      if (value.specialization !== undefined) setSpecialization(value.specialization);
      if (partner && viewerKey) {
        void projectService.getProjectById(projectId, signal, false).then(legacy => {
          if (!signal.aborted && legacy.id?.toLowerCase() === projectId.toLowerCase() && legacy.visibility === 1 && [0, 1, 2].includes(legacy.status)) {
            setExternalDetails(legacy.externalDetails);
            if (legacy.skills?.length) setProject(current => current && !current.technologies.length ? { ...current, technologies: legacy.skills.map(skill => skill.skillName) } : current);
          }
        }).catch(() => {});
      }
    }).catch(cause => { if (!signal.aborted) setError(messageOf(cause)); }).finally(() => { if (!signal.aborted) setLoading(false); });
    return () => { controller.abort(); imageRequest.current++; };
  }, [projectId, attempt, partner, viewerKey, account?.role])); // eslint-disable-line react-hooks/exhaustive-deps -- attempt triggers an explicit reload
  useFocusEffect(useCallback(() => {
    setVerification(null);
    setPendingVerification(null);
    setCancelledVerification(null);
    if (!verificationKey || !projectId || !project?.version) return;
    const controller = new AbortController();
    void projectVerificationService.list(projectId, true, controller.signal, false).then(async page => {
      const pending = page.verifications.find(item => item.status === 0 && item.projectVersion === project.version);
      if (controller.signal.aborted) return;
      if (pending) setPendingVerification({ key: verificationKey, id: pending.id });
      else {
        const history = await projectVerificationService.list(projectId, false, controller.signal, false);
        const latest = history.verifications[0];
        if (!controller.signal.aborted && latest?.status === 3 && latest.projectVersion === project.version) setCancelledVerification({ key: verificationKey, id: latest.id });
      }
    }).catch(() => {
      // A missing or inaccessible dossier should not interrupt project details.
    });
    const summary = currentSummary;
    const summaryStatus = verificationStatus(summary);
    const resultRequest = summaryStatus === 'verified' || summaryStatus === 'failed'
      ? projectVerificationService.result(summary!.id, controller.signal, false)
      : Promise.resolve(null);
    void resultRequest.then(async result => {
      if (!result || ![1, 2].includes(result.status) || controller.signal.aborted) return;
      const detail = await projectVerificationService.detail(summary!.id, controller.signal, false).catch(cause => {
        if (cause instanceof ApiError && [401, 403, 404].includes(cause.status ?? 0)) throw cause;
        return null;
      });
      if (!controller.signal.aborted) setVerification({ key: verificationKey, result, assignments: detail?.verification.id === summary!.id ? detail.assignments : [] });
    }).catch(() => {
      // A missing or inaccessible result should not interrupt project details.
    });
    return () => controller.abort();
  }, [projectId, verificationKey, attempt, currentSummary, project?.version])); // eslint-disable-line react-hooks/exhaustive-deps -- attempt triggers an explicit reload
  useFocusEffect(useCallback(() => {
    if (!recruitmentDeadline) return;
    const expiresAt = Date.parse(recruitmentDeadline);
    if (!Number.isFinite(expiresAt)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const checkDeadline = () => {
      const now = Date.now();
      setRecruitmentClock({ deadline: recruitmentDeadline, now });
      if (now < expiresAt) timer = setTimeout(checkDeadline, Math.min(expiresAt - now, 2_147_483_647));
    };
    checkDeadline();
    return () => clearTimeout(timer);
  }, [recruitmentDeadline]));
  const closeModal = useCallback(() => { setModal(null); setMutationError(''); }, []);
  const closeMember = useCallback(() => setMember(null), []);
  const saved = useCallback((value: HubProject) => { if (contextRef.current !== viewerKey || value.id !== projectId) return; setVerification(null); setPendingVerification(null); setCancelledVerification(null); setProject(value); lastLoadedVersion.current = { key: viewerKey, version: value.version }; const changed = project?.version && value.version && value.version > project.version; const message = changed ? `Đã cập nhật dự án. Phiên bản mới ${versionLabel(value.version)} chưa được thẩm định.` : ''; setNotice(message); if (message) toast.success(message); }, [project?.version, projectId, viewerKey]);
  const refresh = useCallback(() => { setAttempt(value => value + 1); }, []);
  function show(value: ModalKind) { if (value !== 'delete' && (project?.status === 3 || versionStatus === 'Pending')) return; setMutationError(''); setModal(value); }
  async function chooseCover() {
    if (!project?.isOwner || project.status === 3 || versionStatus === 'Pending' || pickerLocked.current) return;
    const request = imageRequest.current; pickerLocked.current = true;
    setPickingImage(true); setImageError('');
    try { const file = await selectProjectImage(); if (file) { if (request === imageRequest.current) setImageFile(file); else releaseProjectImage(file); } }
    catch (cause) { if (request === imageRequest.current) setImageError(messageOf(cause)); }
    finally { if (request === imageRequest.current) { pickerLocked.current = false; setPickingImage(false); } }
  }
  async function addResource(kind: 'documents' | 'media') {
    if (!project || project.status === 3 || versionStatus === 'Pending' || (!project.isOwner && !project.isMember) || resourceLocked.current) return;
    const request = imageRequest.current;
    resourceLocked.current = true; setAddingResource(kind); setResourceError(null);
    try {
      const file = await pickProjectAsset(kind === 'documents' ? 'document' : 'media');
      if (file && request === imageRequest.current) {
        const value = await projectHubService.addResource(project.id, kind, file);
        if (request === imageRequest.current) saved(value);
      }
    } catch (cause) { if (request === imageRequest.current) setResourceError({ kind, message: messageOf(cause) }); }
    finally { if (request === imageRequest.current) { resourceLocked.current = false; setAddingResource(null); } }
  }
  async function updateResources(kind: 'documents' | 'media', files: HubFile[]) {
    if (!project?.isOwner || project.status === 3 || versionStatus === 'Pending' || resourceLocked.current) throw new Error('Vui lòng chờ thao tác tệp hiện tại hoàn tất.');
    const request = imageRequest.current;
    resourceLocked.current = true; setAddingResource(kind); setResourceError(null);
    try {
      const value = await projectHubService.update(project.id, { details: { ...project.details, [kind]: files } });
      if (request === imageRequest.current) saved(value);
    } finally {
      if (request === imageRequest.current) { resourceLocked.current = false; setAddingResource(null); }
    }
  }
  async function confirm() {
    if (!project) return; setBusy(true); setMutationError('');
    try {
      if (modal === 'delete') { await projectHubService.remove(project.id); router.replace('/profile/projects' as never); return; }
      if (modal === 'complete') { saved(await projectHubService.complete(project.id)); closeModal(); return; }
      if (modal === 'leave' && account?.profile?.id) { saved(await projectHubService.updateMember(project.id, account.profile.id, { status: 2 })); closeModal(); }
    } catch (cause) { setMutationError(messageOf(cause)); } finally { setBusy(false); }
  }
  if (loading || (project && loadedViewerKey !== viewerKey)) return <View style={styles.state}><ActivityIndicator color={c.primary} accessibilityLabel="Đang tải dự án" /><Text style={styles.muted}>Đang tải thông tin dự án…</Text></View>;
  if (error || !project) return <View style={styles.state}><HubIcon name="folder" size={38} /><Text accessibilityRole="alert" style={ui.error}>{error || 'Dự án không còn khả dụng.'}</Text><HubAction compact title="Thử lại" onPress={() => setAttempt(value => value + 1)} /><HubAction compact title={partner ? "Về trang đối tác" : "Về dự án của tôi"} variant="quiet" onPress={() => router.canGoBack() ? router.back() : router.replace((partner ? '/(company)/profile' : '/profile/projects') as never)} /></View>;
  const displayMembers = projectDisplayMembers(project, account?.profile?.id);
  const activeMembers = displayMembers.filter(item => item.status === 0);
  const canOpenCommunity = project.isOwner && project.status !== 2 && project.status !== 3 && versionStatus !== 'Pending';
  const tabs = overviewTabs.filter(item => (!['settings', 'contribution', 'insights'].includes(item.id) || project.isOwner || project.isMember) && (!(project.status === 3 || versionStatus === 'Pending') || !['contribution', 'insights'].includes(item.id)));
  const canEdit = project.status !== 3 && versionStatus !== 'Pending';
  const readOnlyProject = canEdit ? project : { ...project, isOwner: false, isMember: false };
  if (versionStatus || currentSummary || verificationResult) tabs.splice(4, 0, { id: 'verification', label: 'Thẩm định', icon: 'check' });
  if (canReadVersions) tabs.push({ id: 'versions', label: 'Lịch sử phiên bản', icon: 'layers' });
  const activeTab = tabs.some(item => item.id === tab) ? tab : 'overview';
  const deadlineOpen = !recruitmentDeadline || (recruitmentClock?.deadline === recruitmentDeadline &&
    Date.parse(recruitmentDeadline) > recruitmentClock.now);
  const canApply = !partner && !project.isOwner && !project.isMember && (project.status === 0 || project.status === 1) &&
    project.recruitment?.status === 1 && deadlineOpen;
  const actions = !partner && (canApply || canReportProject(project, account?.role)) ? <View style={styles.toolbarActions}>
      <ProjectReportButton project={project} />{canApply && <HubAction compact title="Ứng tuyển tham gia" icon="people" variant="primary" onPress={() => show('apply')} />}
    </View> : null;
  const memberActions = project.isOwner && canEdit ? <View style={styles.memberActions}>
    <HubAction compact title="Lời mời" icon={compact ? undefined : 'invite'} style={compact ? styles.memberActionCompact : undefined} onPress={() => show('requests')} />
  </View> : null;
  return <View style={styles.screen}><DetailNavigation title={project.title} crumbs={partner ? [{ label: project.title }] : [{ label: 'Hồ sơ', href: '/(tabs)/profile' }, { label: 'Dự án', href: '/profile/projects' }, { label: project.title }]} fallback={partner ? '/(company)/profile' : '/profile/projects'} /><ScrollView contentContainerStyle={[styles.page, compact && styles.compactPage]} showsVerticalScrollIndicator={false}>
    {!partner && canEdit && <ProjectReceivedInvitation project={project} onChanged={refresh} />}
    <View testID="project-detail-hero" style={[styles.hero, compact && styles.heroCompact]}>
      <View style={[styles.heroCover, compact && { width: '100%' }]}>
        <ProjectCover url={project.logoUrl} title={project.title} height={compact ? 170 : 160} style={{ borderRadius: 10 }} />
        {project.isOwner && canEdit && <Pressable accessibilityRole="button" accessibilityLabel="Đổi ảnh dự án" disabled={pickingImage} onPress={() => void chooseCover()} hitSlop={6} style={styles.camera}>{pickingImage ? <ActivityIndicator size="small" color={c.primary} /> : <HubIcon name="camera" size={16} color={c.primary} />}</Pressable>}
        {!!imageError && <Text accessibilityRole="alert" style={[ui.error, { marginTop: 8 }]}>{imageError}</Text>}
      </View>
      <View style={styles.heroContent}><View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 18 }}><View style={[styles.titleRow, { flex: 1, minWidth: 0 }]}><View style={styles.editableTitle}><Text accessibilityRole="header" style={[styles.title, compact && { fontSize: 22 }]}>{project.title}</Text>{project.isOwner && canEdit && <ProjectPencilButton label="Chỉnh sửa dự án" onPress={() => show('summary')} />}</View></View>{width >= 1300 && actions}</View>
        <Text accessibilityLabel="Mô tả ngắn dự án" numberOfLines={2} style={styles.description}>{project.description.replace(/\s+/g, ' ').trim()}</Text>
      </View>
    </View>
    {project.isOwner && versionStatus === 'Pending' && <Text style={ui.muted}>Dự án đang được thẩm định, nội dung tạm thời không thể chỉnh sửa.</Text>}
    {project.isOwner && canEdit && project.status === 2 && <Text style={ui.muted}>Thay đổi nội dung dự án đã hoàn thành sẽ tạo phiên bản mới. Kết quả thẩm định và CV của phiên bản trước được giữ nguyên.</Text>}
    {width < 1300 && actions && <View style={styles.toolbar}>{actions}</View>}
    {project.status === 3 && <View style={[styles.notice, { backgroundColor: '#FFF1F2', padding: 12 }]}><HubIcon name="warning" color="#B91C1C" /><Text style={{ color: '#B91C1C', flex: 1 }}>Dự án đã bị ẩn. Không thể tuyển thành viên hoặc đăng ký thẩm định.</Text></View>}
    {!!notice && <View role="status" accessibilityLiveRegion="polite" style={styles.notice}><Text style={{ color: c.primary, fontSize: 13, flex: 1 }}>{notice}</Text><Pressable accessibilityRole="button" accessibilityLabel="Đóng thông báo" onPress={() => setNotice('')} style={ui.iconButton}><HubIcon name="close" size={17} /></Pressable></View>}
    <ScrollView testID="project-detail-tabs" horizontal style={{ marginTop: 20 }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>{tabs.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label} aria-selected={activeTab === item.id} onPress={() => { setTab(item.id); router.setParams({ tab: item.id }); }} style={[styles.tab, activeTab === item.id && styles.tabActive]}><HubIcon name={item.icon} color={activeTab === item.id ? c.primary : c.textSecondary} size={17} /><Text style={{ color: activeTab === item.id ? c.primary : c.ink, fontSize: 13, fontWeight: activeTab === item.id ? '600' : '500' }}>{item.label}{item.id === 'members' ? ` (${activeMembers.length})` : ''}</Text></Pressable>)}</ScrollView>
    <View style={[styles.content, !columns && { flexDirection: 'column', alignItems: 'stretch' }]}><View style={{ flex: 1, minWidth: 0, gap: 14 }}>
      {activeTab === 'settings' && (project.isOwner || project.isMember) && <ProjectSettingsPanel project={project} readOnly={!canEdit} onManage={show} />}
      {activeTab === 'insights' && canEdit && (project.isOwner || project.isMember) && <ProjectGitInsightsPanel key={project.id} project={project} onOpenSettings={() => { setTab('settings'); router.setParams({ tab: 'settings' }); }} />}
      {activeTab === 'contribution' && canEdit && (project.isOwner || project.isMember) && <ProjectContributionPanel project={project} onComplete={() => { if (project.status !== 3) show('complete'); }} onOpenSettings={() => { setTab('settings'); router.setParams({ tab: 'settings' }); }} />}
      {activeTab === 'verification' && <ProjectVerificationTab project={project} canViewReport={!!verificationKey} result={verificationResult} assignments={verificationKey && verification?.key === verificationKey ? verification.assignments : []} accessKey={verificationKey} />}
      {activeTab === 'versions' && canReadVersions && <ProjectVersionHistoryPanel key={canReadVersions + ':' + project.version + ':' + !!verificationKey} projectId={project.id} canViewVerificationDossier={!!verificationKey} />}
      {activeTab === 'overview' && <><ProjectOverview project={readOnlyProject} editingDisabled={addingResource !== null} onEdit={() => show('overview')} onReview={() => show('review')} />
        {partner && externalDetails && <HubPanel compact title="Thông tin thực hiện" icon="info">
          {!!externalDetails.startDate && <Text style={styles.description}>Bắt đầu: {externalDetails.startDate}</Text>}
          {!!externalDetails.endDate && <Text style={styles.description}>Kết thúc: {externalDetails.endDate}</Text>}
          {!!externalDetails.submitterRole && <Text style={styles.description}>Vai trò người nộp: {externalDetails.submitterRole}</Text>}
          {!!externalDetails.submitterContribution && <Text style={styles.description}>{externalDetails.submitterContribution}</Text>}
          {externalDetails.members?.map((m, i) => <Text key={i} style={styles.description}>{m.name}{m.role ? ` · ${m.role}` : ''}</Text>)}
        </HubPanel>}</>}
      {activeTab === 'documents' && <ProjectDocumentsPanel key={project.id} project={readOnlyProject} onAdd={() => void addResource('documents')} onUpdate={files => updateResources('documents', files)} busy={addingResource !== null} error={resourceError?.kind === 'documents' ? resourceError.message : ''} />}
      {activeTab === 'media' && <ProjectMediaPanel key={project.id} project={readOnlyProject} onAdd={() => void addResource('media')} onUpdate={files => updateResources('media', files)} busy={addingResource !== null} error={resourceError?.kind === 'media' ? resourceError.message : ''} />}
      {activeTab === 'members' && <HubPanel compact title={`Thành viên (${activeMembers.length})`} icon="people" action={!compact ? memberActions : undefined}>
        {compact && memberActions}
        {partner ? activeMembers.map(item => <View key={item.id} style={styles.member}><PersonAvatar person={item} size={32} /><View style={{ flex: 1 }}><Text style={styles.name}>{item.fullName}</Text><Text style={styles.muted}>{item.role}</Text></View></View>) : <ProjectGitMemberRows project={project} members={displayMembers} management={item => canEdit && project.isOwner && item.userId !== project.creator.id && item.status === 0 ? <HubAction compact title="Quản lý" variant="quiet" onPress={() => setMember(item)} /> : null} />}
      </HubPanel>}
    </View><View style={[styles.sidebar, !columns && { width: '100%' }]}>
      <HubPanel compact title="Thông tin dự án" icon="info"><InfoRow icon="person" label="Chủ dự án"><View style={styles.creator}><PersonAvatar person={project.creator} size={22} /><Text style={[styles.infoValue, { flexShrink: 1 }]}>{project.creator.fullName}</Text></View></InfoRow><InfoRow icon="calendar" label="Ngày bắt đầu"><Text style={styles.infoValue}>{date(project.details.startDate)}</Text></InfoRow><InfoRow icon="calendar" label="Ngày kết thúc"><Text style={styles.infoValue}>{date(project.details.actualEndDate ?? null)}</Text></InfoRow><InfoRow icon="people" label="Thành viên"><Text style={styles.infoValue}>{activeMembers.length} thành viên</Text></InfoRow><InfoRow icon="clock" label="Cập nhật gần đây"><Text testID="project-last-updated" style={styles.infoValue}>{formatProjectUpdatedAt(project.updatedAt)}</Text></InfoRow>{specialization !== undefined && <InfoRow icon="tag" label="Chuyên ngành"><Text testID="project-specialization-value" style={styles.infoValue}>{specialization ? specialization.name : 'Chưa chọn chuyên ngành'}</Text></InfoRow>}{!!versionLabel(project.version) && <InfoRow icon="layers" label="Phiên bản"><Text style={[styles.infoValue, { color: c.primary }]}>{versionLabel(project.version)}</Text></InfoRow>}<InfoRow icon="info" label="Trạng thái"><HubStatus compact status={project.status} /></InfoRow>{project.isOwner && canEdit && <HubAction compact testID="project-specialization-trigger" title="Cập nhật chuyên ngành" icon="tag" onPress={() => show('specialization')} style={{ marginTop: 6 }} />}</HubPanel>
      {activeTab !== 'verification' && <ProjectVerificationSummary project={project} />}
      <ProjectTechnologiesCard key={project.id} project={project} canEdit={project.isOwner && canEdit} onSaved={saved} />
      <HubPanel compact title="Liên kết" icon="link" style={{ paddingRight: project.isOwner ? 42 : 16 }}>{project.isOwner && canEdit && <ProjectPencilButton corner label="Chỉnh sửa liên kết dự án" disabled={addingResource !== null} onPress={() => show('links')} />}{project.details.links.length ? project.details.links.map((link, i) => <Pressable key={i} accessibilityRole="link" onPress={() => openProjectUrl(link.url)} style={styles.link}><ProjectLinkIcon label={link.label} size={19} /><Text numberOfLines={1} style={[styles.infoValue, { flex: 1 }]}>{link.label}</Text><HubIcon name="external" size={16} color={c.textSecondary} /></Pressable>) : <Text style={styles.muted}>Chưa có liên kết dự án.</Text>}</HubPanel>
        {verificationKey && cancelledVerification?.key === verificationKey && <HubPanel compact title="Hồ sơ thẩm định đã hủy" icon="document"><Text style={ui.muted}>Xem lý do hủy và trạng thái hoàn tiền (nếu có).</Text><HubAction compact title="Xem hồ sơ đã hủy" onPress={() => router.push({ pathname: '/group/verification-dossier/[id]', params: { id: cancelledVerification.id } })} /></HubPanel>}
        {project.status !== 3 && (pendingVerificationId || ((verificationResult?.status !== 1) && versionStatus !== 'Verified' && versionStatus !== 'Pending' && project.isOwner && project.status === 2 && versionStatus !== undefined)) && <ProjectVerificationCard project={project} pendingVerificationId={pendingVerificationId} />}
    </View></View>

  </ScrollView>
    {imageFile && <ProjectImagePreviewModal initialFile={imageFile} onClose={() => setImageFile(null)} onConfirm={async logoUrl => { saved(await projectHubService.update(project.id, { logoUrl })); }} />}
    {modal === 'overview' && <ProjectOverviewModal project={project} onSaved={saved} onClose={closeModal} />}
    {modal === 'summary' && <ProjectSummaryModal project={project} onSaved={saved} onClose={closeModal} />}
    {modal === 'specialization' && project.isOwner && <ProjectSpecializationModal project={project} onLoaded={setSpecialization} onSaved={value => { setSpecialization(value); refresh(); }} onClose={closeModal} />}
    {modal === 'links' && project.isOwner && <ProjectLinksModal project={project} onSaved={saved} onClose={closeModal} />}
    {modal === 'community' && <RecruitmentModal project={project} onSaved={saved} onClose={() => show('requests')} />}
    {modal === 'invite' && <InviteMemberModal project={project} onClose={() => show('requests')} onInvited={() => setNotice('Đã gửi lời mời tham gia dự án.')} />}
    {modal === 'apply' && <ApplyProjectModal project={project} onClose={closeModal} onApplied={() => setNotice('Đã gửi đơn ứng tuyển. Chủ dự án sẽ xem xét yêu cầu của bạn.')} />}
    {modal === 'requests' && <ProjectRequestsModal project={project} onClose={closeModal} onChanged={refresh} onInvite={() => show('invite')} onRecruit={canOpenCommunity ? () => show('community') : undefined} />}
    {modal === 'review' && <PersonalReviewModal project={project} onSaved={saved} onClose={closeModal} />}
    {member && <MemberRoleModal project={project} member={member} onSaved={saved} onClose={closeMember} />}
    {(modal === 'complete' || modal === 'delete' || modal === 'leave') && <HubModal wide={false} title={modal === 'delete' ? 'Xóa dự án?' : modal === 'leave' ? 'Rời dự án?' : 'Hoàn thành dự án?'} onClose={busy ? () => undefined : closeModal} footer={<><HubAction compact title="Hủy" onPress={closeModal} disabled={busy} /><HubAction compact title={modal === 'delete' ? 'Xóa dự án' : modal === 'leave' ? 'Xác nhận rời dự án' : 'Xác nhận hoàn thành'} variant={modal === 'complete' ? 'primary' : 'danger'} busy={busy} onPress={() => void confirm()} /></>}><Text style={styles.description}>{modal === 'delete' ? `Bạn đang xóa “${project.title}”. Dự án có lịch sử nghiệp vụ liên quan có thể không được phép xóa.` : modal === 'leave' ? 'Bạn sẽ không còn là thành viên hoạt động của dự án. Lịch sử tham gia vẫn được giữ.' : 'Dự án sẽ chuyển sang trạng thái hoàn thành và đóng tuyển thành viên.'}</Text>{!!mutationError && <Text accessibilityRole="alert" style={ui.error}>{mutationError}</Text>}</HubModal>}
  </View>;
}

// The hub response determines current membership; never reuse membership from another viewer or project.
export function projectReportAccessKey(project: HubProject | null, projectId: string | undefined, viewerKey: string | null, loadedViewerKey: string | null, partner: boolean): string | null {
  return !partner && viewerKey && loadedViewerKey === viewerKey && project?.id === projectId &&
    (project?.isOwner === true || project?.isMember === true) ? viewerKey : null;
}

export function projectVersionAccessKey(project: HubProject | null, projectId: string | undefined, viewerKey: string | null, loadedViewerKey: string | null, role?: number): string | null {
  if (!project || project.id !== projectId || !viewerKey || loadedViewerKey !== viewerKey || (role !== 0 && role !== 1)) return null;
  return (role === 0 && (project.isOwner || project.isMember)) || (project.visibility === 1 && project.status === 2) ? viewerKey : null;
}

export function ProjectVerificationTab({ project, canViewReport, result, assignments = [], accessKey = null }: { project: HubProject; canViewReport: boolean; result: VerificationFinalResult | null; assignments?: VerificationDetail['assignments']; accessKey?: string | null }) {
  return <>
    <ProjectVerificationSummary project={project} />
    {canViewReport && (project.isOwner || project.isMember) && result && <VerificationResultPanel key={accessKey ?? 'report'} result={result} assignments={assignments} accessKey={accessKey} />}
  </>;
}

export function ProjectVerificationSummary({ project }: { project: HubProject }) {
  const openAssessor = useAssessorProfileLink('Chi tiết dự án');
  const { account } = useAuthStore();
  const summary = currentVerification(project);
  const explicitStatus = currentVersionStatus(project);
  const status = explicitStatus === 'NotVerified' ? 'none' : explicitStatus === 'Pending' ? 'pending' : explicitStatus === 'Verified' && summary ? 'verified' : explicitStatus === 'Failed' && summary ? 'failed' : 'unknown';
  const labels = { none: 'Chưa có thông tin thẩm định', pending: 'Chờ thẩm định', verified: 'Đạt thẩm định', failed: 'Không đạt thẩm định', cancelled: 'Đã hủy thẩm định', unknown: 'Không xác định' };
  const score = summary?.totalScore;
  const showScore = ['verified', 'failed'].includes(status) && typeof score === 'number' && Number.isFinite(score);
  const achieved = status === 'verified' ? formatVerificationDate(summary?.verifiedAt) : null;
  const finalized = status === 'failed' ? formatVerificationDate(summary?.finalizedAt) : null;
  const assessor = summary?.assessor;
  const assessorId = assessor?.userId?.trim();
  const assessorLabel = assessor && ('Thẩm định viên: ' + (assessor.fullName?.trim() || assessor.nickname?.trim() || 'Thẩm định viên'));
  const canOpenPublished = (account?.role === 0 && (project.isOwner || project.isMember)) || ((account?.role === 0 || account?.role === 1) && project.visibility === 1 && project.status === 2);
  return <HubPanel compact title="Thẩm định phiên bản hiện tại" icon="check">
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {status === 'verified' && <Image source={require('@/assets/images/uninet-mark.png')} style={{ width: 18, height: 18 }} resizeMode="contain" accessible={false} />}
      <Text style={[ds.resultBadge, status === 'verified' ? ds.resultSuccess : status === 'failed' ? ds.resultFailed : { color: c.ink, backgroundColor: c.blueWash }]}>{explicitStatus === 'NotVerified' ? 'Phiên bản hiện tại chưa thẩm định' : explicitStatus ? labels[status] : 'Chưa có thông tin thẩm định'}</Text>
    </View>
    {showScore && <Text style={styles.infoValue}>Điểm thẩm định: {score!.toLocaleString('vi-VN', { maximumFractionDigits: 4 })}/100</Text>}
    {!!achieved && <Text style={styles.muted}>Ngày đạt thẩm định: {achieved}</Text>}
    {!!finalized && <Text style={styles.muted}>Ngày hoàn tất thẩm định: {finalized}</Text>}
    {!!assessorLabel && (assessorId ? <Pressable accessibilityRole="link" onPress={() => openAssessor(assessorId)}><Text style={[styles.infoValue, { color: c.primary, textDecorationLine: 'underline' }]}>{assessorLabel}</Text></Pressable> : <Text style={styles.infoValue}>{assessorLabel}</Text>)}
    {status === 'verified' && !!summary?.id && !!versionLabel(project.version) && canOpenPublished && <HubAction compact title="Xem hồ sơ thẩm định" icon="document" style={{ alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/group/verification-result/[id]', params: { id: summary.id, projectId: project.id, version: String(project.version), fromProject: '1' } })} />}
  </HubPanel>;
}

function partnerPublicProject(project: HubProject): HubProject {
  const details = project.details;
  const normalize = (files: HubFile[] = []) => files.filter(file => safeUrl(file.url)).map(file => {
    let name = file.name?.trim();
    if (!name) {
      try { name = decodeURIComponent(new URL(file.url).pathname.split('/').pop() || 'Tệp đính kèm'); }
      catch { name = 'Tệp đính kèm'; }
    }
    return { ...file, name };
  });
  return {
    ...project, isOwner: false, isMember: false, recruitment: null, myReview: null,
    logoUrl: project.logoUrl && safeUrl(project.logoUrl) ? project.logoUrl : null,
    technologies: project.technologies ?? [], members: (project.members ?? []).filter(member => member.status === 0),
    details: {
      ...details, description: details?.description ?? null, features: details?.features ?? [], results: details?.results ?? {},
      documents: normalize(details?.documents), media: normalize(details?.media), links: (details?.links ?? []).filter(link => safeUrl(link.url)),
      startDate: details?.startDate ?? null, actualEndDate: details?.actualEndDate ?? null, completedAt: details?.completedAt ?? null,
    },
  };
}

function ProjectOverview({ project, onReview, onEdit, editingDisabled }: { project: HubProject; onReview: () => void; onEdit: () => void; editingDisabled: boolean }) {
  const { width } = useWindowDimensions();
  const pairStyle = [styles.tiles, width < 600 && styles.stackedTiles];
  const { details } = project; const results = details.results;
  const canReview = project.isOwner || project.isMember;
  return <View style={{ gap: 14 }}>
    <HubPanel compact style={{ gap: 0 }}>
      {project.isOwner && <ProjectPencilButton label="Chỉnh sửa nội dung dự án" onPress={onEdit} disabled={editingDisabled} corner />}
      <OverviewSection section="introduction" icon="book" reserveAction={project.isOwner}><Text style={styles.description}>{details.description?.trim() || overviewGuides.introduction.empty}</Text></OverviewSection>
      <OverviewSection section="problemSolution" icon="target"><View testID="project-problem-solution" style={pairStyle}><View style={[styles.tile, { backgroundColor: '#FFF2F2' }]}><View style={styles.tileHeading}><HubIcon name="target" color="#D64A4A" /><Text style={[styles.tileTitle, { color: '#BA3030' }]}>Vấn đề</Text></View><Text style={styles.description}>{results.problem?.trim() || 'Hãy nêu ai đang gặp khó khăn, trong hoàn cảnh nào và vấn đề đó ảnh hưởng đến họ ra sao.'}</Text></View><View style={[styles.tile, { backgroundColor: '#ECF8EF' }]}><View style={styles.tileHeading}><HubIcon name="bulb" color="#188C42" /><Text style={[styles.tileTitle, { color: '#188C42' }]}>Giải pháp</Text></View><Text style={styles.description}>{results.solution?.trim() || 'Hãy giải thích cách dự án xử lý khó khăn đó và lợi ích khác biệt mang lại cho người dùng.'}</Text></View></View></OverviewSection>
      <OverviewSection section="objectives" icon="flag"><BulletList values={results.objectives ?? []} empty={overviewGuides.objectives.empty} /></OverviewSection>
      <OverviewSection section="features" icon="layers"><BulletList values={details.features} check empty={overviewGuides.features.empty} /></OverviewSection>
      <OverviewSection section={project.status === 2 ? 'achievements' : 'results'} icon="trophy" last>
        {project.status === 2 ? <BulletList values={results.achievements ?? []} empty={overviewGuides.achievements.empty} /> : <View style={styles.tiles}>{[
          { icon: 'target' as const, title: 'Sản phẩm', value: results.expectedProduct, empty: 'Hãy nêu sản phẩm hoặc phiên bản dự kiến bàn giao để người xem hình dung đầu ra cụ thể.' },
          { icon: 'trophy' as const, title: 'Giá trị', value: results.expectedValue, empty: 'Hãy mô tả lợi ích cho người dùng và cách đánh giá giá trị mà dự án mang lại.' },
          { icon: 'people' as const, title: 'Phát triển', value: results.expectedGrowth, empty: 'Hãy thêm bước phát triển tiếp theo sau phiên bản đầu dựa trên nhu cầu hoặc phản hồi thực tế.' },
        ].map(item => <View key={item.title} style={[styles.tile, styles.resultTile]}><View style={styles.tileHeading}><HubIcon name={item.icon} /><Text style={styles.tileTitle}>{item.title}</Text></View><Text style={styles.description}>{item.value?.trim() || item.empty}</Text></View>)}</View>}
      </OverviewSection>
    </HubPanel>
    {canReview && <HubPanel compact title="Tổng kết cá nhân" icon="book">
      <ProjectPencilButton label="Chỉnh sửa tổng kết cá nhân" onPress={onReview} corner />
      <View testID="project-personal-review" style={pairStyle}>
        <View style={[styles.tile, styles.resultTile]}><View style={styles.tileHeading}><HubIcon name="warning" color={c.warning} /><Text style={styles.tileTitle}>Khó khăn của tôi</Text></View><Text style={styles.description}>{project.myReview?.challenges || 'Chưa có tổng kết cá nhân.'}</Text></View>
        <View style={[styles.tile, styles.resultTile]}><View style={styles.tileHeading}><HubIcon name="book" /><Text style={styles.tileTitle}>Bài học kinh nghiệm</Text></View><Text style={styles.description}>{project.myReview?.lessonsLearned || 'Ghi lại những điều bạn học được từ dự án.'}</Text></View>
      </View>
    </HubPanel>}
  </View>;
}
function OverviewSection({ section, icon, children, last, reserveAction }: { section: OverviewGuideId; icon: HubIconName; children: ReactNode; last?: boolean; reserveAction?: boolean }) {
  return <View style={[styles.overviewSection, !last && { borderBottomWidth: 1, borderColor: c.line }]}><View style={[styles.sectionHeading, reserveAction && { paddingRight: 30 }]}><HubIcon name={icon} size={20} /><Text accessibilityRole="header" aria-level={2} style={[ui.heading, { fontSize: 15, flexShrink: 1 }]}>{overviewGuides[section].title}</Text><ProjectOverviewHelp section={section} /></View><View style={{ paddingLeft: 28 }}>{children}</View></View>;
}
function InfoRow({ label, icon, children }: { label: string; icon: HubIconName; children: ReactNode }) { return <View style={styles.infoRow}><HubIcon name={icon} size={17} color={c.textSecondary} /><Text style={styles.infoLabel}>{label}</Text><View style={{ flex: 1, alignItems: 'flex-end' }}>{children}</View></View>; }
export function VerificationResultPanel({ result, assignments = [], accessKey = null }: { result: VerificationFinalResult; assignments?: VerificationDetail['assignments']; accessKey?: string | null }) {
  const names = useVerificationReportNames(result.reports, assignments, accessKey);
  const label = result.status === 1
    ? 'Đạt thẩm định'
    : 'Không đạt thẩm định';
  const badgeStyle = result.status === 1
    ? ds.resultSuccess
    : ds.resultFailed;
  return <View style={{ gap: 14 }}>
    <HubPanel title="Kết quả thẩm định" icon="check">
      <View style={ds.heroHeader}>
        <Text style={[ds.resultBadge, badgeStyle]}>{label}</Text>
        {result.finalizedAt && <Text style={ds.small}>Hoàn tất lúc {verificationDate(result.finalizedAt)}</Text>}
      </View>
      <VerificationScores reports={result.reports} />
    </HubPanel>
    {result.reports.map(report => (
      <HubPanel key={report.id} title={reportTitle(report, assignments, names)} icon="document">
        <VerificationReportContent report={report} hideScore embedded presentation="student-result" />
      </HubPanel>
    ))}
  </View>;
}

const styles = StyleSheet.create({
  stackedTiles: { flexDirection: 'column', flexWrap: 'nowrap' },
  memberActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  memberActionCompact: { minHeight: 32, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  editableTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  screen: { flex: 1, backgroundColor: c.canvas }, page: { width: '100%', maxWidth: 1380, alignSelf: 'center', padding: 24, paddingBottom: 40 }, compactPage: { padding: 14, paddingBottom: 28 },
  camera: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' },
  state: { flex: 1, minHeight: 280, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: c.canvas }, muted: { fontSize: 12, lineHeight: 19, color: c.textSecondary },
  hero: { flexDirection: 'row', gap: 18, alignItems: 'flex-start' }, heroCompact: { flexDirection: 'column', gap: 14 }, heroCover: { width: 280, borderRadius: 10 }, heroContent: { flex: 1, minWidth: 0, gap: 10, paddingTop: 2 }, titleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }, title: { fontSize: 24, fontWeight: '700', color: c.ink, flexShrink: 1 }, mode: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, flexDirection: 'row', gap: 5, backgroundColor: c.blueWash, alignItems: 'center' }, description: { color: c.ink, fontSize: 13, lineHeight: 21 },
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end', paddingVertical: 12 }, toolbarActions: { flexDirection: 'row', gap: 7, flexWrap: 'wrap', alignItems: 'center' }, notice: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.blueWash, paddingLeft: 12, borderRadius: 8, marginBottom: 10 },
  tabs: { minWidth: '100%', borderBottomWidth: 1, borderColor: c.line, marginBottom: 16 }, tab: { minHeight: 44, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: 'transparent' }, tabActive: { borderBottomColor: c.primary }, content: { flexDirection: 'row', gap: 18, alignItems: 'flex-start' }, sidebar: { width: 300, gap: 14 },
  overviewSection: { paddingVertical: 13, gap: 9 }, sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 }, tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, tile: { flex: 1, minWidth: 140, padding: 12, gap: 6, borderRadius: 9 }, resultTile: { minWidth: 140, backgroundColor: '#F3F6FC' }, tileHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 }, tileTitle: { color: c.primary, fontSize: 13, fontWeight: '600', flexShrink: 1 }, infoRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 5, borderBottomWidth: 1, borderColor: '#F0F3F8' }, infoLabel: { color: c.ink, fontSize: 11, width: 88 }, infoValue: { color: c.ink, fontSize: 12, lineHeight: 19 }, creator: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }, link: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 36, borderBottomWidth: 1, borderColor: '#F0F3F8' },
  member: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.line }, name: { color: c.ink, fontSize: 13, fontWeight: '600' },
});

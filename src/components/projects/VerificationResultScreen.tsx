import { ProjectVersionBadge } from '@/components/projects/hub/ProjectVersionBadge';
import { useCallback, useState } from 'react';
import { assessorService, reportErrorMessage } from '@/services/assessor.service';
import { ApiError } from '@/services/api';
import { VerificationReportContent, VerificationScores } from '@/components/assessor/AssignmentDetailContent';
import { Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useVerificationDossier } from '@/hooks/useVerificationDossier';
import { useVerificationReportNames } from '@/hooks/useVerificationReportNames';
import { reportTitle } from '@/utils/verification-report-names';
import { useAuthStore } from '@/store/auth.store';
import { Button } from '@/components/ui/Button';
import { readableDraftAssignments } from '@/utils/verification-dossier';
import { DossierCard, DossierLayout, ds, verificationDate as date } from './VerificationDossierUI';
import { projectHubService } from '@/services/project-hub.service';
import { projectVerificationService } from '@/services/project-verification.service';
import { currentVerification, isVerifiedPortfolioProject, portfolioFromSnapshot, versionLabel } from '@/utils/project-versions';
import type { PortfolioProjectVerification } from '@/types/portfolio';
import type { VerificationFinalResult } from '@/types/project-verification';

export function VerificationResultScreen() {
  const { id, assignmentId, projectId, version, versionId, fromProject } = useLocalSearchParams<{ id: string; assignmentId?: string; projectId?: string; version?: string; versionId?: string; fromProject?: string }>();
  const { account } = useAuthStore();
  if (projectId !== undefined || version !== undefined || fromProject !== undefined) return <PublishedVersionReport key={`${account?.id}:${projectId}:${version}:${versionId}:${id}:${fromProject}`} id={id ?? ''} projectId={projectId ?? ''} version={Number(version)} versionId={versionId} fromProject={fromProject === '1'} viewer={account?.id} role={account?.role} />;
  return <ResultContent key={`${account?.id ?? ''}:${id}:${assignmentId ?? ''}`} id={id ?? ''} assignmentId={assignmentId} viewer={account?.id} />;
}

// Published reports use the result-only API. The dossier API also contains private payment/booking data.
function PublishedVersionReport({ id, projectId, version, versionId, fromProject, viewer, role }: { id: string; projectId: string; version: number; versionId?: string; fromProject: boolean; viewer?: string; role?: number }) {
  const [data, setData] = useState<{ title: string; summary: PortfolioProjectVerification; result: VerificationFinalResult } | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setData(null); setError('');
    void (async () => {
      try {
        if (!viewer || (role !== 0 && role !== 1) || !projectId || !id || !versionLabel(version)) throw new Error('Không có quyền xem báo cáo thẩm định này.');
        let title: string, summary: PortfolioProjectVerification | null;
        if (fromProject) {
          const project = await projectHubService.get(projectId, controller.signal);
          title = project.title;
          summary = project.id === projectId && project.version === version ? currentVerification(project) : null;
        } else {
          const snapshot = await projectHubService.versionView(projectId, version, versionId, controller.signal);
          const card = portfolioFromSnapshot(snapshot);
          title = card.title;
          summary = isVerifiedPortfolioProject(card) ? card.verification ?? null : null;
        }
        if (!summary || summary.id !== id || summary.projectVersion !== version || (summary.status !== 'Verified' && summary.status !== 1)) throw new Error('Phiên bản này không có báo cáo đạt thẩm định để hiển thị.');
        if (controller.signal.aborted) return;
        const result = await projectVerificationService.result(id, controller.signal, false);
        if (result.status !== 1) throw new Error('Phiên bản này chưa có kết quả đạt thẩm định.');
        if (!controller.signal.aborted) setData({ title, summary, result });
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof ApiError && cause.status === 403 ? 'Bạn không có quyền xem báo cáo thẩm định này.' : cause instanceof Error ? cause.message : 'Không thể tải báo cáo thẩm định.');
      }
    })();
    return () => controller.abort();
  }, [id, projectId, version, versionId, fromProject, viewer, role, retry]));
  const reports = data?.result.reports ?? [];
  const names = useVerificationReportNames(reports, [], data && viewer ? `${viewer}:${id}` : null);
  const parent = fromProject ? `/group/${encodeURIComponent(projectId)}?tab=verification` : `/group/${encodeURIComponent(projectId)}/versions/${version}${versionId ? `?versionId=${encodeURIComponent(versionId)}` : ''}`;
  return <DossierLayout title="Hồ sơ thẩm định" projectId={projectId} fallback={parent} crumbs={[{ label: fromProject ? 'Chi tiết dự án' : 'Chi tiết phiên bản', href: parent }, { label: 'Hồ sơ thẩm định' }]}>
    {!data && !error && <Text accessibilityRole="progressbar" style={ds.small}>Đang tải báo cáo thẩm định…</Text>}
    {!!error && <DossierCard title="Không thể xem báo cáo"><Text accessibilityRole="alert" style={ds.error}>{error}</Text><Button title="Thử lại" onPress={() => setRetry(n => n + 1)} /></DossierCard>}
    {data && <>
      <View style={ds.hero}><Text style={ds.title}>{data.title}</Text><ProjectVersionBadge version={version} showIcon={false} /></View>
      <DossierCard title="Kết quả thẩm định" icon="chart"><Text style={[ds.resultBadge, ds.resultSuccess]}>Đạt thẩm định</Text><VerificationScores reports={reports} /><Text style={ds.body}>Hoàn tất lúc: {date(data.result.finalizedAt)}</Text></DossierCard>
      {!reports.length && <DossierCard title="Báo cáo thẩm định"><Text style={ds.body}>Chưa có nội dung báo cáo được hệ thống cung cấp.</Text></DossierCard>}
      {reports.map(report => {
        const name = reportTitle(report, [], names);
        const assessor = data.summary.assessor;
        const fallbackName = (reports.length === 1 || assessor?.userId === report.submittedByUserId) && (assessor?.fullName || assessor?.nickname);
        return <DossierCard key={report.id} title={name === 'Báo cáo thẩm định' && fallbackName ? `Báo cáo của ${fallbackName}` : name}><VerificationReportContent report={report} hideScore embedded presentation="student-result" /></DossierCard>;
      })}
    </>}
  </DossierLayout>;
}

function ResultContent({ id, assignmentId, viewer }: { id: string; assignmentId?: string; viewer?: string }) {
  const { detail, result, error, resultError, loading, refresh } = useVerificationDossier(id, true);
  const official = detail?.finalResult ?? result;
  const reports = detail ? official?.reports.length ? official.reports : detail.assignments.flatMap(item => item.report ? [item.report] : []) : [];
  const status = detail?.verification.status !== 0 ? detail?.verification.status : official?.status ?? detail?.verification.status;
  const availableDrafts = status === 0 ? readableDraftAssignments(detail) : [];
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof assessorService.getDraft>> | null>(null);
  const [selection, setSelection] = useState(assignmentId);
  const selected = selection ? availableDrafts.find(item => item.id === selection) : availableDrafts[0];
  const draftId = selected?.id;
  const [draftError, setDraftError] = useState('');
  const [draftMissing, setDraftMissing] = useState<string>();
  const assignments = detail?.assignments ?? [];
  const names = useVerificationReportNames([...reports, ...availableDrafts.map(item => ({ assignmentId: item.id }))], assignments, viewer && detail ? `${viewer}:${id}` : null);
  useFocusEffect(useCallback(() => {
    if (!draftId) return;
    const controller = new AbortController();
    setDraft(null);
    setDraftError('');
    setDraftMissing(undefined);
    assessorService.getDraft(draftId, controller.signal).then(value => {
      if (!controller.signal.aborted) setDraft(value);
    }).catch(cause => {
      if (controller.signal.aborted) return;
      if (cause instanceof ApiError && cause.code === 'REPORT_DRAFT_NOT_FOUND') {
        setDraftMissing(draftId);
        refresh();
      } else {
        setDraftError(reportErrorMessage(cause, 'Không tải được bản nháp.'));
      }
    });
    return () => controller.abort();
  }, [id, draftId, refresh]));
  const concluded = status === 1 || status === 2;
  const title = status === 1
    ? 'Đạt thẩm định'
    : status === 2
      ? 'Không đạt thẩm định'
      : status === 3
        ? 'Hồ sơ đã hủy'
        : 'Đang chờ kết luận thẩm định';

  return <DossierLayout projectId={detail?.project?.id || detail?.verification.projectId} title="Kết quả thẩm định">
    <View style={ds.hero}>
      <Text style={ds.kicker}>KẾT QUẢ THẨM ĐỊNH</Text>
      <Text style={ds.title}>{detail ? title : 'Kết quả thẩm định'}</Text>
      <Text style={ds.heroText}>{detail?.project?.title || detail?.verification.projectTitle || 'Hồ sơ xác minh dự án'}</Text>
    </View>

    {loading && <Text accessibilityRole="progressbar" style={ds.small}>Đang tải kết quả mới nhất…</Text>}
    {error && <Text accessibilityRole="alert" style={ds.error}>{error} Dữ liệu đang hiển thị có thể chưa được cập nhật.</Text>}

    {detail && <ProjectVersionBadge version={detail.verification.projectVersion} legacy />}
    {detail && <DossierCard title="Kết quả thẩm định" icon="chart">
      <Text style={[ds.resultBadge, status === 1 && ds.resultSuccess, status === 2 && ds.resultFailed]}>{title}</Text>
      {concluded && <VerificationScores reports={reports} />}
      {concluded ? <Text style={ds.body}>Hoàn tất lúc: {date(official?.finalizedAt)}</Text>
        : <Text style={ds.body}>{status === 3 ? 'Hồ sơ đã dừng xử lý.' : detail.meetingEndAt ? 'Buổi xác minh đã kết thúc. Đang chờ kết luận của chuyên viên.' : 'Chưa có kết luận cuối cùng. Tiếp tục theo dõi hồ sơ và lịch hẹn.'}</Text>}
      {official && status === 0 && <Text style={ds.small}>Các báo cáo bên dưới chưa phải kết luận cuối cùng của hồ sơ.</Text>}
    </DossierCard>}

    {detail && !resultError && !loading && !reports.length && !draftId && availableDrafts.length === 0 && <DossierCard title="Báo cáo thẩm định"><Text style={ds.body}>Chưa có nội dung báo cáo được hệ thống cung cấp.</Text></DossierCard>}

    {availableDrafts.length > 1 || (availableDrafts.length > 0 && !draftId) ? <DossierCard title="Chọn bản nháp" icon="document">
      {availableDrafts.map((item, index) => <Button key={item.id} title={`${reportTitle({ assignmentId: item.id }, assignments, names)} · Bản nháp ${index + 1}`} variant={item.id === draftId ? 'primary' : 'outline'} disabled={item.id === draftId} onPress={() => { setDraft(null); setDraftError(''); setDraftMissing(undefined); setSelection(item.id); }} />)}
    </DossierCard> : null}
    {draftId && <DossierCard title={`${reportTitle({ assignmentId: draftId }, assignments, names)} · Bản nháp`} icon="document">
      <Text style={ds.notice}>Đây là bản nháp đã lưu, chưa phải kết quả thẩm định chính thức.</Text>
      {draftMissing === draftId ? <Text style={ds.small}>Bản nháp không còn khả dụng.</Text>
        : draftError ? <Text accessibilityRole="alert" style={ds.error}>{draftError}</Text>
        : draft?.assignmentId === draftId && draft.draft
          ? <VerificationReportContent report={draft.draft} draftRubric={detail?.assessmentRubric} savedAt={draft.savedAt} embedded presentation="student-result" />
          : <Text style={ds.small}>Đang tải bản nháp…</Text>}
    </DossierCard>}
    {assignmentId && !draftId && !loading && !reports.length && <Text style={ds.small}>Bản nháp không còn khả dụng.</Text>}
    {reports.map(report => (
      <DossierCard key={report.id} title={reportTitle(report, assignments, names)}>
        <VerificationReportContent report={report} hideScore={concluded} embedded presentation="student-result" />
      </DossierCard>
    ))}

  </DossierLayout>;
}

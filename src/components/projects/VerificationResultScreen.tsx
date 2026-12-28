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

export function VerificationResultScreen() {
  const { id, assignmentId } = useLocalSearchParams<{ id: string; assignmentId?: string }>();
  const { account } = useAuthStore();
  return <ResultContent key={`${account?.id ?? ''}:${id}:${assignmentId ?? ''}`} id={id ?? ''} assignmentId={assignmentId} viewer={account?.id} />;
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

    {status === 2 && <Text style={ds.small}>Việc đăng ký lại và chi phí áp dụng phụ thuộc chính sách của hệ thống. Vui lòng liên hệ hỗ trợ để được hướng dẫn.</Text>}
  </DossierLayout>;
}

import { useCallback, useState } from 'react';
import { assessorService, reportErrorMessage } from '@/services/assessor.service';
import { ApiError } from '@/services/api';
import { VerificationReportContent } from '@/components/assessor/AssignmentDetailContent';
import { Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button } from '@/components/ui/Button';
import { useVerificationDossier } from '@/hooks/useVerificationDossier';
import { DossierCard, DossierLayout, ds, verificationDate as date } from './VerificationDossierUI';

export function VerificationResultScreen() {
  const { id, assignmentId } = useLocalSearchParams<{ id: string; assignmentId?: string }>();
  const { detail, result, error, resultError, loading, refresh } = useVerificationDossier(id ?? '', true);
  const reports = result?.reports.length ? result.reports : detail?.assignments.flatMap(item => item.report ? [item.report] : []) ?? [];
  const selected = detail?.assignments.find(item => item.id === assignmentId);
  const draftId = selected?.hasReportDraft && !selected.report ? selected.id : undefined;
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof assessorService.getDraft>> | null>(null);
  const [draftError, setDraftError] = useState('');
  const [draftMissing, setDraftMissing] = useState<string>();
  const [draftAttempt, setDraftAttempt] = useState(0);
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
  // The refresh button increments draftAttempt to retry the draft request.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftId, refresh, draftAttempt]));
  const status = result?.status ?? detail?.verification.status;
  const concluded = status === 1 || status === 2;
  const title = status === 1
    ? '✓ Đạt thẩm định'
    : status === 2
      ? '× Không đạt thẩm định'
      : status === 3
        ? 'Hồ sơ đã hủy'
        : 'Đang chờ kết luận thẩm định';

  return <DossierLayout projectId={detail?.project?.id || detail?.verification.projectId} title="Kết quả thẩm định">
    <View style={ds.hero}>
      <Text style={ds.kicker}>KẾT LUẬN CHUYÊN VIÊN</Text>
      <Text style={ds.title}>{detail ? title : 'Kết quả thẩm định'}</Text>
      <Text style={ds.heroText}>{detail?.project?.title || detail?.verification.projectTitle || 'Hồ sơ xác minh dự án'}</Text>
    </View>

    <Text style={ds.notice}>Trạng thái “Đã hoàn thành” của dự án và kết quả thẩm định là hai trạng thái độc lập.</Text>

    {loading && <Text accessibilityRole="progressbar" style={ds.small}>Đang tải kết luận mới nhất…</Text>}
    {error && <Text accessibilityRole="alert" style={ds.error}>{error} Dữ liệu đang hiển thị có thể chưa được cập nhật.</Text>}

    {detail && <DossierCard title="Kết luận hiện tại">
      <Text style={[ds.resultBadge, status === 1 && ds.resultSuccess, status === 2 && ds.resultFailed]}>{title}</Text>
      {concluded ? <Text style={ds.body}>Thời điểm kết luận: {date(result?.finalizedAt ?? detail.finalResult?.finalizedAt)}</Text>
        : <Text style={ds.body}>{status === 3 ? 'Hồ sơ đã dừng xử lý.' : detail.meetingEndAt ? 'Buổi xác minh đã kết thúc. Đang chờ kết luận của chuyên viên.' : 'Chưa có kết luận cuối cùng. Tiếp tục theo dõi hồ sơ và lịch hẹn.'}</Text>}
      {result && status === 0 && <Text style={ds.small}>Các báo cáo bên dưới chưa phải kết luận cuối cùng của hồ sơ.</Text>}
    </DossierCard>}

    {detail && !resultError && !loading && !reports.length && !assignmentId && <DossierCard title="Báo cáo chuyên viên"><Text style={ds.body}>Chưa có nội dung báo cáo được hệ thống cung cấp.</Text></DossierCard>}

    {draftId && draftMissing !== draftId && <DossierCard title="Bản nháp">
      {draftError ? <Text accessibilityRole="alert" style={ds.error}>{draftError}</Text>
        : draft?.assignmentId === draftId && draft.draft
          ? <VerificationReportContent report={draft.draft} draftRubric={detail?.assessmentRubric} savedAt={draft.savedAt} />
          : <Text style={ds.small}>Đang tải bản nháp…</Text>}
    </DossierCard>}
    {assignmentId && !draftId && !loading && !reports.length && <Text style={ds.small}>Bản nháp không còn khả dụng.</Text>}
    {reports.map((report, index) => (
      <DossierCard key={report.id} title={`Báo cáo chuyên viên ${index + 1}`}>
        <VerificationReportContent report={report} />
      </DossierCard>
    ))}

    {status === 2 && <Text style={ds.small}>Việc đăng ký lại và chi phí áp dụng phụ thuộc chính sách của hệ thống. Vui lòng liên hệ hỗ trợ để được hướng dẫn.</Text>}
    <Button title="Làm mới kết quả" variant="outline" disabled={loading} onPress={() => { refresh(); if (draftError) setDraftAttempt(value => value + 1); }} />
  </DossierLayout>;
}

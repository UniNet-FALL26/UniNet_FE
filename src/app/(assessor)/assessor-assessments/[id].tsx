import { DetailNavigation } from '@/components/navigation/DetailNavigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppState, Linking, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { assessorService, type AssignmentDetail, type AssessorMeeting } from '@/services/assessor.service';
import { AssessorState, assessorDate, assessorDetailStyles as s } from '@/components/assessor/assessor-ui';
import { DetailHeader, AssessmentResults, ProjectInformation, AssignmentHistory, detailTabs, type DetailTab } from '@/components/assessor/AssignmentDetailContent';
import { AutoGrowingTextInput } from '@/components/ui/AutoGrowingTextInput';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/auth.store';
import { scheduleTimestamp } from '@/utils/verification-date';
import { useScheduleClock } from '@/hooks/useScheduleClock';
import { ApiError } from '@/services/api';
import { AssessmentForm, AssessmentScoreSummaryBar, emptyAssessment, assessmentError } from '@/components/assessor/AssessmentForm';
import { ProjectReferenceModal } from '@/components/assessor/ProjectReferenceModal';
import { assessorReportDrafts, emptyAssessorDraft, type AssessorReportDraft } from '@/store/assessor-report-drafts';

export default function AssessorAssignmentDetailScreen() {
  const { id, tab: requestedTab } = useLocalSearchParams<{ id: string; tab?: string }>(); const { account } = useAuthStore();
  useEffect(() => { if (requestedTab === 'evidence' || requestedTab === 'Minh chứng') router.setParams({tab: 'info'}); }, [requestedTab]);
  const key = `${account?.id}:${id}`;
  return <AssignmentDetails key={key} id={id} draftKey={key} />;
}

function AssignmentDetails({ id, draftKey: key }: { id: string; draftKey: string }) {
  const narrow = useWindowDimensions().width < 700;
  const [room, setRoom] = useState<{ key: string; data: AssessorMeeting } | null>(null);
  const [loaded, setLoaded] = useState<{ key: string; data: AssignmentDetail } | null>(null), [error, setError] = useState(''), [actionError, setActionError] = useState(''), [busy, setBusy] = useState(false), [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState(() => ({ key, fields: assessorReportDrafts.get(key) })), [confirmReport, setConfirmReport] = useState(false);
  const fields = draft.key === key ? draft.fields : assessorReportDrafts.get(key); const { summary, findings, recommendations } = fields;
  const changeDraft = (changes: Partial<AssessorReportDraft>) => { const next = { ...fields, ...changes }; assessorReportDrafts.set(key, next); setDraft({ key, fields: next }); setConfirmReport(false); setDraftSaved(false); };
  const [meetingLocked, setMeetingLocked] = useState(false);
  const running = useRef(false);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    const refresh = () => {
      if (AppState.currentState === 'active' || Platform.OS === 'web' && document.visibilityState === 'visible') setAttempt(value => value + 1);
    };
    const subscription = AppState.addEventListener('change', refresh);
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', refresh);
    return () => {
      subscription.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const data = loaded?.key === key ? loaded.data : null;
  useFocusEffect(useCallback(() => {
    const controller = new AbortController(); setError('');
    assessorService.detail(id, controller.signal).then(value => { if (!controller.signal.aborted) setLoaded({ key, data: value }); }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Không tải được phiên thẩm định.'); });
    assessorService.meeting(id, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setMeetingLocked(false);
      setRoom({ key, data: value });
    }).catch(cause => {
      if (controller.signal.aborted) return;
      setRoom(null);
      setMeetingLocked(cause instanceof ApiError && [401, 403, 404, 409].includes(cause.status ?? 0));
    });
    return () => controller.abort();
  // Changing attempt intentionally reloads the detail and meeting while this screen is focused.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, id, attempt]));
  const mutate = async (operation: () => Promise<unknown>) => {
    if (running.current) return; running.current = true; setBusy(true); setActionError('');
    try { await operation(); if (mounted.current) { setConfirmReport(false); setAttempt(v => v + 1); } }
    catch (e) { if (mounted.current) { setActionError(e instanceof Error ? e.message : 'Chưa thực hiện được thao tác.'); if (e instanceof ApiError && (e.status === 409 || e.code === 'RUBRIC_VERSION_MISMATCH' || e.code?.startsWith('MEETING_'))) setAttempt(v => v + 1); } }
    finally { running.current = false; if (mounted.current) setBusy(false); }
  };
  const join = () => mutate(async () => {
    const meeting = await assessorService.joinMeeting(id); if (!mounted.current) return;
    const url = new URL(meeting.joinUrl);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Đường dẫn phòng họp không hợp lệ.');
    await Linking.openURL(url.href);
  });
  const assignment = data?.assignment; const active = assignment?.status === 0 || assignment?.status === 2;
  const meeting = room?.key === key ? room.data : null;
  const meetingStartAt = assignment?.meetingStartAt || meeting?.meetingStartAt;
  const meetingEndAt = assignment?.meetingEndAt || meeting?.meetingEndAt;
  const profileId = useAuthStore().account?.profile?.id;
  const assigned = !!profileId && assignment?.assignedToUserId?.toLowerCase() === profileId.toLowerCase();
  const scheduledStart = scheduleTimestamp(assignment?.scheduledStartAt);
  const now = useScheduleClock(scheduledStart);
  const roomReady = !!(meeting?.roomName || meeting?.joinUrl);
  const canUseMeeting = assigned && active && !meetingLocked && !data?.report && !meetingEndAt && now >= scheduledStart;
  const canReport = assigned && active && !data?.report;
  const [draftLoading, setDraftLoading] = useState(true);
  const [draftError, setDraftError] = useState('');
  const [draftSaved, setDraftSaved] = useState(false);
  const [draftAttempt, setDraftAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!canReport) return;
    if (assessorReportDrafts.has(key)) { setDraftLoading(false); return; }
    const controller = new AbortController();
    setDraftLoading(true);
    setDraftError('');
    assessorService.getDraft(id, controller.signal).then(({ draft: saved }) => {
      if (!saved || controller.signal.aborted) return;
      setDraft({ key, fields: {
        summary: saved.summary ?? '', findings: saved.findings ?? '', recommendations: saved.recommendations ?? '',
        assessment: saved.assessment ?? undefined,
      } });
    }).catch(cause => {
      if (!controller.signal.aborted && !(cause instanceof ApiError && (cause.status === 404 || cause.code === 'REPORT_DRAFT_NOT_FOUND'))) {
        setDraftError(cause instanceof Error ? cause.message : 'Không tải được bản nháp.');
      }
    }).finally(() => { if (!controller.signal.aborted) setDraftLoading(false); });
    return () => controller.abort();
  // The retry button restarts the focused request after a failed load.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canReport, id, key, draftAttempt]));
  const rubric = data?.assessmentRubric;
  const assessment = rubric ? emptyAssessment(rubric) : null;
  const savedAssessment = fields.assessment;
  if (assessment && savedAssessment?.rubricVersion === assessment.rubricVersion) {
    assessment.scores = assessment.scores.map(row => {
      const saved = savedAssessment.scores?.find(item => item.code === row.code);
      return { ...row, score: saved?.score ?? null, reason: saved?.reason ?? '', ...(saved?.evidence ? { evidence: saved.evidence } : {}) };
    });
    assessment.conditions = assessment.conditions.map(row => {
      const saved = savedAssessment.conditions?.find(item => item.code === row.code);
      return { ...row, passed: saved?.passed ?? null, reason: saved?.reason ?? '' };
    });
  }
  const saveDraft = () => mutate(async () => {
    await assessorService.saveDraft(id, { summary, findings, recommendations, assessment });
    assessorReportDrafts.remove(key);
    if (mounted.current) setDraftSaved(true);
  });
  const [selectedTab, setSelectedTab] = useState<DetailTab | null>(null);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const preferredTab = selectedTab || (data?.report ? 'results' : active ? 'schedule' : 'info');
  const tab = data && detailTabs(data, active, canReport).some(item => item.key === preferredTab) ? preferredTab : data?.report ? 'results' : 'info';
  const submitReport = () => {
    if (!meetingStartAt || !rubric || !assessment) return;
    const invalid = assessmentError(rubric, assessment);
    if (invalid) { setActionError(invalid); return; }
    if (!confirmReport) { setActionError(''); setConfirmReport(true); return; }
    void mutate(async () => {
      const fields = { summary: summary.trim(), findings: findings.trim(), recommendations: recommendations.trim(), assessment };
      let report;
      try {
        report = await assessorService.report(id, fields);
      } catch (cause) {
        // The response can be lost after the backend has finalized the report.
        try { report = await assessorService.getReport(id); } catch { throw cause; }
      }
      assessorReportDrafts.remove(key);
      if (mounted.current) {
        setDraft({ key, fields: emptyAssessorDraft() });
        setLoaded(current => current ? { ...current, data: { ...current.data, report } } : current);
        setSelectedTab('results');
      }
    });
  };
  const contentDone = [summary, findings, recommendations].filter(v => v?.trim()).length;
  return <View style={s.page}>
    {tab === 'report' && canReport && !draftLoading && !draftError && rubric && assessment && (
      <AssessmentScoreSummaryBar
        rubric={rubric}
        value={assessment}
        contentDone={contentDone}
        contentTotal={3}
        onOpenReference={() => setReferenceOpen(true)}
      />
    )}
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, narrow && s.mobileContent]}>
    <DetailNavigation backLabel="Quay lại danh sách thẩm định" />
    {error ? <AssessorState error={error} retry={() => setAttempt(v => v + 1)} /> : !data || !assignment ? <AssessorState loading /> : <>
      <DetailHeader key={`header:${key}`} data={data} tab={tab} onTab={setSelectedTab} active={active} canReport={canReport} />
      {!!actionError && <Text accessibilityRole="alert" style={s.error}>{actionError}</Text>}
      {tab === 'results' && <AssessmentResults key={`results:${key}`} data={data} />}
      {tab === 'info' && <ProjectInformation data={data} onLinkError={setActionError} />}
      {tab === 'history' && <AssignmentHistory data={data} />}
      {tab === 'schedule' && <View role="region" accessibilityLabel="Lịch và phòng thẩm định" style={s.detailMeetingCard}><SectionHeading title="Lịch và phòng thẩm định" caption="Trao đổi, xác minh và hoàn tất buổi thẩm định" /><Text style={s.muted}>{room?.key === key ? room.data.meetingEndAt ? 'Phòng họp đã kết thúc' : roomReady ? 'Phòng họp đã sẵn sàng' : 'Chưa có đường dẫn tham gia' : 'Tạo / lấy phòng để chuẩn bị buổi thẩm định.'}</Text>{assignment.scheduledStartAt && <Text style={s.body}>Bắt đầu: {assessorDate(assignment.scheduledStartAt)}</Text>}{assignment.scheduledEndAt && <Text style={s.muted}>Kết thúc dự kiến: {assessorDate(assignment.scheduledEndAt)}</Text>}<Text style={s.muted}>Lịch dự kiến không phải thời lượng tối thiểu. Thoát phòng họp không tự kết thúc buổi thẩm định; hãy bấm “Kết thúc buổi thẩm định” khi hoàn tất trao đổi. Bạn có thể lưu bản nháp trước buổi thẩm định và gửi báo cáo sau khi buổi thẩm định bắt đầu.</Text>{meetingStartAt && <Text style={s.muted}>Đã bắt đầu: {assessorDate(meetingStartAt)}</Text>}{meetingEndAt && <Text style={s.muted}>Đã kết thúc: {assessorDate(meetingEndAt)}</Text>}
        {canUseMeeting && <View style={s.actions}><Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Tạo / lấy phòng họp" variant="outline" disabled={busy} onPress={() => void mutate(() => assessorService.createMeeting(id))} /><Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Tham gia phòng họp" disabled={busy || !roomReady} onPress={() => void join()} />{!meetingStartAt && <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Bắt đầu buổi thẩm định" disabled={busy || !roomReady} onPress={() => void mutate(() => assessorService.meetingAction(id, 'start'))} />}{meetingStartAt && <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Kết thúc buổi thẩm định" variant="outline" disabled={busy || !meetingStartAt} onPress={() => void mutate(() => assessorService.meetingAction(id, 'end'))} />}</View>}
      </View>}
      {tab === 'report' && canReport && (draftLoading || draftError) && <AssessorState loading={draftLoading} error={draftError} retry={() => setDraftAttempt(v => v + 1)} />}
      {tab === 'report' && canReport && !draftLoading && !draftError && <View role="region" accessibilityLabel="Báo cáo thẩm định" style={s.detailReportCard}><SectionHeading title="Báo cáo thẩm định" caption="Tổng hợp nhận định và đánh giá chuyên môn" />
        <View style={s.detailReportIntro}><Text style={s.sectionTitle}>Nội dung báo cáo</Text><Text style={s.muted}>Hoàn thiện nội dung, đánh giá tiêu chí và kiểm tra điều kiện trước khi gửi.</Text><View style={s.heading}><Text style={s.label}>Nội dung đã điền</Text><Text style={s.link}>{contentDone}/3 phần</Text></View><View style={s.detailProgressTrack}><View style={[s.detailProgressFill, { width: `${contentDone / 3 * 100}%` as `${number}%` }]} /></View></View>
        <Text style={s.muted}>Chấm từng tiêu chí theo thang 0–100, ghi nhận xét, sau đó hoàn thiện nội dung báo cáo. Kết quả được tính theo trọng số; báo cáo chính thức không thể sửa sau khi gửi.</Text>
        <View style={s.heading}><Text style={s.label}>Tóm tắt</Text><Text style={s.muted}>{(summary ?? '').length.toLocaleString('vi-VN')}/10.000 ký tự</Text></View><AutoGrowingTextInput placeholder="Tổng quan quá trình thẩm định và nhận định chính…" accessibilityLabel="Tóm tắt thẩm định" multiline minHeight={84} textAlignVertical="top" maxLength={10000} value={summary} onChangeText={v => { changeDraft({ summary: v }); }} editable={!busy} style={s.input} />
        <View style={s.heading}><Text style={s.label}>Khuyến nghị</Text><Text style={s.muted}>{(recommendations ?? '').length.toLocaleString('vi-VN')}/10.000 ký tự</Text></View><AutoGrowingTextInput placeholder="Đề xuất cải thiện và các bước tiếp theo cho dự án…" accessibilityLabel="Khuyến nghị" multiline minHeight={84} textAlignVertical="top" maxLength={10000} value={recommendations} onChangeText={v => { changeDraft({ recommendations: v }); }} editable={!busy} style={s.input} />
        {rubric && assessment ? <AssessmentForm rubric={rubric} value={assessment} onChange={assessment => changeDraft({ assessment })} disabled={busy} /> : <Text style={s.error}>Hồ sơ chưa được gắn rubric. Chưa thể gửi báo cáo.</Text>}
        <View style={s.heading}><Text style={s.label}>Kết quả kiểm tra</Text><Text style={s.muted}>{(findings ?? '').length.toLocaleString('vi-VN')}/30.000 ký tự</Text></View><AutoGrowingTextInput placeholder="Ghi nhận kết quả kiểm tra và các vấn đề cần làm rõ…" accessibilityLabel="Kết quả kiểm tra" multiline minHeight={84} textAlignVertical="top" maxLength={30000} value={findings} onChangeText={v => { changeDraft({ findings: v }); }} editable={!busy} style={s.input} />
        <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Lưu bản nháp" variant="outline" disabled={busy} onPress={() => void saveDraft()} />
        {draftSaved && <Text accessibilityRole="alert" style={s.muted}>Đã lưu bản nháp.</Text>}
        {!meetingStartAt && <Text style={s.muted}>Bạn có thể gửi báo cáo sau khi bắt đầu buổi thẩm định.</Text>}
        {confirmReport && <Text style={s.muted}>Xác nhận gửi báo cáo chính thức? Kết quả được hệ thống tính từ điểm và các điều kiện. Báo cáo đã gửi không thể chỉnh sửa.</Text>}
        <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title={busy ? 'Đang gửi…' : confirmReport ? 'Xác nhận gửi báo cáo' : 'Gửi báo cáo'} disabled={busy || !meetingStartAt || !rubric || !assessment || !summary.trim() || !findings.trim() || !recommendations.trim()} onPress={submitReport} />
      </View>}
    </>}
  </ScrollView>
    {data && <ProjectReferenceModal visible={referenceOpen} data={data} onClose={() => setReferenceOpen(false)} />}
  </View>;
}

function SectionHeading({ title, caption }: { title: string; caption: string }) { return <View style={s.detailSectionHeading}><Text style={s.sectionTitle}>{title}</Text><Text style={s.muted}>{caption}</Text></View>; }

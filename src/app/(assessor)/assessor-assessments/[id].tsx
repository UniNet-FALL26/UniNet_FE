import { ProjectVersionHistoryPanel } from '@/components/projects/hub/ProjectVersionHistoryPanel';
import { DetailNavigation } from '@/components/navigation/DetailNavigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppState, Linking, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { assessorService, reportErrorMessage, type AssignmentDetail, type AssessorMeeting, type MeetingProvider, type ReportResponse } from '@/services/assessor.service';
import { AssessorState, assessorDate, assessorDetailStyles as s } from '@/components/assessor/assessor-ui';
import { DetailHeader, AssessmentResults, ProjectInformation, AssignmentHistory, detailTabs, type DetailTab } from '@/components/assessor/AssignmentDetailContent';
import { AutoGrowingTextInput } from '@/components/ui/AutoGrowingTextInput';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/store/auth.store';
import { scheduleTimestamp } from '@/utils/verification-date';
import { useScheduleClock } from '@/hooks/useScheduleClock';
import { ApiError } from '@/services/api';
import { AssessmentForm, AssessmentScoreSummaryBar, prepareAssessment, restoreAssessment } from '@/components/assessor/AssessmentForm';
import { ProjectReferenceModal } from '@/components/assessor/ProjectReferenceModal';
import { assessorReportDrafts, emptyAssessorDraft, reportContent, reportContentError, reportContentFields, restoreReportDraft, type AssessorReportDraft, type ReportContentField } from '@/store/assessor-report-drafts';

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
  const fields = draft.key === key ? draft.fields : assessorReportDrafts.get(key);
  const { findings, recommendations } = fields;
  const [submittedReport, setSubmittedReport] = useState<ReportResponse | null>(null);
  const [contentErrors, setContentErrors] = useState<Partial<Record<ReportContentField, string>>>({});
  const changeDraft = (changes: Partial<AssessorReportDraft>) => {
    const next = { ...fields, ...changes };
    assessorReportDrafts.set(key, next);
    setDraft({ key, fields: next });
    setConfirmReport(false);
    setDraftSaved(false);
    setActionError('');
  };
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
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
  const detail = loaded?.key === key ? loaded.data : null;
  const data = detail && submittedReport ? { ...detail, report: submittedReport } : detail;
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
  const mutate = async (operation: () => Promise<unknown>, refresh = true) => {
    if (running.current) return; running.current = true; setBusy(true); setActionError('');
    try { await operation(); if (mounted.current) { setConfirmReport(false); if (refresh) setAttempt(v => v + 1); } }
    catch (cause) {
      if (!mounted.current) return;
      setConfirmReport(false);
      if (cause instanceof ApiError) {
        if (cause.code === 'VERIFICATION_COMMISSION_SNAPSHOT_MISSING') {
          setActionError(reportErrorMessage(cause, 'Chưa thực hiện được thao tác.'));
          return;
        }
        const field = reportContentFields.find(name => reportContent[name].errorCode === cause.code);
        if (field) {
          setContentErrors(previous => ({ ...previous, [field]: reportContentError(field, '') }));
          return;
        }
        if (cause.status === 409 || cause.code === 'RUBRIC_VERSION_MISMATCH' || cause.code?.startsWith('MEETING_')) {
          setAttempt(v => v + 1);
        }
      }
      setActionError(reportErrorMessage(cause, 'Chưa thực hiện được thao tác.'));
    }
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
  const actualStart = scheduleTimestamp(meetingStartAt);
  const now = useScheduleClock(scheduledStart, actualStart);
  const meetingStarted = now >= actualStart;
  const roomReady = !!(meeting?.roomName || meeting?.joinUrl);
  const canUseMeeting = assigned && active && !meetingLocked && !data?.report && !meetingEndAt && now >= scheduledStart;
  const currentProvider = meeting?.provider ?? (roomReady ? 'Jitsi' : null);
  const [switchTarget, setSwitchTarget] = useState<MeetingProvider | null>(null);
  const changeProvider = (provider: MeetingProvider) => {
    void mutate(async () => {
      const next = await assessorService.switchMeetingProvider(id, provider, currentProvider);
      if (mounted.current) { setRoom({ key, data: next }); setSwitchTarget(null); }
    });
  };
  const canReport = assigned && active && !data?.report;
  const canCancel = canReport && !meetingLocked && !!meeting && !meetingStartAt && !meetingEndAt && !!assignment?.scheduledStartAt;
  const cancelAssignment = () => {
    if (!canCancel || !cancelReason.trim() || cancelReason.trim().length > 2000) return;
    void mutate(async () => {
      const cancelled = await assessorService.cancel(id, cancelReason);
      if (cancelled.status !== 3) throw new Error('Chưa xác nhận được việc hủy. Vui lòng tải lại.');
      assessorReportDrafts.remove(key);
      if (mounted.current) router.replace('/(assessor)/assessor-assessments');
    }, false);
  };
  const [draftLoading, setDraftLoading] = useState(true);
  const [draftError, setDraftError] = useState('');
  const [draftSaved, setDraftSaved] = useState(false);
  const [draftAttempt, setDraftAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!canReport) return;
    if (assessorReportDrafts.has(key)) { setDraftLoading(false); setDraftError(''); return; }
    const controller = new AbortController();
    setDraftLoading(true);
    setDraftError('');
    assessorService.getDraft(id, controller.signal).then(({ draft: saved }) => {
      if (controller.signal.aborted || assessorReportDrafts.has(key)) return;
      setDraft({ key, fields: restoreReportDraft(saved) });
    }).catch(cause => {
      if (controller.signal.aborted || assessorReportDrafts.has(key)) return;
      if (cause instanceof ApiError && cause.code === 'REPORT_DRAFT_NOT_FOUND') {
        setDraft({ key, fields: emptyAssessorDraft() });
        return;
      }
      setDraftError(reportErrorMessage(cause, 'Không tải được bản nháp.'));
    }).finally(() => { if (!controller.signal.aborted) setDraftLoading(false); });
    return () => controller.abort();
  // The retry button restarts the focused request after a failed load.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canReport, id, key, draftAttempt]));
  const rubric = data?.assessmentRubric;
  const assessment = rubric ? restoreAssessment(rubric, fields.assessment) : null;
  const rubricChanged = !!rubric && !!fields.assessment && fields.assessment.rubricVersion !== rubric.version;
  const validateContent = (required: boolean) => {
    const errors = {
      findings: reportContentError('findings', findings, required),
      recommendations: reportContentError('recommendations', recommendations, required),
    };
    setContentErrors(errors);
    return !errors.findings && !errors.recommendations;
  };
  const saveDraft = () => {
    if (!validateContent(false)) return;
    void mutate(async () => {
      const saved = await assessorService.saveDraft(id, {
        findings: findings.length > reportContent.findings.maxLength ? findings.trim() : findings,
        recommendations: recommendations.length > reportContent.recommendations.maxLength ? recommendations.trim() : recommendations,
        assessment,
      });
      assessorReportDrafts.remove(key);
      if (mounted.current) {
        setDraft({ key, fields: restoreReportDraft(saved.draft) });
        setDraftSaved(true);
      }
    }, false);
  };
  const [selectedTab, setSelectedTab] = useState<DetailTab | null>(null);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const preferredTab = selectedTab || (data?.report ? 'results' : active ? 'schedule' : 'info');
  const tab = data && detailTabs(data, active, canReport).some(item => item.key === preferredTab) ? preferredTab : data?.report ? 'results' : 'info';
  const submitReport = () => {
    if (!(Date.now() >= actualStart) || !rubric || !assessment || !canReport) return;
    if (!validateContent(true)) return;
    const prepared = prepareAssessment(rubric, assessment);
    if ('error' in prepared) { setActionError(prepared.error); return; }
    if (!confirmReport) { setActionError(''); setConfirmReport(true); return; }
    void mutate(async () => {
      const report = await assessorService.report({
        assignmentId: id, findings: findings.trim(), recommendations: recommendations.trim(), assessment: prepared.assessment,
      });
      assessorReportDrafts.remove(key);
      if (mounted.current) {
        setDraft({ key, fields: emptyAssessorDraft() });
        setSubmittedReport(report);
        setSelectedTab('results');
      }
    });
  };
  const contentDone = reportContentFields.filter(field => !reportContentError(field, fields[field])).length;
  const contentTotal = reportContentFields.length;
  const renderContent = (field: ReportContentField, placeholder: string) => {
    const { label, maxLength } = reportContent[field];
    const value = fields[field];
    return <>
      <View style={s.heading}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.muted}>{value.trim().length.toLocaleString('vi-VN')}/{maxLength.toLocaleString('vi-VN')} ký tự</Text>
      </View>
      <AutoGrowingTextInput placeholder={placeholder} accessibilityLabel={label} multiline minHeight={84}
        textAlignVertical="top" value={value} editable={!busy} style={s.input}
        onChangeText={text => {
          changeDraft({ [field]: text });
          setContentErrors(previous => ({ ...previous, [field]: '' }));
        }}
      />
      {!!contentErrors[field] && <Text accessibilityRole="alert" style={s.error}>{contentErrors[field]}</Text>}
    </>;
  };
  return <View style={s.page}>
    {tab === 'report' && canReport && !draftLoading && !draftError && rubric && assessment && (
      <AssessmentScoreSummaryBar
        rubric={rubric}
        value={assessment}
        contentDone={contentDone}
        contentTotal={contentTotal}
        onOpenReference={() => setReferenceOpen(true)}
      />
    )}
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, narrow && s.mobileContent]}>
    <DetailNavigation backLabel="Quay lại danh sách thẩm định" />
    {error ? <AssessorState error={error} retry={() => setAttempt(v => v + 1)} /> : !data || !assignment ? <AssessorState loading /> : <>
      <DetailHeader key={`header:${key}`} data={data} tab={tab} onTab={setSelectedTab} active={active} canReport={canReport} />
      {!!actionError && <Text accessibilityRole="alert" style={s.error}>{actionError}</Text>}
      {tab === 'results' && <AssessmentResults key={`results:${key}`} data={data} />}
      {tab === 'info' && <><ProjectInformation data={data} onLinkError={setActionError} />{assigned && !assignment.replacedAt && assignment.status !== 3 && <><Button title={versionsOpen ? 'Đóng lịch sử phiên bản' : 'Lịch sử phiên bản'} variant="outline" onPress={() => setVersionsOpen(v => !v)} />{versionsOpen && <ProjectVersionHistoryPanel key={key + ':' + attempt} projectId={data.project.id} />}</>}</>}
      {tab === 'history' && <AssignmentHistory data={data} />}
      {tab === 'schedule' && <View role="region" accessibilityLabel="Lịch và phòng thẩm định" style={s.detailMeetingCard}><SectionHeading title="Lịch và phòng thẩm định" caption="Trao đổi, xác minh và hoàn tất buổi thẩm định" /><Text style={s.muted}>{room?.key === key ? room.data.meetingEndAt ? 'Phòng họp đã kết thúc' : roomReady ? 'Phòng họp đã sẵn sàng' : 'Chưa có đường dẫn tham gia' : 'Tạo / lấy phòng để chuẩn bị buổi thẩm định.'}</Text>{assignment.scheduledStartAt && <Text style={s.body}>Bắt đầu: {assessorDate(assignment.scheduledStartAt)}</Text>}{assignment.scheduledEndAt && <Text style={s.muted}>Kết thúc dự kiến: {assessorDate(assignment.scheduledEndAt)}</Text>}<Text style={s.muted}>Lịch dự kiến không phải thời lượng tối thiểu. Thoát phòng họp không tự kết thúc buổi thẩm định; hãy bấm “Kết thúc buổi thẩm định” khi hoàn tất trao đổi. Bạn có thể lưu bản nháp trước buổi thẩm định và gửi báo cáo sau khi buổi thẩm định bắt đầu.</Text>{meetingStartAt && <Text style={s.muted}>Đã bắt đầu: {assessorDate(meetingStartAt)}</Text>}{meetingEndAt && <Text style={s.muted}>Đã kết thúc: {assessorDate(meetingEndAt)}</Text>}
        {canUseMeeting && <View style={s.actions}><Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Tạo / lấy phòng họp" variant="outline" disabled={busy} onPress={() => void mutate(() => assessorService.createMeeting(id))} /><Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Tham gia phòng họp" disabled={busy || !roomReady} onPress={() => void join()} />{!meetingStartAt && <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Bắt đầu buổi thẩm định" disabled={busy || !roomReady} onPress={() => void mutate(() => assessorService.meetingAction(id, 'start'))} />}{meetingStartAt && <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Kết thúc buổi thẩm định" variant="outline" disabled={busy || !meetingStartAt} onPress={() => void mutate(() => assessorService.meetingAction(id, 'end'))} />}</View>}
        {canUseMeeting && <View style={{ gap: 8, marginTop: 12 }}>
          <Text style={s.body}>Nền tảng: {currentProvider === 'GoogleMeet' ? 'Google Meet' : currentProvider === 'Jitsi' ? 'Jitsi Meet' : 'Chưa tạo phòng'}</Text>
          {meeting?.availableProviders?.includes('GoogleMeet') && currentProvider !== 'GoogleMeet' && <Button title="Chuyển sang Google Meet" variant="outline" disabled={busy} onPress={() => setSwitchTarget('GoogleMeet')} />}
          {meeting?.availableProviders?.includes('Jitsi') && currentProvider === 'GoogleMeet' && <Button title="Quay lại Jitsi Meet" variant="outline" disabled={busy} onPress={() => setSwitchTarget('Jitsi')} />}
          {switchTarget && <View style={{ gap: 8 }}>
            <Text style={s.muted}>Sau khi chuyển, tất cả thành viên cần tải lại và tham gia phòng mới. Thời gian thẩm định không thay đổi.</Text>
            <Button title="Xác nhận chuyển phòng" disabled={busy} onPress={() => changeProvider(switchTarget)} />
            <Button title="Không chuyển" variant="outline" disabled={busy} onPress={() => setSwitchTarget(null)} />
          </View>}
        </View>}
        {canCancel && <View style={{ gap: 10, marginTop: 12 }}>
          {!cancelOpen ? <Button title="Hủy lịch thẩm định" variant="outline" disabled={busy} onPress={() => { setCancelOpen(true); setCancelReason(''); }} /> : <>
            <Text style={s.label}>Lý do hủy lịch (bắt buộc)</Text>
            <Text style={s.muted}>Hệ thống sẽ xử lý phân công lại hoặc hoàn tiền cho sinh viên. Sau khi hủy, bạn không thể tiếp tục thẩm định hồ sơ này.</Text>
            <AutoGrowingTextInput accessibilityLabel="Lý do hủy lịch" placeholder="Nhập lý do hủy" multiline minHeight={84} style={s.input} value={cancelReason} onChangeText={setCancelReason} editable={!busy} />
            <Text style={s.muted}>{cancelReason.trim().length}/2000 ký tự</Text>
            <Button title="Xác nhận hủy lịch" disabled={busy || !cancelReason.trim() || cancelReason.trim().length > 2000} onPress={cancelAssignment} />
            <Button title="Giữ lịch" variant="outline" disabled={busy} onPress={() => setCancelOpen(false)} />
          </>}
        </View>}
      </View>}
      {tab === 'report' && canReport && (draftLoading || draftError) && <AssessorState loading={draftLoading} error={draftError} retry={() => setDraftAttempt(v => v + 1)} />}
      {tab === 'report' && canReport && !draftLoading && !draftError && <View role="region" accessibilityLabel="Báo cáo thẩm định" style={s.detailReportCard}><SectionHeading title="Báo cáo thẩm định" caption="Tổng hợp nhận định và đánh giá chuyên môn" />
        <View style={s.detailReportIntro}><Text style={s.sectionTitle}>Nội dung báo cáo</Text><Text style={s.muted}>Hoàn thiện nội dung, đánh giá tiêu chí và kiểm tra điều kiện trước khi gửi.</Text><View style={s.heading}><Text style={s.label}>Nội dung đã điền</Text><Text style={s.link}>{contentDone}/{contentTotal} phần</Text></View><View style={s.detailProgressTrack}><View style={[s.detailProgressFill, { width: `${contentDone / contentTotal * 100}%` as `${number}%` }]} /></View></View>
        <Text style={s.muted}>Chấm từng tiêu chí theo thang 0–100, ghi nhận xét, sau đó hoàn thiện nội dung báo cáo. Kết quả được tính theo trọng số; báo cáo chính thức không thể sửa sau khi gửi.</Text>
        {renderContent('recommendations', 'Đề xuất cải thiện và các bước tiếp theo cho dự án.')}
        {rubricChanged && <Text accessibilityRole="alert" style={s.error}>Bản nháp dùng phiên bản bộ tiêu chí khác. Khuyến nghị và kết quả kiểm tra được giữ lại. Vui lòng chấm lại các tiêu chí, điều kiện và nhập nhận xét theo phiên bản của hồ sơ.</Text>}
        {rubric && assessment ? <AssessmentForm key={rubric.version} rubric={rubric} value={assessment} onChange={assessment => changeDraft({ assessment })} disabled={busy} /> : <Text style={s.error}>Hồ sơ chưa được gắn bộ tiêu chí. Bạn có thể lưu bản nháp và gửi báo cáo sau khi quản trị viên gắn bộ tiêu chí.</Text>}
        {renderContent('findings', 'Ghi nhận kết quả kiểm tra và các vấn đề cần làm rõ.')}
        <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title="Lưu bản nháp" variant="outline" disabled={busy} onPress={() => void saveDraft()} />
        {draftSaved && <Text accessibilityRole="alert" style={s.muted}>Đã lưu bản nháp.</Text>}
        {!meetingStarted && <Text style={s.muted}>Bạn có thể gửi báo cáo sau khi bắt đầu buổi thẩm định.</Text>}
        {confirmReport && <Text style={s.muted}>Xác nhận gửi báo cáo chính thức? Kết quả được hệ thống tính từ điểm và các điều kiện. Báo cáo đã gửi không thể chỉnh sửa.</Text>}
        <Button style={{ ...s.button, ...(narrow ? s.mobileButton : {}) }} textStyle={s.buttonText} title={confirmReport ? 'Xác nhận gửi báo cáo' : 'Gửi báo cáo'} disabled={busy || !meetingStarted || !rubric || !assessment} onPress={submitReport} />
      </View>}
    </>}
  </ScrollView>
    {data && <ProjectReferenceModal visible={referenceOpen} data={data} onClose={() => setReferenceOpen(false)} />}
  </View>;
}

function SectionHeading({ title, caption }: { title: string; caption: string }) { return <View style={s.detailSectionHeading}><Text style={s.sectionTitle}>{title}</Text><Text style={s.muted}>{caption}</Text></View>; }

import { ProjectVersionBadge } from '@/components/projects/hub/ProjectVersionBadge';
import { Button } from "@/components/ui/Button";
import { useVerificationDossier } from "@/hooks/useVerificationDossier";
import { ApiError } from "@/services/api";
import { projectVerificationService as service } from "@/services/project-verification.service";
import { verificationPaymentService as payments } from "@/services/verification-payment.service";
import { useAuthStore } from "@/store/auth.store";
import type { VerificationTransactions } from "@/types/project-verification";
import { level2Label } from "@/utils/project-verification";
import { canChooseMeeting, holdSeconds } from "@/utils/verification-booking";
import {
  awaitingReplacement,
  refundStatusLabel,
  canCancelVerification,
  dossierSteps,
  isVerificationOwner,
  readableDraftAssignments,
  paymentAmountLines, paymentDiagnosticFor, paymentNeedsReview, isDuplicatePayment, isServicePayment, refundReasonLabel,
} from "@/utils/verification-dossier";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { publicProfileService, type PublicRoleProfile } from '@/services/public-profile.service';
import { ProjectDossier } from '@/components/assessor/AssignmentDetailContent';
import { scheduleTimestamp } from '@/utils/verification-date';
import { useScheduleClock } from '@/hooks/useScheduleClock';
import { meetingState } from '@/utils/verification-meeting';
import { useCallback, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  verificationDate as date,
  DossierCard,
  DossierLayout,
  ds,
} from "./VerificationDossierUI";

export function VerificationDossierScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { account } = useAuthStore();
  const { detail, loading, error, refresh } = useVerificationDossier(id ?? "");
  const isOwner = !!account?.id && !!id && detail?.verification.id?.toLowerCase() === id.toLowerCase() &&
    isVerificationOwner(detail, account.profile?.id);
  const paymentHistoryKey = JSON.stringify(detail?.payments.map(p => [p.transactionId, p.status, p.paidAmount, p.remainingAmount, p.excessAmount, p.failureReason]) ?? []);
  const [history, setHistory] = useState<VerificationTransactions | null>(null);
  const [page, setPage] = useState(1);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const lock = useRef(false);
  const generation = useRef(0);

  useFocusEffect(
    useCallback(() => {
      const current = ++generation.current;
      setConfirming(false);
      setReason("");
      setNotice(null);
      setBusy(false);
      return () => {
        generation.current = current + 1;
      };
    }, [id, account?.id]),
  );

  useFocusEffect(
    useCallback(() => {
      setHistory(null);
      setHistoryError(null);
      setHistoryLoading(isOwner);
      if (!isOwner) return;
      const controller = new AbortController();
      payments
        .history(id, controller.signal, page)
        .then((value) => {
          if (!controller.signal.aborted) setHistory(value);
        })
        .catch((cause) => {
          if (!controller.signal.aborted)
            setHistoryError(
              cause instanceof Error
                ? cause.message
                : "Không thể tải lịch sử thanh toán.",
            );
        })
        .finally(() => {
          if (!controller.signal.aborted) setHistoryLoading(false);
        });
      return () => controller.abort();
    }, [id, account?.id, isOwner, page, historyRevision, paymentHistoryKey]),
  );

  function reload() {
    refresh();
    setHistoryRevision((v) => v + 1);
  }

  async function cancel() {
    if (
      lock.current ||
      !isOwner ||
      !detail ||
      loading ||
      error ||
      !reason.trim() ||
      reason.trim().length > 2000
    )
      return;
    lock.current = true;
    setBusy(true);
    setNotice(null);
    const current = generation.current;
    try {
      const latest = await service.detail(id);
      if (current !== generation.current) return;
      if (!isVerificationOwner(latest, account?.profile?.id) || !canCancelVerification(latest))
        throw new Error("Hồ sơ đã thay đổi và không còn cho phép hủy.");
      const cancelled = await service.cancel(id, reason);
      if (current === generation.current) {
        setConfirming(false);
        setReason("");
        setNotice(
          cancelled?.verification.status === 3
            ? "Hệ thống đã xác nhận hủy hồ sơ. Việc hủy không tự đồng nghĩa hoàn tiền."
            : "Đang kiểm tra lại trạng thái hủy từ hệ thống.",
        );
      }
    } catch (cause) {
      if (current === generation.current)
        setNotice(
          cause instanceof ApiError && cause.status === 409
            ? "Hồ sơ vừa thay đổi. Đang tải trạng thái mới; thao tác hủy chưa được xác nhận."
            : `${cause instanceof Error ? cause.message : "Chưa xác nhận được kết quả hủy."} Vui lòng kiểm tra lại hồ sơ trước khi thử tiếp.`,
        );
    } finally {
      lock.current = false;
      if (current === generation.current) {
        setBusy(false);
        reload();
      }
    }
  }

  const v = detail?.verification;
  const projectId = detail?.project?.id ?? v?.projectId;
  const activeAssignments = detail?.assignments.filter(a => a.status === 0 || a.status === 2) ?? [];
  const activeAssignment = activeAssignments.length === 1 ? activeAssignments[0] : undefined;
  const [assignee, setAssignee] = useState<PublicRoleProfile | null>(null);
  const assigneeId = activeAssignment?.assignedToUserId;
  useFocusEffect(useCallback(() => {
    setAssignee(null);
    if (!assigneeId) return;
    const controller = new AbortController();
    publicProfileService.getById(assigneeId, controller.signal).then(value => { if (!controller.signal.aborted) setAssignee(value); }).catch(() => {});
    return () => controller.abort();
  }, [assigneeId, account?.id]));
  const canAct = !loading && !error && !busy;
  const now = useScheduleClock(scheduleTimestamp(v?.scheduledStartAt));
  const remaining = detail ? holdSeconds(detail, now) : 0;
  const replacing = awaitingReplacement(detail);
  const final = v?.status === 1 || v?.status === 2;

  return (
    <DossierLayout projectId={detail?.project?.id || detail?.verification.projectId} title="Hồ sơ thẩm định">
      <View style={ds.hero}>
        <View style={ds.heroHeader}>
          <Text style={ds.kicker}>THẨM ĐỊNH DỰ ÁN · CHUYÊN VIÊN</Text>
          {v && (
            <View style={[ds.statusPill, v.status === 1 ? ds.pillSuccess : v.status === 2 ? ds.pillDanger : v.status === 3 ? ds.pillMuted : ds.pillActive]}>
              <Text style={[ds.statusPillText, v.status === 1 ? ds.textSuccess : v.status === 2 ? ds.textDanger : v.status === 3 ? ds.textMuted : ds.textActive]}>
                {v.status === 1 ? 'Đạt thẩm định' : v.status === 2 ? 'Không đạt thẩm định' : v.status === 3 ? 'Đã hủy' : 'Đang xử lý'}
              </Text>
            </View>
          )}
        </View>
        <Text style={ds.title}>
          {detail?.project?.title ||
            v?.projectTitle ||
            "Theo dõi hồ sơ xác minh"}
        </Text>
        {v && <ProjectVersionBadge version={v.projectVersion} legacy />}
        <Text style={ds.heroText}>
          {detail ? level2Label(detail, true) : "Đang tải hồ sơ từ hệ thống"}
        </Text>
      </View>

      {loading && (
        <Text accessibilityRole="progressbar" style={ds.small}>
          Đang làm mới hồ sơ…
        </Text>
      )}
      {error && (
        <Text accessibilityRole="alert" style={ds.error}>
          {error} Dữ liệu cũ có thể chưa được cập nhật.
        </Text>
      )}
      {notice && (
        <Text accessibilityRole="alert" style={ds.notice}>
          {notice}
        </Text>
      )}

      {detail && v && (
        <>
          <DossierCard title="Tiến trình hồ sơ" icon="check">
            <View style={ds.stepsList}>
              {dossierSteps(detail).map((step, index) => (
                <View key={step.title} style={ds.step}>
                  <Text style={[ds.number, step.done && ds.stepDone]}>
                    {step.done ? "✓" : String(index + 1).padStart(2, "0")}
                  </Text>
                  <View style={{ flex: 1, gap: 3 }}><Text style={ds.heading}>{step.title}</Text><Text style={ds.small}>{step.statusText ?? (step.done ? "Đã ghi nhận" : "Chưa hoàn tất")}</Text></View>
                </View>
              ))}
            </View>
            {v.status === 3 && (
              <Text style={ds.notice}>Hồ sơ đã hủy. Tiến trình đã dừng.</Text>
            )}
            <View style={ds.metaRow}>
              <Text style={ds.small}>
                Ngày nộp: {date(v.submittedAt)}
                {"\n"}Cập nhật: {date(v.updatedAt)}
              </Text>
            </View>
          </DossierCard>

          <DossierCard title="Lịch hẹn và chuyên viên" icon="calendar">
            <View style={ds.scheduleBox}>
              <Text style={ds.heading}>Thời gian thẩm định dự kiến</Text>
              <Text style={ds.body}>
                {v.scheduledStartAt
                  ? `${date(v.scheduledStartAt)} — ${date(v.scheduledEndAt)}`
                  : "Chưa chọn lịch xác minh."}
              </Text>
              <Text style={ds.small}>Giờ Việt Nam (UTC+7)</Text>
            </View>

            {v.bookingStatus === 1 && (
              <Text style={ds.notice}>
                {remaining > 0
                  ? `Giữ lịch đến ${date(v.reservedUntil)}. Thanh toán trước thời hạn để được xác nhận.`
                  : "Đã hết thời gian giữ lịch. Kiểm tra giao dịch cũ trước khi chọn lại lịch."}
              </Text>
            )}

            {replacing && <Text style={ds.notice}>Thẩm định viên đã hủy lịch. Hệ thống đang xử lý phân công lại theo lịch hẹn ban đầu. Bạn không cần thanh toán lần nữa.</Text>}
            {detail.assignments.filter(a => a.status === 3 && a.cancelledReason).map(a => <View key={a.id} style={ds.meetingBox}><Text style={ds.body}>Lý do hủy: {a.cancelledReason}</Text></View>)}
            <View style={ds.meetingBox}>
              <Text style={ds.body}>
                {detail.meetingEndAt
                  ? `Buổi xác minh kết thúc: ${date(detail.meetingEndAt)}`
                  : detail.meetingStartAt
                    ? `Buổi xác minh bắt đầu: ${date(detail.meetingStartAt)}`
                    : activeAssignment
                      ? "Đã phân công chuyên viên. Vui lòng theo dõi lịch hẹn."
                      : "Chưa có phân công đang hoạt động."}
              </Text>
              {activeAssignment && (
                <Text style={ds.small}>
                  {assignee?.id === assigneeId && assignee?.fullName ? `Thẩm định viên: ${assignee.fullName}. ` : ''}Phân công lúc: {date(activeAssignment.assignedAt)}.
                </Text>
              )}
            </View>

            {meetingState(detail, null, now).canJoin && (
              <Button title="Tham gia buổi thẩm định" disabled={!canAct}
                onPress={() => router.push({ pathname: '/group/verification-meeting/[id]', params: { id } } as never)} />
            )}
            {detail.meetingEndAt && !final && (
              <Text style={ds.notice}>
                Đang chờ chuyên viên hoàn tất kết luận. Kết quả sẽ được cập nhật
                tại đây.
              </Text>
            )}
            {isOwner && projectId &&
              detail.verification.status === 0 &&
              canChooseMeeting(detail) &&
              remaining <= 0 && (
                <Button
                  title="Chọn lịch xác minh"
                  disabled={!canAct}
                  onPress={() =>
                    router.push({
                      pathname: "/group/verification/[id]",
                      params: { id: projectId },
                    } as never)
                  }
                />
              )}
            {isOwner && v.status === 0 && !replacing &&
              (remaining > 0 || detail.payments.length > 0) && (
                <Button
                  title="Xem trạng thái thanh toán"
                  disabled={!canAct}
                  onPress={() =>
                    router.push({
                      pathname: "/group/checkout/[id]",
                      params: { id, projectId },
                    } as never)
                  }
                />
              )}
            {readableDraftAssignments(detail).map(item => (
              <Button key={item.id} title="Xem bản nháp" variant="outline" disabled={!canAct}
                onPress={() => router.push({ pathname: '/group/verification-result/[id]', params: { id, assignmentId: item.id } })} />
            ))}
            <Button
              title={final ? "Xem kết quả thẩm định" : "Xem báo cáo thẩm định"}
              variant="outline"
              disabled={!canAct}
              onPress={() =>
                router.push({
                  pathname: "/group/verification-result/[id]",
                  params: { id },
                } as never)
              }
            />
          </DossierCard>

          {detail.project && <DossierCard title="Dự án dùng để thẩm định" icon="folder">
            {detail.projectSnapshotCapturedAt && <Text style={ds.small}>Lưu phiên bản lúc {date(detail.projectSnapshotCapturedAt)}</Text>}
            {!!detail.project.description && <Text selectable style={ds.body}>{detail.project.description}</Text>}
            {!!detail.project.specialization?.name && <Text style={ds.body}>Chuyên ngành: {detail.project.specialization.name}</Text>}
            <ProjectDossier project={detail.project} onLinkError={setNotice} embedded />
          </DossierCard>}
          {v.status === 3 && (
            <DossierCard title="Thông tin hủy" icon="info">
              <Text style={ds.body}>
                {detail.cancellationReason === "ASSESSOR_CANCELLED_NO_REPLACEMENT" ? "Không có thẩm định viên thay thế phù hợp." : detail.cancellationReason || "Chưa có lý do hiển thị."}
              </Text>
              <Text style={ds.small}>Hủy lúc: {date(detail.cancelledAt)}</Text>
              <Text style={ds.notice}>
                Hủy hồ sơ không tự đồng nghĩa hoàn tiền.
              </Text>
            </DossierCard>
          )}
        </>
      )}

      {detail && detail.payments.some(p => p.refunds?.length) && (
        <DossierCard title="Thông tin hoàn tiền" icon="document">
          {detail.payments.flatMap(p => p.refunds ?? []).map(refund => <View key={refund.id} style={ds.transactionItem}>
            <Text style={ds.body}>{refundStatusLabel(refund.status)}</Text>
            <Text style={ds.txAmount}>{refund.amount.toLocaleString("vi-VN")} ₫</Text>
            <Text style={ds.small}>Lý do: {refundReasonLabel(refund.reason)}</Text>
            {!!refund.completedAt && <Text style={ds.small}>Hoàn tất: {date(refund.completedAt)}</Text>}
          </View>)}
          <Text style={ds.small}>Tiền được hoàn về nguồn thanh toán ban đầu sau đối soát.</Text>
        </DossierCard>
      )}
      {isOwner && detail && (
        <DossierCard title="Lịch sử thanh toán" icon="document">
          {historyLoading && <Text style={ds.small}>Đang tải giao dịch…</Text>}
          {historyError && (
            <>
              <Text accessibilityRole="alert" style={ds.error}>
                {historyError}
              </Text>
              <Button
                title="Thử tải lại giao dịch"
                variant="outline"
                onPress={() => setHistoryRevision((v) => v + 1)}
              />
            </>
          )}
          {history && (
            <>
              {!history.transactions.length && (
                <Text style={ds.body}>Chưa có giao dịch trên trang này.</Text>
              )}
              {history.transactions.map((transaction) => {
                const isPaid = isServicePayment(transaction);
                const isFailed = transaction.status === 2;
                return (
                  <View key={transaction.id} style={ds.transactionItem}>
                    <View style={ds.txRow}>
                      <Text style={ds.txAmount}>
                        {transaction.amountVnd.toLocaleString("vi-VN")} ₫
                      </Text>
                      <View style={[ds.statusPill, isPaid ? ds.pillSuccess : isFailed ? ds.pillDanger : ds.pillActive]}>
                        <Text style={[ds.statusPillText, isPaid ? ds.textSuccess : isFailed ? ds.textDanger : ds.textActive]}>
                          {isDuplicatePayment(transaction) ? 'Thanh toán trùng' : ["Đang chờ", "Thành công", "Thất bại"][transaction.status] ?? "Chưa xác định"}
                        </Text>
                      </View>
                    </View>
                    <Text style={ds.small}>
                      Tạo lúc: {date(transaction.createdAt)}
                      {"\n"}Thanh toán lúc: {date(transaction.paidAt)}
                    </Text>

                    {paymentAmountLines(transaction, transaction.amountVnd).map(line => <Text key={line} style={ds.body}>{line}</Text>)}
                    {!!paymentDiagnosticFor(transaction) && <Text style={ds.notice}>{paymentDiagnosticFor(transaction)}</Text>}
                    {paymentNeedsReview(transaction) && (
                      <Text style={ds.notice}>
                        Giao dịch cần đối soát. Vui lòng liên hệ hỗ trợ trước khi
                        thanh toán tiếp.
                      </Text>
                    )}
                  </View>
                );
              })}
              <View style={ds.row}>
                <Button
                  title="Trang trước"
                  variant="outline"
                  disabled={page <= 1 || historyLoading}
                  onPress={() => setPage((v) => v - 1)}
                />
                <View style={ds.pagePill}>
                  <Text style={ds.pagePillText}>
                    Trang {page} / {Math.max(1, history.totalPages)}
                  </Text>
                </View>
                <Button
                  title="Trang sau"
                  variant="outline"
                  disabled={page >= history.totalPages || historyLoading}
                  onPress={() => setPage((v) => v + 1)}
                />
              </View>
            </>
          )}
          <Text style={ds.small}>
            Thanh toán thành công không đồng nghĩa đạt thẩm định.
          </Text>
        </DossierCard>
      )}

      {isOwner && detail && canCancelVerification(detail) && (
        <View style={ds.actionBottom}>
          <Button
            title="Hủy hồ sơ"
            variant="outline"
            disabled={!canAct}
            onPress={() => setConfirming(true)}
          />
        </View>
      )}

      <Modal
        visible={isOwner && confirming}
        animationType="fade"
        onRequestClose={() => {
          if (!busy) setConfirming(false);
        }}
      >
        <SafeAreaView style={ds.safe}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={ds.content}
            >
              <DossierCard title="Xác nhận hủy hồ sơ" icon="warning">
                <Text style={ds.body}>
                  Nhập lý do hủy. Hệ thống sẽ kiểm tra lại điều kiện trước khi
                  xác nhận. Hủy hồ sơ không tự đồng nghĩa hoàn tiền.
                </Text>
                <TextInput
                  accessibilityLabel="Lý do hủy hồ sơ"
                  placeholder="Nhập lý do hủy"
                  multiline
                  maxLength={2000}
                  value={reason}
                  onChangeText={setReason}
                  editable={!busy}
                  style={ds.input}
                />
                <Text style={ds.small}>{reason.length}/2000 ký tự</Text>
                {notice && (
                  <Text accessibilityRole="alert" style={ds.notice}>
                    {notice}
                  </Text>
                )}
                <Button
                  title="Xác nhận hủy hồ sơ"
                  loading={busy}
                  disabled={!reason.trim() || !canAct}
                  onPress={cancel}
                />
                <Button
                  title="Giữ hồ sơ"
                  variant="outline"
                  disabled={busy}
                  onPress={() => setConfirming(false)}
                />
              </DossierCard>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </DossierLayout>
  );
}

import type { VerificationDetail } from '@/types/project-verification';

export function awaitingReplacement(detail: VerificationDetail | null | undefined) {
  if (!detail || detail.verification.status !== 0 || detail.verification.bookingStatus !== 2 ||
      detail.assignments.some(a => a.status === 0 || a.status === 2)) return false;
  const latest = [...detail.assignments].sort((a, b) =>
    (Date.parse(b.assignedAt ?? b.updatedAt ?? '') || 0) - (Date.parse(a.assignedAt ?? a.updatedAt ?? '') || 0))[0];
  return latest?.status === 3 && !!latest.cancelledReason?.trim();
}
export function refundStatusLabel(status: number) {
  return ['Chờ xử lý hoàn tiền', 'Đã hoàn tiền', 'Hoàn tiền thất bại'][status] ?? 'Trạng thái hoàn tiền chưa xác định';
}
export function isVerificationOwner(detail: VerificationDetail | null | undefined, profileId: string | null | undefined) {
  const ownerId = detail?.project?.ownerUserId ?? detail?.project?.leaderId;
  return !!ownerId && !!profileId && ownerId.toLowerCase() === profileId.toLowerCase();
}

export function readableDraftAssignments(detail: VerificationDetail | null | undefined) {
  if (!detail || detail.verification.status !== 0 || detail.finalResult?.finalizedAt) return [];
  return detail.assignments.filter(item => item.hasReportDraft && !item.report && (item.status === 0 || item.status === 2));
}

export function canCancelVerification(detail: VerificationDetail, now = Date.now()) {
  const v = detail.verification;
  return v.status === 0 && !detail.finalResult?.finalizedAt && detail.assignments.length === 0 &&
    !detail.meetingStartAt && !detail.meetingEndAt &&
    (!v.scheduledStartAt || Date.parse(v.scheduledStartAt) > now || v.bookingStatus === 3 ||
      (v.bookingStatus === 1 && !!v.reservedUntil && Date.parse(v.reservedUntil) <= now));
}

export function dossierSteps(detail: VerificationDetail) {
  const v = detail.verification;
  const final = v.status === 1 || v.status === 2;
  const paid = detail.payments.some(p => p.status === 1);
  const review = detail.payments.some(p => p.requiresManualReview);
  const bookingConfirmed = v.bookingStatus === 2;
  const paymentProgress = paid
    ? review ? 'Đã thanh toán · Cần hỗ trợ đối soát và xử lý lịch hẹn'
      : bookingConfirmed ? 'Đã thanh toán và xác nhận lịch'
      : 'Đã thanh toán · Chờ xác nhận lịch'
    : review ? 'Giao dịch cần đối soát · Vui lòng liên hệ hỗ trợ'
      : bookingConfirmed ? 'Đã xác nhận lịch · Chờ thanh toán'
      : 'Chưa hoàn tất';
  return [
    { title: 'Tạo hồ sơ', done: true },
    { title: 'Xác nhận lịch và thanh toán', done: bookingConfirmed && paid && !review, statusText: paymentProgress },
    { title: 'Phân công chuyên viên', done: detail.assignments.some(a => [0, 1, 2].includes(a.status)), statusText: awaitingReplacement(detail) ? 'Chờ phân công lại' : undefined },
    { title: 'Buổi xác minh', done: !!detail.meetingEndAt },
    { title: 'Kết luận thẩm định', done: final },
  ];
}

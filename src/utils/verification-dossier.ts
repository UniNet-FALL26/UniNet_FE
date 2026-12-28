import type { PaymentAmounts, VerificationDetail, VerificationPayment, VerificationTransaction } from '@/types/project-verification';

type PaymentState = PaymentAmounts & { status: number; amount?: number; amountVnd?: number; diagnosticCode?: string | null; failureReason?: string | null; requiresReview?: boolean; reconciliationRequired?: boolean; requiresManualReview?: boolean };
export const paymentCode = (payment?: PaymentState | null) => payment?.diagnosticCode ?? payment?.failureReason ?? null;
export const isDuplicatePayment = (payment?: PaymentState | null) => paymentCode(payment) === 'DUPLICATE_PAYMENT_REVIEW_REQUIRED';
export const isClosedRefund = (payment?: PaymentState | null) => payment?.status === 2 && paymentCode(payment) === 'CLOSED_PAYMENT_REFUND_REQUIRED';
export const isPartialPayment = (payment?: PaymentState | null) => payment?.status === 0 && (paymentCode(payment) === 'PARTIAL_PAYMENT_PENDING' || (payment.paidAmount ?? 0) > 0);
export function isPendingFullyFunded(payment?: PaymentState | null) {
  if (payment?.status !== 0 || payment.paidAmount == null || payment.paidAmount <= 0) return false;
  const fee = payment.amountVnd ?? payment.amount;
  return payment.remainingAmount === 0 || (fee != null && fee > 0 && payment.paidAmount >= fee);
}
export const hasPendingFullyFunded = (detail: VerificationDetail, transaction?: VerificationTransaction | null) => isPendingFullyFunded(transaction) || detail.payments.some(isPendingFullyFunded);
export const isServicePayment = (payment?: PaymentState | null) => payment?.status === 1 && !isDuplicatePayment(payment);
export function paymentNeedsReview(payment?: PaymentState | null) {
  if (!payment || isDuplicatePayment(payment) || isClosedRefund(payment)) return false;
  const code = paymentCode(payment);
  // PayOS marks a live partial checkout reconciliationRequired; that alone does not close it.
  if (payment.status === 0 && code === 'PARTIAL_PAYMENT_PENDING' && !payment.requiresReview && !payment.requiresManualReview) return false;
  return !!(payment.requiresReview || payment.requiresManualReview || payment.reconciliationRequired || (payment.status === 0 && code) ||
    (code && ['PARTIAL_PAYMENT_REVIEW_REQUIRED', 'CLOSED_PAYMENT_RECONCILIATION_REQUIRED', 'PAYMENT_DATA_MISMATCH', 'PAYMENT_RECONCILIATION_REQUIRED', 'PAYMENT_PENDING', 'LATE_PAYMENT_REVIEW_REQUIRED', 'BOOKING_PAYMENT_REVIEW_REQUIRED'].includes(code)));
}
export const hasServicePayment = (detail: VerificationDetail, transaction?: VerificationTransaction | null) => isServicePayment(transaction) || detail.payments.some(isServicePayment);
export const hasPaymentReview = (detail: VerificationDetail, transaction?: VerificationTransaction | null) => paymentNeedsReview(transaction) || detail.payments.some(paymentNeedsReview) ||
  (!hasServicePayment(detail, transaction) && (isDuplicatePayment(transaction) || detail.payments.some(isDuplicatePayment)));
export const paymentDiagnosticLabel = (code?: string | null) => ({
  PARTIAL_PAYMENT_PENDING: 'Đã thanh toán một phần', CLOSED_PAYMENT_REFUND_REQUIRED: 'Link đã đóng, đang xử lý hoàn tiền',
  PARTIAL_PAYMENT_REVIEW_REQUIRED: 'Giao dịch thiếu cũ cần đối soát', CLOSED_PAYMENT_RECONCILIATION_REQUIRED: 'Cần xác nhận số tiền thực nhận',
  PAYMENT_DATA_MISMATCH: 'Dữ liệu thanh toán không khớp, cần đối soát', PAYMENT_RECONCILIATION_REQUIRED: 'Cần xử lý giao dịch trước khi đổi lịch', PAYMENT_PENDING: 'Cần xử lý giao dịch trước khi đổi lịch',
  BOOKING_ALREADY_PAID: 'Đã thanh toán, không thể đổi lịch', VERIFICATION_ALREADY_PAID: 'Đã thanh toán, không thể đổi lịch',
  VERIFICATION_LOCKED: 'Hồ sơ đã được phân công hoặc khóa chỉnh sửa', MEETING_SLOT_UNAVAILABLE: 'Lịch không còn khả dụng, vui lòng chọn lịch khác',
  LATE_PAYMENT_REVIEW_REQUIRED: 'Đã nhận tiền nhưng cần Admin xử lý lịch', BOOKING_PAYMENT_REVIEW_REQUIRED: 'Đã nhận tiền nhưng cần Admin xử lý lịch', DUPLICATE_PAYMENT_REVIEW_REQUIRED: 'Thanh toán trùng, đang xử lý hoàn tiền',
} as Record<string, string>)[code ?? ''];
export const paymentDiagnosticFor = (payment?: PaymentState | null) => isPendingFullyFunded(payment) && paymentCode(payment) === 'PARTIAL_PAYMENT_PENDING' ? 'Đã nhận đủ phí, chờ xác nhận thanh toán' : paymentDiagnosticLabel(paymentCode(payment));
export const refundReasonLabel = (reason: string) => ({ VERIFICATION_OVERPAYMENT: 'Hoàn tiền chuyển dư', VERIFICATION_CLOSED_PAYMENT: 'Hoàn tiền thực nhận của link đã đóng', VERIFICATION_DUPLICATE_PAYMENT: 'Hoàn khoản thanh toán trùng', ASSESSOR_CANCELLED_NO_REPLACEMENT: 'Không có thẩm định viên thay thế' } as Record<string, string>)[reason] ?? reason;
export const formatPaymentMoney = (value: number) => `${value.toLocaleString('vi-VN')} đ`;
export function paymentAmountLines(payment: PaymentAmounts, fee?: number | null, hideUnknown = false) {
  if (payment.paidAmount == null || !Number.isFinite(payment.paidAmount) || payment.paidAmount < 0) return hideUnknown ? [] : ['Chưa xác nhận số tiền thực nhận'];
  const remaining = payment.remainingAmount ?? (fee == null ? null : Math.max(0, fee - payment.paidAmount));
  const excess = payment.excessAmount ?? (fee == null ? null : Math.max(0, payment.paidAmount - fee));
  return [`Đã nhận ${formatPaymentMoney(payment.paidAmount)}${remaining != null && remaining > 0 ? ` — còn thiếu ${formatPaymentMoney(remaining)}` : ''}`, ...(excess != null && excess > 0 ? [`Tiền chuyển dư: ${formatPaymentMoney(excess)}`] : [])];
}
export function paymentRefundStatus(payment: VerificationPayment | undefined, reason: string) {
  const refunds = payment?.refunds?.filter(r => r.reason === reason) ?? [];
  return refunds.length ? refunds.map(r => `${refundStatusLabel(r.status)}: ${formatPaymentMoney(r.amount)}`).join(' · ') : 'Đang chờ thông tin xử lý hoàn tiền';
}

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
  const paid = hasServicePayment(detail);
  const review = hasPaymentReview(detail);
  const bookingConfirmed = v.bookingStatus === 2;
  const paymentProgress = !paid && !review && hasPendingFullyFunded(detail) ? 'Đã nhận đủ phí — chờ xác nhận thanh toán' : !paid && !review && detail.payments.some(isPartialPayment) ? 'Đã thanh toán một phần' : paid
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

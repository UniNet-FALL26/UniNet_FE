import type { VerificationDetail, VerificationTransaction } from '@/types/project-verification';
import { awaitingReplacement, refundStatusLabel, hasPaymentReview, hasServicePayment, hasPendingFullyFunded, isClosedRefund, isDuplicatePayment, isPartialPayment, paymentAmountLines } from './verification-dossier';
import { canChooseMeeting, holdSeconds } from '@/utils/verification-booking';

export function canCreateCheckout(detail: VerificationDetail, transaction: VerificationTransaction | null, now: number) {
  return canChooseMeeting(detail, now) && holdSeconds(detail, now) > 0 &&
    !detail.payments.some(p => p.status === 0) && !hasPaymentReview(detail, transaction) && !hasServicePayment(detail, transaction) &&
    (!transaction || transaction.status === 2);
}
export function canRenewExpiredCheckout(detail: VerificationDetail, transaction: VerificationTransaction | null, now: number) {
  const v = detail.verification;
  if (transaction?.status === 2 && holdSeconds(detail, now) > 0 && !detail.payments.some(p => p.status === 0)) return false;
  const expired = (v.reservedUntil != null && Date.parse(v.reservedUntil) <= now) ||
    (transaction?.expiredAt != null && Date.parse(transaction.expiredAt) <= now);
  return expired && v.status === 0 && !detail.finalResult?.finalizedAt && [1, 3].includes(v.bookingStatus) &&
    !detail.meetingStartAt && !detail.meetingEndAt && detail.assignments.length === 0 &&
    !hasServicePayment(detail, transaction) && !hasPaymentReview(detail, transaction) && !hasPendingFullyFunded(detail, transaction) &&
    (!transaction || transaction.status !== 1);
}
export function canEditCheckoutSchedule(detail: VerificationDetail, transaction: VerificationTransaction | null, now: number) {
  return canChooseMeeting(detail, now) && !hasServicePayment(detail, transaction) && !hasPaymentReview(detail, transaction) && !hasPendingFullyFunded(detail, transaction) && (!isPartialPayment(transaction) || (holdSeconds(detail, now) <= 0 && !!transaction?.expiredAt && Date.parse(transaction.expiredAt) <= now));
}
function canPresentPayment(transaction: VerificationTransaction | null, detail: VerificationDetail, now: number) {
  if (!transaction || transaction.status !== 0 || hasPaymentReview(detail, transaction) ||
    detail.verification.status !== 0 || detail.finalResult?.finalizedAt || detail.assignments.length > 0 || detail.meetingStartAt || detail.meetingEndAt || !(holdSeconds(detail, now) > 0) ||
    hasServicePayment(detail, transaction) || hasPendingFullyFunded(detail, transaction) || detail.payments.some(p => p.status === 0 && p.transactionId && p.transactionId !== transaction.id) ||
    !transaction.expiredAt || !(Date.parse(transaction.expiredAt) > now) ||
    Date.parse(transaction.expiredAt) !== Date.parse(detail.verification.reservedUntil ?? '')) return false;
  return true;
}

export function checkoutLink(transaction: VerificationTransaction | null, detail: VerificationDetail, now: number) {
  if (!canPresentPayment(transaction, detail, now) || !transaction?.checkoutUrl) return null;
  try {
    const url = new URL(transaction.checkoutUrl);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
export function paymentQrPayload(transaction: VerificationTransaction | null, detail: VerificationDetail, now: number) {
  if (!canPresentPayment(transaction, detail, now)) return null;
  const payload = transaction?.qrCode;
  return typeof payload === 'string' && payload.trim().length > 0 && payload.length <= 4096 ? payload : null;
}
export function paymentPresentation(detail: VerificationDetail, transaction: VerificationTransaction | null, now: number) {
  if (awaitingReplacement(detail)) return { title: 'Chờ phân công lại', message: 'Lịch đã được xác nhận. Hệ thống đang tìm thẩm định viên thay thế. Bạn không cần thanh toán lại.' };
  if (detail.verification.status === 3) {
    const refunds = detail.payments.flatMap(p => p.refunds ?? []);
    return { title: 'Hồ sơ đã hủy', message: refunds.length ? refunds.map(r => refundStatusLabel(r.status)).join(' · ') : 'Không thể tiếp tục thanh toán cho hồ sơ đã hủy.' };
  }
  if (hasPaymentReview(detail, transaction)) return { title: isDuplicatePayment(transaction) ? 'Thanh toán trùng, đang xử lý hoàn tiền' : 'Thanh toán cần đối soát', message: hasServicePayment(detail, transaction)
    ? 'Đã ghi nhận thanh toán nhưng lịch hẹn cần được hỗ trợ xử lý. Vui lòng liên hệ hỗ trợ, không thanh toán thêm.'
    : 'Giao dịch cần được hỗ trợ đối soát và xử lý lịch hẹn. Vui lòng liên hệ hỗ trợ, không thanh toán thêm.' };
  const paid = hasServicePayment(detail, transaction);
  if (paid) return detail.verification.bookingStatus === 2
    ? { title: 'Thanh toán thành công', message: 'Hệ thống đã xác nhận thanh toán và lịch hẹn. Hồ sơ đang chờ bước xác minh tiếp theo.' }
    : { title: 'Đã ghi nhận thanh toán', message: 'Lịch hẹn chưa được xác nhận đồng bộ. Vui lòng kiểm tra lại hoặc liên hệ hỗ trợ, không thanh toán thêm.' };
  if (hasPendingFullyFunded(detail, transaction)) return { title: 'Đã nhận đủ phí — chờ xác nhận', message: 'PayOS chưa xác nhận thanh toán thành công. Vui lòng chờ đối soát, không chuyển thêm tiền hoặc đổi lịch.' };
  if (isClosedRefund(transaction)) return { title: 'Checkout đã đóng — đang xử lý hoàn tiền', message: 'Khoản thực nhận của giao dịch cũ sẽ được xử lý hoàn tiền. Bạn có thể đặt lịch hoặc thanh toán lại khi lịch khả dụng.' };
  if (canRenewExpiredCheckout(detail, transaction, now)) return { title: 'Đường dẫn thanh toán đã hết hạn', message: 'Bấm "Thanh toán lại" để kiểm tra giao dịch cũ và giữ lại khung giờ nếu còn chỗ.' };
  if (isPartialPayment(transaction)) return { title: 'Đã thanh toán một phần', message: `${paymentAmountLines(transaction!, transaction!.amountVnd)[0]}. Tiếp tục dùng link hiện tại trong thời hạn; không tạo giao dịch mới hoặc đổi lịch.` };
  if (transaction?.status === 0 || detail.payments.some(p => p.status === 0)) return { title: 'Đang chờ xác nhận thanh toán', message: 'Nếu đã trả tiền, hãy chờ hệ thống cập nhật. Đóng PayOS hoặc quay lại ứng dụng chưa xác nhận kết quả giao dịch.' };
  if (holdSeconds(detail, now) <= 0) return { title: 'Chưa có lịch giữ còn hiệu lực', message: 'Chọn lại lịch trước khi thanh toán. Không sử dụng đường dẫn thanh toán đã hết hạn.' };
  if (transaction?.status === 2) return { title: 'Thanh toán chưa thành công', message: 'Bạn có thể thử thanh toán lại khi lịch giữ vẫn còn hiệu lực.' };
  return { title: 'Sẵn sàng thanh toán', message: 'Kiểm tra thông tin rồi mở PayOS để thanh toán.' };
}

import type { AssessmentResult } from '@/services/assessor.service';
import { awaitingReplacement, hasPaymentReview, hasServicePayment, hasPendingFullyFunded, isPartialPayment } from './verification-dossier';
import type { VerificationDetail } from '@/types/project-verification';

export function verificationTotalScoreLabel(totalScore: number | null | undefined): string {
  return typeof totalScore === 'number' && Number.isFinite(totalScore)
    ? `${totalScore.toLocaleString('vi-VN', { maximumFractionDigits: 4 })}/100`
    : 'Chưa có tổng điểm';
}

export function unassessedItemReasons(assessment: AssessmentResult | null | undefined): { label: string; reason: string }[] {
  if (!assessment) return [];
  const scoreReasons = (assessment.scores ?? [])
    .filter(item => item.score === null && !!item.reason?.trim())
    .map(item => ({
      label: assessment.rubric?.criteria?.find(c => c.code === item.code)?.name ?? item.code,
      reason: item.reason.trim(),
    }));
  const conditionReasons = (assessment.conditions ?? [])
    .filter(item => item.passed === null && !!item.reason?.trim())
    .map(item => ({
      label: assessment.rubric?.conditions?.find(c => c.code === item.code)?.description ?? item.code,
      reason: item.reason.trim(),
    }));
  return [...scoreReasons, ...conditionReasons];
}

export function level2Label(detail: VerificationDetail | null, eligible: boolean) {
  if (!detail) return eligible ? 'Có thể đăng ký thẩm định' : 'Chưa đủ điều kiện thẩm định';
  const v = detail.verification;
  if (v.status === 1) return 'Đạt thẩm định';
  if (v.status === 2) return 'Không đạt thẩm định';
  if (v.status === 3) return 'Hồ sơ đã hủy';
  if (v.status !== 0 || hasPaymentReview(detail) || v.bookingStatus === 5) return 'Cần hỗ trợ xử lý';
  if (awaitingReplacement(detail)) return 'Chờ phân công lại';
  if (detail.meetingEndAt) return 'Buổi xác minh đã kết thúc — chờ kết luận';
  if (detail.assignments.some(a => a.status === 0 || a.status === 2)) return 'Đã phân công — xem lịch hẹn';
  if (hasServicePayment(detail)) return v.bookingStatus === 2 ? 'Đã thanh toán - chờ phân công' : 'Chờ xử lý lịch sau thanh toán';
  if (hasPendingFullyFunded(detail)) return 'Đã nhận đủ phí - chờ xác nhận';
  if (detail.payments.some(isPartialPayment)) return 'Đã thanh toán một phần';
  if (detail.payments.some(p => p.status === 0)) return 'Đang chờ thanh toán hoặc xác nhận';
  if (v.bookingStatus === 3 || (v.bookingStatus === 1 && v.reservedUntil && Date.parse(v.reservedUntil) <= Date.now())) return 'Hết thời gian giữ lịch';
  if (v.bookingStatus === 4) return 'Lịch hẹn đã hủy';
  if (detail.payments.some(p => p.status === 2)) return 'Thanh toán chưa thành công';
  if (v.bookingStatus === 1) return 'Đã giữ lịch — chờ thanh toán';
  return v.bookingStatus === 0 ? 'Chưa chọn lịch' : 'Cần hỗ trợ xử lý';
}

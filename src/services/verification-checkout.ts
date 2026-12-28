import { projectVerificationService } from '@/services/project-verification.service';
import { verificationPaymentService } from '@/services/verification-payment.service';
import { isServicePayment, paymentNeedsReview } from '@/utils/verification-dossier';

export async function loadVerificationCheckout(verificationId: string, signal?: AbortSignal) {
  const [detail, history] = await Promise.all([
    projectVerificationService.detail(verificationId, signal),
    verificationPaymentService.history(verificationId, signal),
  ]);
  if (typeof detail.verification.id !== 'string' || detail.verification.id.toLowerCase() !== verificationId.toLowerCase()) throw new Error('Hồ sơ thanh toán không khớp. Vui lòng tải lại.');
  // Detail contains all payment summaries: do not miss an older Pending/Success behind page one.
  const recent = [...detail.payments].reverse();
  const important = recent.find(isServicePayment) ?? recent.find(paymentNeedsReview) ?? recent.find(p => p.status === 0);
  const transactionId = important?.transactionId ?? history.transactions[0]?.id;
  const transaction = transactionId ? await verificationPaymentService.get(verificationId, transactionId, signal) : null;
  const packageData = (!transaction || transaction.status === 2) && detail.packageId
    ? await verificationPaymentService.package(detail.packageId, signal) : null;
  return { detail, transaction, packageData };
}

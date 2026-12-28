import type { AssessmentResult, AssessmentRubric, AssessorProject } from '@/services/assessor.service';

export type VerificationStatus = 0 | 1 | 2 | 3;
export type ConcludedVerificationStatus = 1 | 2;
export const CONCLUDED_VERIFICATION_STATUSES = [1, 2] as const;
export function isConcludedVerificationStatus(status: number | null | undefined): status is ConcludedVerificationStatus {
  return status === 1 || status === 2;
}

export type ProjectEvidenceSnapshot = { content: string; documents: { id: string; uploadedFileId: string; fileUrl: string; publicId: string; resourceType: string; fileName: string; format: string; sizeBytes: number }[] };
// These are the public evidence API enums, not ProjectModerationStatus.
export enum EvidenceModerationStatus { Pending, Processing, Passed, Rejected, NeedsEvidence, Error }
export type EvidenceCheck = {
  projectTaskId: string | null; taskReportId: string | null; projectEvidenceDocumentId?: string | null; taskEvidenceId: string | null;
  kind: string; url: string | null; status: number; reason: string;
  provider: string; checkedAt: string; errorCode: string | null; transient: boolean;
};
export type EvidenceModeration = {
  id: string; projectId: string; version: number; status: EvidenceModerationStatus;
  isCurrent: boolean; createdAt: string; completedAt: string | null;
  summary: string | null; lastErrorCode: string | null;
  source: { projectEvidence?: ProjectEvidenceSnapshot | null; tasks: { projectTaskId: string; reports: { taskReportId: string; version: number; content: string; evidence: { taskEvidenceId: string; fileName: string | null; fileUrl?: string }[] }[] }[] };
  policy: { version: string | null };
  attempts: { number: number; transient: boolean; errorCode: string | null; results: EvidenceCheck[] }[];
};
export type VerificationMeetingReminder = { startAt: string; remindAt: string; endAt: string };
export type Verification = {
  projectVersion?: number | null;
  meetingReminder?: VerificationMeetingReminder | null;
  bookingConfirmedAt?: string | null;
  projectId?: string; projectTitle?: string; submittedAt?: string; createdAt?: string; updatedAt?: string;
  id: string; status: VerificationStatus; bookingStatus: number; reservedUntil: string | null;
  scheduledStartAt: string | null; scheduledEndAt: string | null;
};
export type VerificationPage = { page: number; pageSize: number; totalPages: number; totalItems: number; verifications: Verification[] };
export type VerificationRefund = { id: string; amount: number; status: number; reason: string; completedAt: string | null };
export type PaymentAmounts = { paidAmount?: number | null; remainingAmount?: number | null; excessAmount?: number | null };
export type VerificationPayment = PaymentAmounts & { transactionId?: string; amount?: number; status: number; requiresManualReview: boolean; failureReason?: string | null; refunds?: VerificationRefund[] };
export type VerificationDetail = {
  project?: AssessorProject;
  projectSnapshotCapturedAt?: string | null;
  assessmentRubric?: AssessmentRubric | null;
  finalResult?: VerificationFinalResult | null;
  cancellationReason?: string | null; cancelledAt?: string | null;
  packageId?: string;
  meetingStartAt?: string | null;
  verification: Verification; meetingEndAt: string | null;
  assignments: { id: string; status: number; assignedAt?: string; assignedToUserId?: string; assignedToFullName?: string | null; cancelledReason?: string | null; updatedAt?: string | null; hasReportDraft?: boolean; report?: VerificationReport | null }[];
  payments: VerificationPayment[];
};
export type VerificationReport = {
  id: string; assignmentId: string; findings: string | null;
  recommendations: string | null; submittedAt: string; submittedByUserId?: string | null;
  outcome?: number | null; assessment?: AssessmentResult | null;
};
export type VerificationFinalResult = {
  status: VerificationStatus; finalizedAt: string | null; finalizedByUserId: string | null; reports: VerificationReport[];
};
export type VerificationTransaction = PaymentAmounts & {
  diagnosticCode?: string | null;
  qrCode?: string | null;
  id: string; verificationId: string; packageId: string; amountVnd: number; currency: string;
  status: number; checkoutUrl: string | null; paidAt: string | null; expiredAt: string | null;
  createdAt: string; updatedAt: string; reconciliationRequired: boolean; requiresReview: boolean;
};
export type VerificationTransactions = { page: number; totalPages: number; totalItems: number; transactions: VerificationTransaction[] };
export type VerificationPackage = { id: string; name: string; code: string; type: number; role: number; price: number; durationInDays: number | null; isActive: boolean };
export type MeetingSlot = { startAt: string; endAt: string; remainingCapacity: number };
export type MeetingSlots = { timeZoneId: string; slots: MeetingSlot[] };

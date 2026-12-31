import { API_URL } from '@/constants/config';
import type { DraftData } from '@/types/external-project-draft';
import type { ProjectLeader, ProjectSpecialization } from '@/types/project';
import type { HubDetails, HubRecruitment } from '@/types/project-hub';
import { ApiError, apiRequest } from '@/services/api';
export interface AssessorAssignment { id: string; projectVerificationId: string; assignedToUserId: string; status: number; assignedAt: string; assignmentDueAt: string | null; reportDueAt: string | null; reportDueAtIsEstimated?: boolean; reportReminder?: { assignmentId: string; remindAt: string; dueAt: string; isOverdue: boolean } | null; scheduledStartAt: string | null; scheduledEndAt: string | null; meetingStartAt: string | null; meetingEndAt: string | null; completedAt: string | null; replacementReason: string | null; cancelledReason?: string | null; updatedAt?: string | null; replacedAt?: string | null }
export interface AssignmentUser { userId: string; fullName: string | null; avatarUrl: string | null; nickname: string | null }
export interface AssignmentProjectMember extends AssignmentUser { role: string | null; status: number; joinedAt: string | null }
export interface AssignmentProjectSkill { skillId: string; skillName: string; category: string | null; iconUrl: string | null; minLevel: number | null }
export interface AssessorProject {
  id: string; title: string; projectField: string; description: string; status: number;
  leaderId: string | null; leader?: ProjectLeader | null; ownerUserId?: string | null;
  skills?: AssignmentProjectSkill[]; members?: AssignmentProjectMember[];
  imageUrl?: string | null; logoUrl?: string | null; specialization?: ProjectSpecialization | null;
  technologies?: string[] | null; recruitment?: HubRecruitment | null;
  details?: Partial<HubDetails> | null; externalDetails?: DraftData | null;
}
export interface AssessmentRubric { code: string; version: string; passingScore: number; criteria: { code: string; name: string; weight: number }[]; conditions: { code: string; description: string }[] }
export interface AssessmentInput { rubricVersion: string; scores: { code: string; score: number | null; reason: string; evidence?: string | null }[]; conditions: { code: string; passed: boolean | null; reason: string }[] }
export type DraftAssessment = {
  rubricVersion?: string | null;
  scores?: (Partial<AssessmentInput['scores'][number]> & { code: string })[] | null;
  conditions?: (Partial<AssessmentInput['conditions'][number]> & { code: string })[] | null;
};
export interface SaveReportDraftRequest {
  findings: string | null;
  recommendations: string | null;
  assessment: DraftAssessment | null;
}
export interface SubmitReportRequest {
  assignmentId: string;
  findings: string;
  recommendations: string;
  assessment: {
    rubricVersion: string;
    scores: { code: string; score: number; reason: string; evidence?: string }[];
    conditions: { code: string; passed: boolean; reason: string }[];
  };
}
export interface ReportDraftResponse { assignmentId: string; draft: SaveReportDraftRequest; savedAt: string }
export interface AssessmentResult extends Omit<AssessmentInput, 'rubricVersion'> { rubric: AssessmentRubric; totalScore: number | null; outcome: number }
export interface AssignmentReport {
  id: string;
  assignmentId: string;
  findings: string | null;
  recommendations: string | null;
  outcome: number | null;
  submittedByUserId: string | null;
  submittedAt: string;
  assessment: AssessmentResult | null;
}
export interface ReportResponse extends AssignmentReport { projectVerificationId: string; submittedByUserId: string }
export interface AssignmentDetail { projectVersion?: number | null; projectSnapshotCapturedAt?: string | null; assignedToUser?: AssignmentUser | null; assignment: AssessorAssignment; project: AssessorProject; report: AssignmentReport | null; assessmentRubric: AssessmentRubric | null }
export interface AssignmentPage { page: number; pageSize: number; totalItems: number; totalPages: number; assignments: AssessorAssignment[] }
export type MeetingProvider = "Jitsi" | "GoogleMeet";
export interface AssessorMeeting { provider?: MeetingProvider | null; availableProviders?: MeetingProvider[]; roomName?: string | null; assignmentId: string; scheduledStartAt: string | null; scheduledEndAt: string | null; meetingStartAt: string | null; meetingEndAt: string | null; joinUrl: string | null }
export interface CountComparison { currentCount: number; previousCount: number; difference: number; growthPercentage: number | null }
export interface StatisticsPeriod { currentStart: string; currentEndExclusive: string; previousStart: string; previousEndExclusive: string }
export interface AssessorStatistics {
  assessorId: string; fullName: string; timeZone: string; asOf: string;
  weekPeriod: StatisticsPeriod; monthPeriod: StatisticsPeriod;
  weekly: CountComparison; monthly: CountComparison; completedWeekly: CountComparison; completedMonthly: CountComparison;
  workload: { activeCount: number; overdueCount: number };
}
export interface AvailabilitySlot { id: string; startAt: string; endAt: string }

const reportErrors: Record<string, string> = {
  JITSI_UNAVAILABLE: 'Jitsi hiện không khả dụng. Hãy thử Google Meet nếu đã được cấu hình.',
  GOOGLE_MEET_NOT_CONFIGURED: 'Google Meet chưa được cấu hình.',
  GOOGLE_MEET_UNAVAILABLE: 'Không thể tạo phòng Google Meet. Vui lòng thử lại.',
  MEETING_CONFLICT: 'Phòng họp đã thay đổi. Vui lòng tải lại.',
  INVALID_MEETING_PROVIDER: 'Nền tảng phòng họp không hợp lệ.',
  VERIFICATION_COMMISSION_SNAPSHOT_MISSING: 'Giao dịch lịch sử chưa có thông tin hoa hồng. Vui lòng liên hệ bộ phận kế toán để đối soát.',
  INVALID_CANCEL_REASON: 'Lý do hủy phải có từ 1 đến 2.000 ký tự.',
  ASSIGNMENT_CONFLICT: 'Phân công vừa thay đổi. Vui lòng tải lại và kiểm tra trạng thái.',
  ASSIGNMENT_NOT_FOUND: 'Không tìm thấy phân công thẩm định hoặc bạn không còn được phân công.',
  REPORT_NOT_FOUND: 'Không tìm thấy báo cáo thẩm định.',
  ASSIGNMENT_LOCKED: 'Phân công này đã đóng hoặc đã được thay thế.',
  VERIFICATION_LOCKED: 'Hồ sơ đã kết thúc xử lý và không thể sửa báo cáo.',
  FORBIDDEN: 'Bạn không có quyền truy cập báo cáo này.',
  UNAUTHORIZED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  RUBRIC_NOT_ASSIGNED: 'Hồ sơ chưa được gắn bộ tiêu chí. Vui lòng liên hệ quản trị viên trước khi gửi báo cáo.',
  RUBRIC_VERSION_MISMATCH: 'Phiên bản bộ tiêu chí đã thay đổi. Vui lòng kiểm tra lại điểm, điều kiện và nhận xét trước khi gửi.',
  INVALID_CRITERIA: 'Cần chấm mỗi tiêu chí của hồ sơ đúng một lần.',
  INVALID_CONDITIONS: 'Cần đánh giá mỗi điều kiện bắt buộc của hồ sơ đúng một lần.',
  CRITERION_SCORE_REQUIRED: 'Vui lòng nhập điểm cho tất cả tiêu chí.',
  INVALID_CRITERION_SCORE: 'Điểm phải từ 0 đến 100 và có tối đa hai chữ số thập phân.',
  INVALID_CRITERION_REASON: 'Nhận xét của mỗi tiêu chí phải có từ 1 đến 4.000 ký tự.',
  INVALID_CRITERION_EVIDENCE: 'Minh chứng của mỗi tiêu chí được chứa tối đa 4.000 ký tự.',
  CONDITION_DECISION_REQUIRED: 'Vui lòng chọn kết quả cho tất cả điều kiện bắt buộc.',
  INVALID_CONDITION_REASON: 'Nhận xét của mỗi điều kiện phải có từ 1 đến 4.000 ký tự.',
  ASSESSMENT_REQUIRED: 'Vui lòng hoàn tất bảng đánh giá trước khi gửi.',
  MEETING_NOT_STARTED: 'Buổi thẩm định chưa bắt đầu. Bạn có thể lưu bản nháp trong lúc chờ.',
  REPORT_EXISTS: 'Hồ sơ đã có báo cáo chính thức.',
  REPORT_CONFLICT: 'Báo cáo vừa được cập nhật. Vui lòng tải lại hồ sơ rồi thử lại.',
  INVALID_DRAFT_ASSESSMENT: 'Dữ liệu chấm trong bản nháp không hợp lệ.',
  REPORT_DRAFT_TOO_LARGE: 'Bản nháp vượt quá dung lượng cho phép.',
};

export function reportErrorMessage(cause: unknown, fallback: string) {
  if (cause instanceof ApiError) {
    const message = reportErrors[cause.code ?? ''];
    if (message) return message;
  }
  return cause instanceof Error ? cause.message : fallback;
}

const draftPath = (id: string) => `/reports/assignments/${encodeURIComponent(id)}/draft`;
export const assessorService = {
  statistics: (signal?: AbortSignal) => apiRequest<AssessorStatistics>(`${API_URL.endsWith('/api') ? '' : '/api'}/assignments/me/statistics`, { signal, feedback: false }),
  list: (page: number, status: number | undefined, signal?: AbortSignal) => apiRequest<AssignmentPage>(`/assignments/me?page=${page}&pageSize=10${status === undefined ? '' : `&status=${status}`}`, { signal }),
  detail: (id: string, signal?: AbortSignal, feedback?: false) => apiRequest<AssignmentDetail>(`/assignments/${encodeURIComponent(id)}`, { signal, feedback }),
  cancel: (id: string, reason: string) => apiRequest<AssessorAssignment>(`/assignments/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }), feedback: false }),
  meeting: (id: string, signal?: AbortSignal) => apiRequest<AssessorMeeting>(`/assignments/${encodeURIComponent(id)}/meeting`, { signal, feedback: false }),
  createMeeting: (id: string) => apiRequest<AssessorMeeting>(`/assignments/${encodeURIComponent(id)}/meeting`, { method: 'POST', feedback: false }),
  switchMeetingProvider: (id: string, provider: MeetingProvider, expectedProvider?: MeetingProvider | null) => apiRequest<AssessorMeeting>(`/assignments/${encodeURIComponent(id)}/meeting/switch-provider`, { method: 'POST', body: JSON.stringify({ provider, expectedProvider }), feedback: false }),
  getReport: (id: string, signal?: AbortSignal) => apiRequest<ReportResponse>(`/report/${encodeURIComponent(id)}`, { signal, feedback: false }),
  meetingAction: (id: string, action: 'start' | 'end') => apiRequest<AssessorMeeting>(`/verificator/assignments/${encodeURIComponent(id)}/meeting/${action}`, { method: 'POST', feedback: false }),
  joinMeeting: (id: string) => apiRequest<{ joinUrl: string; provider?: MeetingProvider | null }>(`/assignments/${encodeURIComponent(id)}/meeting/join`, { method: 'POST', feedback: false }),
  getDraft: (id: string, signal?: AbortSignal) => apiRequest<ReportDraftResponse>(draftPath(id), { signal, feedback: false }),
  saveDraft: (id: string, { findings, recommendations, assessment }: SaveReportDraftRequest) => apiRequest<ReportDraftResponse>(
    draftPath(id), { method: 'PUT', body: JSON.stringify({ findings, recommendations, assessment }), feedback: false },
  ),
  report: ({ assignmentId, findings, recommendations, assessment }: SubmitReportRequest) => apiRequest<ReportResponse>(
    '/reports', { method: 'POST', body: JSON.stringify({ assignmentId, findings, recommendations, assessment }), feedback: false },
  ),
  availability: (from: string, to: string, signal?: AbortSignal) => apiRequest<AvailabilitySlot[]>(`/verificators/me/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { signal }),
  saveAvailability: (startAt: string, endAt: string) => apiRequest<AvailabilitySlot>('/verificators/me/availability', { method: 'POST', body: JSON.stringify({ startAt, endAt }), feedback: false }),
  updateAvailability: (id: string, startAt: string, endAt: string) => apiRequest<AvailabilitySlot>(`/verificators/me/availability/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ startAt, endAt }), feedback: false }),
  deleteAvailability: (id: string) => apiRequest<void>(`/verificators/me/availability/${encodeURIComponent(id)}`, { method: 'DELETE', feedback: false }),
};

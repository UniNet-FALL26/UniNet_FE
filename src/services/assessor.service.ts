import type { DraftData } from '@/types/external-project-draft';
import type { ProjectLeader, ProjectSpecialization } from '@/types/project';
import type { HubDetails, HubRecruitment } from '@/types/project-hub';
import { apiRequest } from '@/services/api';
export interface AssessorAssignment { id: string; projectVerificationId: string; assignedToUserId: string; status: number; assignedAt: string; assignmentDueAt: string | null; reportDueAt: string | null; scheduledStartAt: string | null; scheduledEndAt: string | null; meetingStartAt: string | null; meetingEndAt: string | null; completedAt: string | null; replacementReason: string | null }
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
export interface AssessmentResult extends Omit<AssessmentInput, 'rubricVersion'> { rubric: AssessmentRubric; totalScore: number | null; outcome: number }
export interface AssessorReportFields { summary: string; findings: string; recommendations: string; assessment: AssessmentInput | null }
export interface AssessorReport { outcome?: number; assessment?: AssessmentResult | null; id: string; findings: string | null; recommendations: string | null; submittedAt: string }
export interface AssignmentDetail { projectSnapshotCapturedAt?: string | null; assignedToUser?: AssignmentUser | null; assignment: AssessorAssignment; project: AssessorProject; report: AssessorReport | null; assessmentRubric: AssessmentRubric | null }
export interface AssignmentPage { page: number; pageSize: number; totalItems: number; totalPages: number; assignments: AssessorAssignment[] }
export interface AssessorMeeting { roomName?: string | null; assignmentId: string; scheduledStartAt: string | null; scheduledEndAt: string | null; meetingStartAt: string | null; meetingEndAt: string | null; joinUrl: string | null }
export interface AvailabilitySlot { id: string; startAt: string; endAt: string }
export const assessorService = {
  list: (page: number, status: number | undefined, signal?: AbortSignal) => apiRequest<AssignmentPage>(`/assignments/me?page=${page}&pageSize=10${status === undefined ? '' : `&status=${status}`}`, { signal }),
  detail: (id: string, signal?: AbortSignal, feedback?: false) => apiRequest<AssignmentDetail>(`/assignments/${encodeURIComponent(id)}`, { signal, feedback }),
  meeting: (id: string, signal?: AbortSignal) => apiRequest<AssessorMeeting>(`/assignments/${encodeURIComponent(id)}/meeting`, { signal, feedback: false }),
  createMeeting: (id: string) => apiRequest<AssessorMeeting>(`/assignments/${encodeURIComponent(id)}/meeting`, { method: 'POST', feedback: false }),
  getReport: (id: string, signal?: AbortSignal) => apiRequest<AssessorReport>(`/report/${encodeURIComponent(id)}`, { signal, feedback: false }),
  meetingAction: (id: string, action: 'start' | 'end') => apiRequest<AssessorMeeting>(`/verificator/assignments/${encodeURIComponent(id)}/meeting/${action}`, { method: 'POST', feedback: false }),
  joinMeeting: (id: string) => apiRequest<{ joinUrl: string }>(`/assignments/${encodeURIComponent(id)}/meeting/join`, { method: 'POST', feedback: false }),
  getDraft: (id: string, signal?: AbortSignal) => apiRequest<{ assignmentId: string; savedAt: string | null; draft: { summary?: string | null; findings?: string | null; recommendations?: string | null; assessment?: AssessmentInput | null } | null }>('/reports/assignments/' + encodeURIComponent(id) + '/draft', { signal, feedback: false }),
  saveDraft: (id: string, fields: AssessorReportFields) => apiRequest<unknown>('/reports/assignments/' + encodeURIComponent(id) + '/draft', { method: 'PUT', body: JSON.stringify({ summary: fields.summary, findings: fields.findings, recommendations: fields.recommendations, assessment: fields.assessment }), feedback: false }),
  report: (id: string, fields: AssessorReportFields & { assessment: AssessmentInput }) => apiRequest<AssessorReport>('/reports', { method: 'POST', body: JSON.stringify({ assignmentId: id, summary: fields.summary, findings: fields.findings, recommendations: fields.recommendations, assessment: fields.assessment }), feedback: false }),
  availability: (from: string, to: string, signal?: AbortSignal) => apiRequest<AvailabilitySlot[]>(`/verificators/me/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { signal }),
  saveAvailability: (startAt: string, endAt: string) => apiRequest<AvailabilitySlot>('/verificators/me/availability', { method: 'POST', body: JSON.stringify({ startAt, endAt }), feedback: false }),
  updateAvailability: (id: string, startAt: string, endAt: string) => apiRequest<AvailabilitySlot>(`/verificators/me/availability/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ startAt, endAt }), feedback: false }),
  deleteAvailability: (id: string) => apiRequest<void>(`/verificators/me/availability/${encodeURIComponent(id)}`, { method: 'DELETE', feedback: false }),
};

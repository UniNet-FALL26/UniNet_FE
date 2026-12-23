import type { AssessorProject } from '@/services/assessor.service';
import type { VerificationFinalResult } from '@/types/project-verification';
import { API_URL } from '@/constants/config';
import { ApiError, apiRequest } from '@/services/api';
import type { HubFile, HubPage, HubPerson, HubProject, HubProjectInput, HubRecruitment, HubRequest } from '@/types/project-hub';

const prefix = API_URL.endsWith('/api') ? '' : '/api';
const currentRoot = `${prefix}/project-hub`;
const legacyRoot = `${prefix}/project-hubs`;
let confirmedRoot: string | undefined;
const root = () => confirmedRoot ?? currentRoot;
const id = (value: string) => encodeURIComponent(value);
const json = (method: string, body?: unknown) => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

async function read<T>(path: string, signal?: AbortSignal): Promise<T> {
  const primary = root();
  const options = { signal, feedback: false as const };
  try {
    const value = await apiRequest<T>(`${primary}${path}`, options);
    if (!signal?.aborted) confirmedRoot = primary;
    return value;
  } catch (cause) {
    if (signal?.aborted || confirmedRoot === primary || primary !== currentRoot ||
      !(cause instanceof ApiError) || cause.status !== 404 || cause.code === 'PROJECT_NOT_FOUND') throw cause;
    const value = await apiRequest<T>(`${legacyRoot}${path}`, options);
    if (!signal?.aborted) confirmedRoot = legacyRoot;
    return value;
  }
}

export type PartnerVerifiedVersion = { verificationId: string; projectId?: string; capturedAt?: string | null; project?: AssessorProject | null; result: VerificationFinalResult | null };

export function matchesVerifiedVersion(version: PartnerVerifiedVersion, projectId: string) {
  return (version.projectId ?? version.project?.id)?.toLowerCase() === projectId.toLowerCase();
}

export const projectHubService = {
  report: (projectId: string, reason: string) => apiRequest<{ message: string }>(`${currentRoot}/${id(projectId)}/report`, { ...json('POST', { reason: reason.trim() }), feedback: false }),
  partnerGet: (projectId: string, signal?: AbortSignal) => apiRequest<HubProject>(`${currentRoot}/${id(projectId)}`, { signal, feedback: false }),
  partnerVerifiedVersion: (projectId: string, signal?: AbortSignal) => apiRequest<PartnerVerifiedVersion>(`${currentRoot}/${id(projectId)}/verified-version`, { signal, feedback: false }),
  async partnerVerifiedResult(project: HubProject, signal?: AbortSignal): Promise<VerificationFinalResult | null> {
    const status = project.verification?.status;
    if (status !== 1 && status !== 'Verified') return null;
    const version = await projectHubService.partnerVerifiedVersion(project.id, signal);
    return matchesVerifiedVersion(version, project.id) && version.result?.status === 1 ? version.result : null;
  },
  mine: (page = 1, q = '', signal?: AbortSignal) => read<HubPage>(`/mine?${new URLSearchParams({ page: String(page), pageSize: '12', q })}`, signal),
  discover: (page = 1, q = '', signal?: AbortSignal) => read<HubPage>(`/discover?${new URLSearchParams({ page: String(page), pageSize: '12', q })}`, signal),
  get: (projectId: string, signal?: AbortSignal) => read<HubProject>(`/${id(projectId)}`, signal),
  async create(value: HubProjectInput) {
    // The profile editor can create a project before the Project Hub has been opened.
    if (!confirmedRoot) await projectHubService.mine();
    return apiRequest<HubProject>(root(), json('POST', value));
  },
  update: (projectId: string, value: Partial<HubProjectInput>) => apiRequest<HubProject>(`${root()}/${id(projectId)}`, json('PATCH', value)),
  addResource: (projectId: string, kind: 'documents' | 'media', file: HubFile) => apiRequest<HubProject>(`${root()}/${id(projectId)}/resources/${kind}`, json('POST', file)),
  remove: (projectId: string) => apiRequest<void>(`${root()}/${id(projectId)}`, json('DELETE')),
  complete: (projectId: string) => apiRequest<HubProject>(`${root()}/${id(projectId)}/complete`, json('POST')),
  saveRecruitment: (projectId: string, value: Pick<HubRecruitment, 'description' | 'positions' | 'deadline' | 'status'>) => apiRequest<HubProject>(`${root()}/${id(projectId)}/recruitment`, json('PUT', value)),
  requests: (projectId: string, signal?: AbortSignal) => read<{ items: HubRequest[] }>(`/${id(projectId)}/requests`, signal),
  mineRequests: (projectId: string, signal?: AbortSignal) => read<{ items: HubRequest[] }>(`/requests/mine?${new URLSearchParams({ projectId })}`, signal),
  sendRequest: (projectId: string, value: { requestType: 0 | 1; invitedUserId?: string; positionId?: string; role?: string; message?: string }) => apiRequest<HubRequest>(`${root()}/${id(projectId)}/requests`, json('POST', value)),
  decide: (requestId: string, decision: 'accept' | 'reject' | 'cancel') => apiRequest<HubRequest>(`${root()}/requests/${id(requestId)}/decision`, json('POST', { decision })),
  updateMember: (projectId: string, userId: string, value: { role?: string; positionId?: string; status?: number }) => apiRequest<HubProject>(`${root()}/${id(projectId)}/members/${id(userId)}`, json('PATCH', value)),
  saveReview: (projectId: string, value: { challenges?: string; lessonsLearned?: string }) => apiRequest<HubProject>(`${root()}/${id(projectId)}/review`, json('PUT', value)),
  people: (q: string, signal?: AbortSignal) => read<{ items: HubPerson[] }>(`/people?${new URLSearchParams({ q })}`, signal),
};

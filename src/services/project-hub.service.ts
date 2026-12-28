import { API_URL } from '@/constants/config';
import { ApiError, apiRequest } from '@/services/api';
import type { HubFile, HubPage, HubPerson, HubProject, HubProjectInput, HubRecruitment, HubRequest, ProjectVersionHistory, ProjectVersionComparison, ProjectVersionDetail, ProjectVersionView, ProjectVersionItem } from '@/types/project-hub';

const prefix = API_URL.endsWith('/api') ? '' : '/api';
const currentRoot = `${prefix}/project-hub`;
const legacyRoot = `${prefix}/project-hubs`;
let confirmedRoot: string | undefined;
const root = () => confirmedRoot ?? currentRoot;
const id = (value: string) => encodeURIComponent(value);
const json = (method: string, body?: unknown) => ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
// Dates belong to the server, even when a form spreads the full read model.
function writableProject(value: Partial<HubProjectInput>) {
  const { timeline: _timeline, details, ...rest } = value as Partial<HubProjectInput> & { timeline?: unknown; details?: HubProject['details'] };
  if (!details) return rest;
  const { startDate: _start, actualEndDate: _end, completedAt: _completed, startDateIsCreationDate: _derived, ...editable } = details;
  return { ...rest, details: editable };
}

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

export const projectHubService = {
  versions: (projectId: string, page = 1, pageSize = 20, signal?: AbortSignal) =>
    apiRequest<ProjectVersionHistory>(`${currentRoot}/${id(projectId)}/versions?${new URLSearchParams({ page: String(page), pageSize: String(Math.min(50, Math.max(1, pageSize))) })}`, { signal, feedback: false }),
  versionDetail: (projectId: string, version: number, signal?: AbortSignal) =>
    apiRequest<ProjectVersionDetail>(`${currentRoot}/${id(projectId)}/versions/${version}`, { signal, feedback: false }),
  async versionView(projectId: string, version: number, expectedId?: string | null, signal?: AbortSignal, knownRow?: ProjectVersionItem): Promise<ProjectVersionView> {
    let row = knownRow;
    if (!row && !expectedId) {
      try {
        for (let page = 1; ; page++) {
          const history = await projectHubService.versions(projectId, page, 50, signal);
          if (history.projectId !== projectId || !Array.isArray(history.items)) throw new Error('Lịch sử phiên bản không hợp lệ.');
          row = history.items.find(item => item.version === version);
          if (row || !history.items.length || !Number.isFinite(history.totalVersions) || page * (history.pageSize || 50) >= history.totalVersions) break;
        }
        if (!row) throw new Error('Không tìm thấy phiên bản dự án.');
      } catch (cause) {
        // Public CV viewers may read an existing snapshot but not the internal version history.
        // Do not use live data as a fallback for a historical or public snapshot.
        if (!(cause instanceof ApiError) || cause.status !== 403 || signal?.aborted) throw cause;
      }
    }
    if (row?.projectVersionId === null) {
      if (!row.isCurrent || row.version !== version || expectedId) throw new Error('Phiên bản lịch sử không có bản chụp.');
      const current = await projectHubService.get(projectId, signal);
      if (current.id !== projectId || current.version !== version) throw new Error('Phiên bản hiện tại đã thay đổi. Vui lòng tải lại.');
      return { projectVersionId: null, projectId, version, currentVersion: version, createdAt: null,
        verification: current.verification?.projectVersion === version && current.verification.status === current.currentVersionVerificationStatus ? current.verification : null,
        project: { id: current.id, title: current.title, description: current.description, status: current.status, projectField: '', leaderId: current.creator?.id ?? null, ownerUserId: current.creator?.id ?? null, logoUrl: current.logoUrl, technologies: current.technologies, specialization: current.specialization, details: current.details, recruitment: current.recruitment, members: current.members?.map(member => ({ ...member, nickname: null })) } };
    }
    const snapshot = await projectHubService.versionDetail(projectId, version, signal);
    if (snapshot.projectId !== projectId || snapshot.project?.id !== projectId || snapshot.version !== version || !snapshot.projectVersionId || (expectedId && snapshot.projectVersionId !== expectedId) || (row?.projectVersionId && snapshot.projectVersionId !== row.projectVersionId)) throw new Error('Dữ liệu phiên bản không khớp.');
    return snapshot;
  },
  versionChanges: (projectId: string, version: number, signal?: AbortSignal) =>
    apiRequest<ProjectVersionComparison>(`${currentRoot}/${id(projectId)}/versions/${version}/changes`, { signal, feedback: false }),
  report: (projectId: string, reason: string) => apiRequest<{ message: string }>(`${currentRoot}/${id(projectId)}/report`, { ...json('POST', { reason: reason.trim() }), feedback: false }),
  partnerGet: (projectId: string, signal?: AbortSignal) => apiRequest<HubProject>(`${currentRoot}/${id(projectId)}`, { signal, feedback: false }),
  mine: (page = 1, q = '', signal?: AbortSignal) => read<HubPage>(`/mine?${new URLSearchParams({ page: String(page), pageSize: '12', q })}`, signal),
  discover: (page = 1, q = '', signal?: AbortSignal) => read<HubPage>(`/discover?${new URLSearchParams({ page: String(page), pageSize: '12', q })}`, signal),
  get: (projectId: string, signal?: AbortSignal) => read<HubProject>(`/${id(projectId)}`, signal),
  async create(value: HubProjectInput) {
    // The profile editor can create a project before the Project Hub has been opened.
    if (!confirmedRoot) await projectHubService.mine();
    return apiRequest<HubProject>(root(), json('POST', writableProject(value)));
  },
  update: (projectId: string, value: Partial<HubProjectInput>) => apiRequest<HubProject>(`${root()}/${id(projectId)}`, json('PATCH', writableProject(value))),
  addResource: (projectId: string, kind: 'documents' | 'media', file: HubFile) => apiRequest<HubProject>(`${root()}/${id(projectId)}/resources/${kind}`, json('POST', file)),
  remove: (projectId: string) => apiRequest<void>(`${root()}/${id(projectId)}`, { ...json('DELETE'), feedback: { error: false } }),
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

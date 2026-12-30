import type { HubProject, ProjectVersionItem, ProjectVersionDetail, ProjectVersionView, ProjectVersionChange } from '@/types/project-hub';
import type { PortfolioProject, PortfolioProjectVerification } from '@/types/portfolio';

export function versionLabel(version?: number | null): string | null {
  return typeof version === 'number' && Number.isInteger(version) && version > 0 ? `v${version}.0` : null;
}
/** Project start/end dates are system-managed, not student version edits. */
export function visibleVersionChanges(changes: readonly ProjectVersionChange[]) {
  return changes.filter(change => change.field !== 'details.startDate' && change.field !== 'details.actualEndDate');
}
export function matchesVersion(version?: number | null, assessedVersion?: number | null): boolean {
  return !!versionLabel(version) && version === assessedVersion;
}
export function currentVerification(project?: HubProject | null): PortfolioProjectVerification | null {
  if (!project || !matchesVersion(project.version, project.verification?.projectVersion)) return null;
  const summary = project.verification!;
  if (project.currentVersionVerificationStatus !== summary.status) return null;
  return summary;
}
export function currentVersionStatus(project?: HubProject | null) {
  const status = project?.currentVersionVerificationStatus;
  return status === 'NotVerified' || status === 'Pending' || status === 'Verified' || status === 'Failed' ? status : undefined;
}
export function isVerifiedPortfolioProject(project: PortfolioProject) {
  return !!project.projectId && matchesVersion(project.version, project.verification?.projectVersion) &&
    (project.verification?.status === 'Verified' || project.verification?.status === 1);
}
export const versionStatusLabels = {
  NotVerified: 'Chưa thẩm định', Pending: 'Chờ thẩm định', Verified: 'Đạt thẩm định',
  Failed: 'Không đạt thẩm định', Cancelled: 'Đã hủy',
};

/** History responses may omit the snapshot ID. Resolve it from the detail endpoint. */
export function versionSelection(item: Pick<ProjectVersionItem, 'version' | 'projectVersionId'>) {
  return versionLabel(item.version) ? { version: item.version, id: item.projectVersionId || null } : null;
}

/** Reject mismatched or missing snapshots; never substitute the current project. */
export function matchesSnapshot(detail: import('@/types/project-hub').ProjectVersionDetail, projectId: string, version: number, versionId?: string | null) {
  return !!versionLabel(version) && !!detail?.projectVersionId && detail.projectId === projectId &&
    detail.project?.id === projectId && detail.version === version &&
    (!versionId || detail.projectVersionId === versionId);
}

export function matchesHistorySnapshot(detail: ProjectVersionDetail, projectId: string, selection: { version: number; id: string | null }, row?: ProjectVersionItem) {
  return matchesSnapshot(detail, projectId, selection.version, selection.id) &&
    (!row || (row.version === selection.version && (!row.projectVersionId || row.projectVersionId === detail.projectVersionId)));
}

export function portfolioFromSnapshot(detail: ProjectVersionView, profileId?: string, previous?: PortfolioProject): PortfolioProject {
  const project = detail.project;
  const member = project.members?.find(m => m.userId === profileId && m.status === 0);
  const owner = !!profileId && (project.ownerUserId === profileId || project.leaderId === profileId);
  return {
    projectId: detail.projectId, projectVersionId: detail.projectVersionId,
    version: detail.version, currentVersion: detail.currentVersion,
    title: project.title, description: project.description, type: project.projectField,
    coverUrl: project.logoUrl ?? project.imageUrl ?? null,
    technologies: project.technologies ?? [],
    role: member?.role ?? (owner ? project.externalDetails?.submitterRole ?? project.leader?.role : null),
    completedAt: project.details?.completedAt ?? null,
    verification: matchesVersion(detail.version, detail.verification?.projectVersion) ? detail.verification : null,
    featured: previous?.featured ?? false, personalContribution: previous?.personalContribution ?? null,
  };
}
export function verificationStatusLabel(status?: string | number | null) {
  const normalized = status === 0 ? 'Pending' : status === 1 ? 'Verified' : status === 2 ? 'Failed' : status === 3 ? 'Cancelled' : status;
  return normalized && normalized in versionStatusLabels ? versionStatusLabels[normalized as keyof typeof versionStatusLabels] : 'Chưa có kết quả thẩm định';
}

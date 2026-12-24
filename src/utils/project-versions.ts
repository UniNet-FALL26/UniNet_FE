import type { HubProject } from '@/types/project-hub';
import type { PortfolioProject, PortfolioProjectVerification } from '@/types/portfolio';

export function versionLabel(version?: number | null): string | null {
  return typeof version === 'number' && Number.isInteger(version) && version > 0 ? `v${version}.0` : null;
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

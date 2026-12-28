import type { VerificationDetail, VerificationReport } from '@/types/project-verification';

type Assignment = VerificationDetail['assignments'][number];
type ReportIdentity = Pick<VerificationReport, 'assignmentId' | 'submittedByUserId'>;

function displayName(value?: string | null) {
  const name = value?.trim() || '';
  return /^(?:null|undefined|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(name) ? '' : name;
}

export function reportIdentity(report: ReportIdentity, assignments: Assignment[]) {
  const assignment = assignments.find(item => item.id === report.assignmentId);
  return {
    name: displayName(assignment?.assignedToFullName),
    profileId: report.submittedByUserId?.trim() || assignment?.assignedToUserId?.trim() || '',
  };
}

export function reportTitle(report: ReportIdentity, assignments: Assignment[], names: Record<string, string>) {
  const { name, profileId } = reportIdentity(report, assignments);
  const display = name || displayName(names[profileId]);
  return display ? `Báo cáo của ${display}` : 'Báo cáo thẩm định';
}

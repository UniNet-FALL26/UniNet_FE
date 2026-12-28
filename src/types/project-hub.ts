import type { ProjectSpecialization } from './project';
import type { PortfolioProjectVerification } from './portfolio';

export type HubFile = { url: string; name: string; type: 'image' | 'video' | 'document';
  sizeBytes?: number | null; uploadedAt?: string | null; uploadedBy?: HubPerson | null };
export type HubLink = { label: string; url: string };
export type HubPerson = { id: string; fullName: string; avatarUrl: string | null };
export type HubPosition = {
  id: string; name: string; quantity: number; technologies: string[]; skills: string[];
  jobDescription: string; requirements: string[]; benefits: string[];
};
export type HubDetails = {
  description: string | null; features: string[];
  results: { problem?: string; solution?: string; objectives?: string[]; achievements?: string[];
    expectedProduct?: string; expectedValue?: string; expectedGrowth?: string };
  documents: HubFile[]; media: HubFile[]; links: HubLink[];
  startDate: string | null; completedAt: string | null;
  actualEndDate?: string | null; startDateIsCreationDate?: boolean;
};
export type HubMember = {
  id: string; userId: string; fullName: string; avatarUrl: string | null; role: string;
  positionId: string | null; status: number; joinedAt: string;
};
export type HubRecruitment = { id: string; description: string | null; positions: HubPosition[];
  deadline: string | null; status: 0 | 1 | 2; publishedAt: string | null };
export type VersionVerificationStatus = 'NotVerified' | 'Pending' | 'Verified' | 'Failed' | 'Cancelled';
export type HubProject = {
  version?: number; currentVersionVerificationStatus?: VersionVerificationStatus;
  id: string; title: string; logoUrl: string | null; description: string; technologies: string[];
  status: number; visibility: 0 | 1;
  isOwner: boolean; isMember: boolean; creator: HubPerson; details: HubDetails;
  recruitment: HubRecruitment | null; members: HubMember[];
  myReview: { challenges: string | null; lessonsLearned: string | null } | null;
  specialization?: ProjectSpecialization | null;
  verification?: PortfolioProjectVerification | null;
  chatRoomId: string | null; createdAt: string; updatedAt: string;
};
export type HubPage = { items: HubProject[]; total: number; page: number; pageSize: number };
export type HubProjectInput = {
  title: string; description: string; logoUrl?: string | null; technologies?: string[];
  status?: number; visibility?: 0 | 1; submitterRole?: string; specializationId?: string;
  details?: Omit<HubDetails, 'startDate' | 'actualEndDate' | 'completedAt' | 'startDateIsCreationDate'>;
};
export type HubRequest = {
  id: string; projectId: string; projectTitle: string; userId: string; fullName: string;
  avatarUrl: string | null; requestType: 0 | 1; inviterId: string | null;
  positionId: string | null; role: string; message: string | null;
  status: number; createdAt: string; reviewedAt: string | null;
};

export type ProjectVersionItem = {
  projectVersionId?: string | null;
  version: number; isCurrent: boolean; verificationStatus: VersionVerificationStatus;
  verificationId: string | null; verificationCount: number; totalScore: number | null;
  finalizedAt: string | null; verifiedAt: string | null; snapshotCapturedAt: string | null;
};
export type ProjectVersionHistory = {
  projectId: string; currentVersion: number; latestVerifiedVersion: number | null;
  legacyVerificationCount: number; items: ProjectVersionItem[]; totalVersions: number; page: number; pageSize: number;
};
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type ProjectVersionChange = { field: string; before: JsonValue; after: JsonValue };
export type ProjectVersionComparison = {
  projectId: string; version: number; previousVersion: number | null;
  project: import('@/services/assessor.service').AssessorProject;
  capturedAt: string | null; changes: ProjectVersionChange[]; comparisonAvailable?: boolean;
  previousUpdatedAt?: string | null; currentUpdatedAt?: string | null; previousCapturedAt?: string | null;
};

export type ProjectVersionDetail = {
  projectVersionId: string; projectId: string; version: number; currentVersion: number;
  project: import('@/services/assessor.service').AssessorProject;
  verification: PortfolioProjectVerification | null; createdAt: string;
};
export type ProjectVersionView = Omit<ProjectVersionDetail, 'projectVersionId' | 'createdAt'> & { projectVersionId: string | null; createdAt: string | null };

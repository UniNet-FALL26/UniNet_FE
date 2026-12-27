export type InsightMetricName = 'commits' | 'contributors' | 'heatmap' | 'pulse';
export type InsightGranularity = 'day' | 'week' | 'month';
export type InsightBucket = { start: string; count: number };
export type InsightContributor = { key: string; memberId: string | null; attribution: string; count: number };
export type InsightRecentCommit = { associationId: string; repositoryFullName: string; sha: string; message: string | null; committedAt: string; authorLogin: string | null; authorName: string | null; htmlUrl: string };
export type InsightMetric = { status: 'AVAILABLE' | 'PARTIAL' | 'UNAVAILABLE'; total: number | null; buckets: InsightBucket[]; contributors: InsightContributor[]; categories: Record<string, number> };
export type GitInsights = {
  projectId: string; asOf: string; startDate: string; endDate: string; granularity: InsightGranularity;
  timezone: string; definition: string;
  repositories: { associationId: string; repositoryId: string; fullName: string; lastSuccessfulSyncAt: string | null; stale: boolean }[];
  members: { id: string }[];
  coverage: { observations: number; excludedEvidence: number; restrictedRepositories: number; incompleteScopes: number; limitations: string[] };
  metrics: Partial<Record<InsightMetricName, InsightMetric>>;
};
export type InsightRecentCommitsPage = { items: InsightRecentCommit[]; nextCursor: string | null; hasMore: boolean };
export type GitInsightsFilter = { startDate: string; endDate?: string; fullHistory?: boolean; granularity: InsightGranularity; repositoryIds: string[]; memberId?: string; metrics?: InsightMetricName[] };

import type { GitInsightsFilter, InsightMetric } from '@/types/git-insights';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function insightQuery(filter: GitInsightsFilter) {
  if (!['day', 'week', 'month'].includes(filter.granularity)) throw new Error('Khoảng nhóm không hợp lệ.');
  if (!Number.isFinite(Date.parse(filter.startDate)) || (filter.endDate && !Number.isFinite(Date.parse(filter.endDate)))) throw new Error('Ngày không hợp lệ.');
  const rangeEnd = filter.endDate ? Date.parse(filter.endDate) : Date.now();
  if (!filter.fullHistory && rangeEnd - Date.parse(filter.startDate) > 366 * 86400000)
    throw new Error('Bộ lọc Git Insights chỉ hỗ trợ tối đa 366 ngày mỗi lần. Hãy rút ngắn khoảng ngày hoặc chọn “Toàn bộ lịch sử đã đồng bộ”.');
  if (filter.repositoryIds.length > 100 || filter.repositoryIds.some(id => !uuid.test(id)) || (filter.memberId && !uuid.test(filter.memberId))) throw new Error('ID bộ lọc không hợp lệ.');
  const query = new URLSearchParams({ startDate: filter.startDate, granularity: filter.granularity });
  if (filter.fullHistory) query.set('fullHistory', 'true');
  if (filter.endDate) query.set('endDate', filter.endDate);
  for (const id of filter.repositoryIds) query.append('repositoryIds', id);
  if (filter.memberId) query.set('memberId', filter.memberId);
  for (const metric of filter.metrics ?? []) query.append('metrics', metric);
  return query.toString();
}
export function insightErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'INSIGHTS_DATE_RANGE_LIMIT')
    return 'Bộ lọc Git Insights chỉ hỗ trợ tối đa 366 ngày mỗi lần. Hãy rút ngắn khoảng ngày hoặc chọn “Toàn bộ lịch sử đã đồng bộ”.';
  return error instanceof Error ? error.message : 'Không thể tải Git Insights.';
}
export function utcInput(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Nhập ngày UTC theo YYYY-MM-DD.');
  const date = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Ngày không hợp lệ.');
  return date.toISOString();
}
export function insightStatus(metric?: InsightMetric) {
  return !metric || metric.status === 'UNAVAILABLE' ? 'Chưa đủ evidence để xác định thống kê.' : metric.status === 'PARTIAL' ? 'Dữ liệu quan sát được — có thể chưa đầy đủ.' : 'Dữ liệu đã xác minh trong phạm vi báo cáo.';
}
export const pulseLabels: Record<string, string> = { commit: 'Commit', 'pr.opened': 'PR mở', 'pr.merged': 'PR merge', 'pr.closed_unmerged': 'PR đóng chưa merge', 'review.submitted': 'Review', 'issue.opened': 'Issue mở', 'issue.closed': 'Issue đóng' };
export function insightLimitation(code: string) {
  const labels: Record<string, string> = {
    ObservedDataNotCompleteRepositoryHistory: 'Chỉ gồm dữ liệu đã được đồng bộ và quan sát, không bảo đảm toàn bộ lịch sử repository.',
    ActivityCountsNotOfficialContributionScore: 'Số hoạt động không phải điểm Contribution chính thức.',
    'CommitTimestampIsCommitterUtc;ContributorIsAuthor;ExternalAndUnresolvedNotInferred': 'Commit được xếp theo ngày committer UTC; contributor là author, không tự suy ra danh tính.',
    HistoricalAttributionUsesExistingAsOfHistoryPolicy: 'Gán thành viên theo lịch sử xác minh tại thời điểm báo cáo, không theo tên đăng nhập.',
    RestrictedRepositoriesOmitted: 'Một số repository đã bị hạn chế quyền và không được đưa vào thống kê.',
    InvalidIncompleteOrUnsupportedEvidenceOmitted: 'Evidence lỗi, thiếu hoặc chưa được hỗ trợ đã bị loại.',
    IncompleteSyncScopes: 'Một số phạm vi đồng bộ chưa hoàn tất.',
    StaleOrMissingSync: 'Có repository chưa đồng bộ hoặc dữ liệu đã cũ.',
    'NoVerifiedEvidence;EmptyIsNotProofOfZeroActivity': 'Chưa có evidence để xác minh; không có dữ liệu không đồng nghĩa không có hoạt động.',
  };
  return labels[code] ?? 'Có giới hạn dữ liệu bổ sung; chưa thể coi thống kê là đầy đủ.';
}

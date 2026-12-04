import type { InsightBucket, InsightContributor, InsightMetric } from '@/types/git-insights';

export const chartBlue = '#1675F8';
export const heatColors = ['#EDF1F8', '#D6E6FF', '#93BFFF', '#438FF9', '#1355CD'];
const categories = ['commit', 'pr.opened', 'pr.merged', 'pr.closed_unmerged', 'review.submitted', 'issue.opened', 'issue.closed'];
const palette = [chartBlue, '#65AAFF', '#7667DB', '#ADB4F0', '#15A6A0', '#F4B64D', '#DE7A58'];
export function metricTotal(metric?: InsightMetric): number | null {
  return metric && metric.status !== 'UNAVAILABLE' && metric.total !== null ? metric.total : null;
}
export function contributorCount(metric?: InsightMetric): number | null {
  if (metricTotal(metric) === null || !metric || metric.contributors.some(r => r.key === 'others' || r.key === 'unattributed')) return null;
  if (metric.contributors.reduce((sum, row) => sum + row.count, 0) !== metric.total) return null;
  return new Set(metric.contributors.map(r => r.key)).size;
}
export function contributorRows(rows: InsightContributor[], memberLabel: (id: string) => string) {
  return [...rows].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).map(row => ({ ...row,
    label: row.key === 'others' ? 'Các contributor còn lại' : row.key === 'unattributed' ? 'Author chưa xác định' : row.memberId ? memberLabel(row.memberId) : `GitHub ID ${row.key}`,
    detail: row.key === 'others' ? 'Tổng commit của các actor ngoài top 50; chưa biết số contributor.' : row.key === 'unattributed' ? 'Không xác định author.' : row.memberId ? 'Thành viên đã xác minh theo lịch sử attribution.' : row.attribution === 'OwnerOutsideRoster' ? 'Author ngoài roster dự án tại thời điểm báo cáo.' : 'Chưa gán thành viên; không suy ra danh tính từ username.',
  }));
}
export function shortDate(value: string) { return `${value.slice(8, 10)}/${value.slice(5, 7)}`; }
export function axisMaximum(counts: number[]) { return Math.ceil(Math.max(4, ...counts) / 4) * 4; }
export function integerTick(value: number) { return Number.isInteger(value) ? String(value) : ''; }
export function pulseParts(metric?: InsightMetric) {
  const total = metricTotal(metric);
  if (!metric || total === null || Object.keys(metric.categories).some(key => !categories.includes(key))) return null;
  const parts = categories.filter(key => key in metric.categories).map(key => ({ key, count: metric.categories[key], color: palette[categories.indexOf(key)], percentage: total ? metric.categories[key] / total * 100 : 0 }));
  return parts.reduce((sum, part) => sum + part.count, 0) === total ? parts : null;
}
export function categoryTotal(metric: InsightMetric | undefined, keys: string[]) {
  const parts = pulseParts(metric);
  // The API groups the complete selected Pulse event set by kind. After validating
  // that its sum equals total, an absent supported kind has no observed events.
  if (!parts || keys.some(key => !categories.includes(key))) return null;
  return parts.filter(part => keys.includes(part.key)).reduce((sum, part) => sum + part.count, 0);
}
export type CalendarDay = { date: string; count: number | null; inRange?: boolean };
export function calendarWeeks(buckets: InsightBucket[]) {
  if (!buckets.length) return [];
  const counts = new Map(buckets.map(b => [b.start.slice(0, 10), b.count]));
  const dates = [...counts.keys()].sort();
  const first = new Date(dates[0] + 'T00:00:00Z');
  const last = Date.parse(dates[dates.length - 1] + 'T00:00:00Z');
  first.setUTCDate(first.getUTCDate() - (first.getUTCDay() + 6) % 7);
  const weeks: { key: string; month: string; days: CalendarDay[] }[] = [];
  let previousMonth = '';
  for (let week = first.getTime(); week <= last; week += 7 * 86400000) {
    const days = Array.from({ length: 7 }, (_, day) => {
      const date = new Date(week + day * 86400000).toISOString().slice(0, 10);
      return { date, count: counts.get(date) ?? null, inRange: date >= dates[0] && date <= dates[dates.length - 1] };
    });
    const observed = days.find(day => day.date.endsWith('-01') && counts.has(day.date)) ?? days.find(day => counts.has(day.date));
    const month = observed?.date.slice(0, 7) ?? '';
    weeks.push({ key: days[0].date, month: month && month !== previousMonth ? `Thg ${Number(month.slice(5))}/${month.slice(0, 4)}` : '', days });
    previousMonth = month;
  }
  return weeks;
}
// Layout only: short ranges show the actual API days without calendar padding.
// Longer ranges retain Monday-based UTC weeks and unknown gaps, without filling counts.
export function heatmapPresentation(buckets: InsightBucket[]) {
  const days = [...buckets].sort((a, b) => a.start.localeCompare(b.start)).map(b => ({ date: b.start.slice(0, 10), count: b.count }));
  const span = days.length ? (Date.parse(days[days.length - 1].date) - Date.parse(days[0].date)) / 86400000 + 1 : 0;
  return { mode: span <= 14 ? 'days' as const : 'calendar' as const, days, weeks: span > 14 ? calendarWeeks(buckets) : [] };
}

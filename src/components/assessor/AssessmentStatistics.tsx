import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/services/api';
import { assessorService, type AssessorStatistics, type CountComparison } from '@/services/assessor.service';
import { HubIcon, type HubIconName } from '@/components/projects/hub/ProjectHubUI';

const number = (value: number) => value.toLocaleString('vi-VN');
const validCount = (value: number | undefined) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function validComparison(value: CountComparison | undefined) {
  return !!value && validCount(value.currentCount) && validCount(value.previousCount);
}
function validStatistics(value: AssessorStatistics | undefined) {
  return !!value && [value.weekly, value.monthly, value.completedWeekly, value.completedMonthly].every(validComparison) &&
    validCount(value.workload?.activeCount) && validCount(value.workload?.overdueCount);
}
function failure(cause: unknown) {
  if (cause instanceof ApiError && cause.status === 403) return 'Bạn không có quyền xem thống kê.';
  if (cause instanceof ApiError && cause.status === 404) return 'Thống kê chưa khả dụng. Vui lòng thử lại sau.';
  return cause instanceof Error ? cause.message : 'Không tải được thống kê. Vui lòng thử lại.';
}

type Period = 'Tuần' | 'Tháng';
function ComparisonRow({ label, value, period, completed = false }: { label: string; value: CountComparison; period: Period; completed?: boolean }) {
  return <View style={s.comparisonRow} accessible accessibilityLabel={`${label}: ${period.toLowerCase()} này ${number(value.currentCount)}, ${period.toLowerCase()} trước ${number(value.previousCount)}`}>
    <Text style={s.rowLabel}>{label}</Text>
    <View style={s.countColumn}><Text style={[s.currentCount, completed && s.completedCount]}>{number(value.currentCount)}</Text></View>
    <View style={s.countColumn}><Text style={s.previousCount}>{number(value.previousCount)}</Text></View>
  </View>;
}
function PeriodCard({ period, received, completed }: { period: Period; received: CountComparison; completed: CountComparison }) {
  return <View style={s.metric}>
    <View style={s.metricHead}><HubIcon name="calendar" color="#2563EB" size={18} /><Text style={s.label}>Theo {period.toLowerCase()}</Text></View>
    <View style={s.comparisonHead}>
      <Text style={[s.rowLabel, s.columnLabel, s.firstColumn]}>Số ca</Text>
      <View style={s.countColumn}><Text style={[s.columnLabel, s.currentLabel]}>{period} này</Text></View>
      <View style={s.countColumn}><Text style={s.columnLabel}>{period} trước</Text></View>
    </View>
    <ComparisonRow label="Được giao" value={received} period={period} />
    <ComparisonRow label="Hoàn thành" value={completed} period={period} completed />
  </View>;
}
function Workload({ label, count, detail, color, wash, icon }: { label: string; count: number; detail?: string; color: string; wash: string; icon: HubIconName }) {
  return <View style={[s.workload, { backgroundColor: wash }]}>
    <View style={[s.icon, { backgroundColor: '#FFFFFF' }]}><HubIcon name={icon} color={color} size={20} /></View>
    <View style={s.workloadCopy}>
      <Text style={s.label}>{label}</Text>
      {!!detail && <Text style={s.muted}>{detail}</Text>}
    </View>
    <Text style={[s.workloadCount, { color }]}>{number(count)} <Text style={s.unit}>ca</Text></Text>
  </View>;
}

export function AssessmentStatisticsSummary({ data }: { data: AssessorStatistics }) {
  const hasOverdue = data.workload.overdueCount > 0;
  return <>
    <View style={s.grid}>
      <Workload label="Đang phụ trách" count={data.workload.activeCount} color="#1D4ED8" wash="#EAF2FF" icon="layers" />
      <Workload label="Quá hạn" count={data.workload.overdueCount} detail="Trong số ca đang phụ trách" color={hasOverdue ? '#B91C1C' : '#52647E'} wash={hasOverdue ? '#FFF1F2' : '#F1F5F9'} icon="warning" />
    </View>
    <View style={s.grid}>
      <PeriodCard period="Tuần" received={data.weekly} completed={data.completedWeekly} />
      <PeriodCard period="Tháng" received={data.monthly} completed={data.completedMonthly} />
    </View>
    <Text style={s.note}>Số ca tuần trước và tháng trước được tính đến cùng thời điểm tương ứng.</Text>
  </>;
}

export function AssessmentStatistics({ accountId, refresh }: { accountId: string | undefined; refresh: number }) {
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<AssessorStatistics | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setData(null);
    if (!accountId) { setLoading(false); return () => controller.abort(); }
    assessorService.statistics(controller.signal).then(value => {
      if (controller.signal.aborted) return;
      if (!validStatistics(value)) throw new Error('Dữ liệu thống kê chưa đầy đủ. Vui lòng thử lại.');
      setData(value);
    }).catch(cause => { if (!controller.signal.aborted) setError(failure(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accountId, refresh, retry])); // eslint-disable-line react-hooks/exhaustive-deps -- refresh and retry intentionally trigger a new request
  return <View style={s.section}>
    <Text accessibilityRole="header" aria-level={2} style={s.title}>Tổng quan thẩm định</Text>
    {loading ? <View style={s.state}><ActivityIndicator color="#2563EB" /><Text style={s.muted}>Đang tải thống kê.</Text></View> : error || !data ? <View style={s.state}><HubIcon name={error ? 'warning' : 'chart'} color="#B45309" size={23} /><Text accessibilityRole={error ? 'alert' : undefined} style={s.muted}>{error || 'Chưa có dữ liệu thống kê.'}</Text><Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={s.retry}><Text style={{ color: '#1D4ED8', fontWeight: '600' }}>Thử lại</Text></Pressable></View> : <AssessmentStatisticsSummary data={data} />}
  </View>;
}
const s = StyleSheet.create({
  section: { gap: 12, padding: 16, borderWidth: 1, borderColor: '#DEE7F3', borderRadius: 16, backgroundColor: '#FFFFFF' },
  title: { fontSize: 19, fontWeight: '700', color: '#152742' },
  muted: { fontSize: 12, lineHeight: 17, color: '#52647E' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { flexGrow: 1, flexShrink: 1, flexBasis: 285, minWidth: 0, padding: 12, gap: 4, borderRadius: 12, borderWidth: 1, borderColor: '#E1E8F2', backgroundColor: '#FFFFFF' },
  metricHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  label: { fontSize: 14, fontWeight: '700', color: '#243750', flexShrink: 1 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  comparisonHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 4 },
  columnLabel: { fontSize: 12, color: '#52647E', textAlign: 'center' },
  firstColumn: { textAlign: 'left' },
  currentLabel: { color: '#1D4ED8', fontWeight: '600' },
  comparisonRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, borderTopWidth: 1, borderTopColor: '#E9EDF5', paddingVertical: 3 },
  rowLabel: { flex: 1.3, minWidth: 0, textAlign: 'left', fontSize: 13, color: '#243750' },
  countColumn: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  currentCount: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'], color: '#1D4ED8', textAlign: 'center' },
  completedCount: { color: '#15803D' },
  previousCount: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'], color: '#64748B', textAlign: 'center' },
  workload: { flexGrow: 1, flexShrink: 1, flexBasis: 245, minWidth: 0, padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  workloadCopy: { flex: 1, minWidth: 0, gap: 2 },
  workloadCount: { fontSize: 25, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'right' },
  unit: { fontSize: 13, fontWeight: '500' },
  note: { fontSize: 12, lineHeight: 17, color: '#52647E' },
  state: { minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 12, backgroundColor: '#F8FAFC', borderRadius: 12 },
  retry: { borderWidth: 1, borderColor: '#DBEAFE', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#FFFFFF' },
});

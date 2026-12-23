import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/services/api';
import { assessorService, type AssessorStatistics, type CountComparison, type StatisticsPeriod } from '@/services/assessor.service';
import { HubIcon, type HubIconName } from '@/components/projects/hub/ProjectHubUI';

const number = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const formatter = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const date = (value: string) => Number.isFinite(Date.parse(value)) ? formatter.format(new Date(value)) : '—';
const range = (period: StatisticsPeriod, previous = false) => previous
  ? `${date(period.previousStart)} – ${date(period.previousEndExclusive)}`
  : `${date(period.currentStart)} – ${date(period.currentEndExclusive)}`;

function validComparison(value: CountComparison | undefined) {
  return !!value && [value.currentCount, value.previousCount, value.difference].every(Number.isFinite) &&
    value.currentCount >= 0 && value.previousCount >= 0 && (value.growthPercentage === null || Number.isFinite(value.growthPercentage));
}
function validStatistics(value: AssessorStatistics | undefined) {
  return !!value && [value.weekly, value.monthly, value.completedWeekly, value.completedMonthly].every(validComparison) &&
    !!value.weekPeriod && !!value.monthPeriod && Number.isFinite(Date.parse(value.asOf)) &&
    Number.isFinite(value.workload?.activeCount) && Number.isFinite(value.workload?.overdueCount);
}
function failure(cause: unknown) {
  if (cause instanceof ApiError && cause.status === 403) return 'Bạn không có quyền xem thống kê.';
  if (cause instanceof ApiError && cause.status === 404) return 'API thống kê chưa khả dụng. Vui lòng thử lại sau khi hệ thống được cập nhật.';
  return cause instanceof Error ? cause.message : 'Không tải được thống kê. Vui lòng thử lại.';
}

function ComparisonCard({ label, value, period, color, wash, icon, monthly }: { label: string; value: CountComparison; period: StatisticsPeriod; color: string; wash: string; icon: HubIconName; monthly?: boolean }) {
  const trend = value.difference > 0 ? '#15803D' : value.difference < 0 ? '#B91C1C' : '#52647E';
  const difference = `${value.difference > 0 ? '+' : ''}${number(value.difference)} ca`;
  const growth = value.growthPercentage === null ? `Tăng thêm ${number(value.difference)} ca` : `${value.growthPercentage > 0 ? '+' : ''}${number(value.growthPercentage)}%`;
  const max = Math.max(value.currentCount, value.previousCount, 1);
  return <View style={[s.metric, { borderTopColor: color }]}>
    <View style={s.metricHead}><View style={[s.icon, { backgroundColor: wash }]}><HubIcon name={icon} color={color} size={20} /></View><Text style={s.label}>{label}</Text></View>
    <View style={s.valueRow}><Text style={[s.count, { color }]}>{number(value.currentCount)}</Text><Text style={s.unit}>ca</Text><View style={[s.trend, { backgroundColor: value.difference > 0 ? '#ECFDF3' : value.difference < 0 ? '#FEF2F2' : '#F1F5F9' }]}><Text style={{ color: trend, fontWeight: '700', fontSize: 12 }}>{growth}</Text></View></View>
    <Text style={s.muted}>{difference} so với cùng thời điểm {monthly ? 'tháng' : 'tuần'} trước</Text>
    <View style={s.chart}>
      {([{ label: 'Kỳ này', count: value.currentCount, tint: color }, { label: 'Kỳ trước', count: value.previousCount, tint: '#A5B4CB' }]).map(row => <View key={row.label} style={s.chartRow}><Text style={s.chartLabel}>{row.label}</Text><View style={s.track}><View style={{ width: `${row.count / max * 100}%`, height: 8, borderRadius: 5, backgroundColor: row.tint }} /></View><Text style={s.chartNumber}>{number(row.count)}</Text></View>)}
    </View>
    <View style={s.period}><Text style={s.periodText}>Kỳ này: {range(period)}</Text><Text style={s.periodText}>Kỳ trước: {range(period, true)}</Text></View>
  </View>;
}
function Workload({ label, count, detail, color, wash, icon }: { label: string; count: number; detail: string; color: string; wash: string; icon: HubIconName }) {
  return <View style={[s.workload, { backgroundColor: wash }]}><View style={[s.icon, { backgroundColor: '#FFFFFF' }]}><HubIcon name={icon} color={color} size={22} /></View><View style={{ flex: 1, gap: 3 }}><Text style={s.label}>{label}</Text><Text style={[s.workloadCount, { color }]}>{number(count)} ca</Text><Text style={s.muted}>{detail}</Text></View></View>;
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
  }, [accountId, refresh, retry]));
  return <View style={s.section}>
    <View style={s.heading}><View style={{ flex: 1, gap: 4 }}><Text accessibilityRole="header" aria-level={2} style={s.title}>Tổng quan thẩm định</Text><Text style={s.muted}>Khối lượng công việc và tiến độ hoàn thành</Text></View>{!!data && <Text style={s.updated}>Cập nhật: {date(data.asOf)} (UTC+7)</Text>}</View>
    {loading ? <View style={s.state}><ActivityIndicator color="#2563EB" /><Text style={s.muted}>Đang tải thống kê…</Text></View> : error || !data ? <View style={s.state}><HubIcon name={error ? 'warning' : 'chart'} color="#B45309" size={23} /><Text accessibilityRole={error ? 'alert' : undefined} style={s.muted}>{error || 'Chưa có dữ liệu thống kê.'}</Text><Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={s.retry}><Text style={{ color: '#1D4ED8', fontWeight: '600' }}>Thử lại</Text></Pressable></View> : <>
      <View style={s.grid}>
        <Workload label="Đang phụ trách" count={data.workload.activeCount} detail="Bao gồm các ca quá hạn chưa hoàn thành" color="#1D4ED8" wash="#EAF2FF" icon="layers" />
        <Workload label="Quá hạn" count={data.workload.overdueCount} detail="Trong tổng số ca đang phụ trách" color="#B91C1C" wash="#FFF1F2" icon="warning" />
      </View>
      <View style={s.grid}>
        <ComparisonCard label="Ca nhận tuần này" value={data.weekly} period={data.weekPeriod} color="#2563EB" wash="#EAF2FF" icon="calendar" />
        <ComparisonCard label="Ca hoàn thành tuần này" value={data.completedWeekly} period={data.weekPeriod} color="#15803D" wash="#EAF9EF" icon="check" />
        <ComparisonCard label="Ca nhận tháng này" value={data.monthly} period={data.monthPeriod} color="#7C3AED" wash="#F3EDFF" icon="calendar" monthly />
        <ComparisonCard label="Ca hoàn thành tháng này" value={data.completedMonthly} period={data.monthPeriod} color="#0F766E" wash="#E5F8F5" icon="check" monthly />
      </View>
    </>}
  </View>;
}
const s = StyleSheet.create({
  section: { gap: 14, padding: 16, borderWidth: 1, borderColor: '#DEE7F3', borderRadius: 16, backgroundColor: '#FFFFFF' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  title: { fontSize: 19, fontWeight: '700', color: '#152742' }, muted: { fontSize: 12, lineHeight: 18, color: '#52647E' }, updated: { color: '#64748B', fontSize: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { flexGrow: 1, flexBasis: 225, minWidth: 0, padding: 14, gap: 9, borderRadius: 12, borderWidth: 1, borderTopWidth: 3, borderColor: '#E1E8F2', backgroundColor: '#FFFFFF' },
  metricHead: { flexDirection: 'row', alignItems: 'center', gap: 9 }, label: { fontSize: 13, fontWeight: '700', color: '#243750', flexShrink: 1 }, icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 7 }, count: { fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] }, unit: { fontSize: 13, color: '#64748B' }, trend: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 7 },
  chart: { gap: 8, paddingVertical: 5 }, chartRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, chartLabel: { width: 55, fontSize: 11, color: '#52647E' }, track: { flex: 1, backgroundColor: '#EEF2F8', borderRadius: 5, height: 8 }, chartNumber: { minWidth: 25, textAlign: 'right', fontWeight: '600', fontSize: 12, color: '#243750' },
  period: { borderTopWidth: 1, borderTopColor: '#E9EDF5', paddingTop: 8, gap: 3 }, periodText: { fontSize: 11, lineHeight: 16, color: '#52647E' },
  workload: { flexGrow: 1, flexBasis: 225, minWidth: 0, padding: 16, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }, workloadCount: { fontSize: 25, fontWeight: '800', fontVariant: ['tabular-nums'] },
  state: { minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 12, backgroundColor: '#F8FAFC', borderRadius: 12 }, retry: { borderWidth: 1, borderColor: '#DBEAFE', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#FFFFFF' },
});
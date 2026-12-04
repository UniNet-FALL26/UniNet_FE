import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BarChart, PieChart } from 'react-native-chart-kit/v2';
import type { InsightMetric } from '@/types/git-insights';
import { axisMaximum, heatmapPresentation, chartBlue, contributorRows, heatColors, integerTick, metricTotal, pulseParts, shortDate } from '@/utils/git-insights-charts';
import { insightStatus, pulseLabels } from '@/utils/git-insights';
import { HubIcon, hubColors as c, type HubIconName } from '../hub/ProjectHubUI';

const theme = { background: '#FFFFFF', plotBackground: '#FFFFFF', grid: '#EAF0F8', axis: '#CCD6E5', text: '#182848', mutedText: '#64748B', series: [chartBlue], typography: { fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif', axisLabelSize: 11, legendLabelSize: 12 } };

export function InsightChartCard({ title, subtitle, metric, children, width }: { title: string; subtitle: string; metric?: InsightMetric; children: ReactNode; width?: number }) {
  return <View style={[styles.card, { width: width ?? '100%' }]}>
    <View style={styles.cardHeading}><Text accessibilityRole="header" aria-level={2} style={styles.heading}>{title}</Text><View style={styles.badge}><Text style={styles.badgeText}>{metric?.status === 'AVAILABLE' ? 'Đã xác minh' : metric?.status === 'PARTIAL' ? 'Quan sát' : 'Chưa có dữ liệu'}</Text></View></View>
    <Text style={styles.muted}>{subtitle}</Text>
    {metricTotal(metric) === null ? <View style={styles.empty}><HubIcon name="chart" size={26} color="#8D9CB4" /><Text style={styles.muted}>{insightStatus(metric)}</Text></View> : children}
  </View>;
}

export function InsightKpi({ label, value, icon, note, compact }: { label: string; value: number | null; icon: HubIconName; note: string; compact?: boolean }) {
  return <View accessible accessibilityLabel={`${label}: ${value === null ? 'Chưa xác định' : value}. ${note}`} style={[styles.kpi, compact && { padding: 10, gap: 8 }]}><View style={[styles.kpiIcon, compact && { padding: 6 }]}><HubIcon name={icon} size={compact ? 18 : 22} color={chartBlue} /></View><View style={{ flex: 1 }}><Text style={styles.kpiLabel}>{label}</Text><Text style={styles.kpiValue}>{value === null ? '—' : value.toLocaleString('vi-VN')}</Text>{!compact && <Text style={styles.kpiNote}>{value === null ? 'Chưa xác định đủ dữ liệu' : note}</Text>}</View></View>;
}

function Selection({ children }: { children: ReactNode }) {
  return <Text accessibilityLiveRegion="polite" style={styles.selection}>{children}</Text>;
}
// A keyboard/screen-reader alternative to SVG hit targets, shared with touch selection.
function DataChoices({ title, rows, onSelect }: { title: string; rows: { label: string; count: number; detail?: string }[]; onSelect: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  return <View><Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={4} onPress={() => setOpen(!open)} style={styles.dataToggle}><Text style={styles.link}>{open ? 'Ẩn' : 'Xem'} dữ liệu {title}</Text><HubIcon name="chevron" size={14} /></Pressable>{open && <ScrollView style={{ maxHeight: 230 }} nestedScrollEnabled>{rows.map((row, i) => <Pressable key={i} accessibilityRole="button" onPress={() => onSelect(`${row.label}: ${row.count}${row.detail ? ` · ${row.detail}` : ''}`)} onHoverIn={() => onSelect(`${row.label}: ${row.count}${row.detail ? ` · ${row.detail}` : ''}`)} style={styles.dataRow}><Text style={styles.rowLabel}>{row.label}</Text><Text style={styles.count}>{row.count}</Text></Pressable>)}</ScrollView>}</View>;
}

export function CommitTimelineChart({ metric, width }: { metric: InsightMetric; width: number }) {
  const [selected, setSelected] = useState('Chọn cột để xem số commit · thời gian UTC.');
  const rows = metric.buckets.map(b => ({ date: b.start.slice(0, 10), count: b.count }));
  if (!rows.length) return <Text style={styles.muted}>Không có bucket đã xác minh.</Text>;
  const chartWidth = Math.max(width, rows.length * 42 + 48);
  return <><ScrollView horizontal showsHorizontalScrollIndicator={chartWidth > width} style={styles.chartScroll}>
    <BarChart data={rows} xKey="date" series={[{ yKey: 'count', label: 'Commit' }]} width={chartWidth} height={180} showHorizontalGridLines theme={theme} barRadius={5} barWidthRatio={0.57} yDomain={[0, axisMaximum(rows.map(r => r.count))]} yTickCount={5} formatXLabel={v => shortDate(String(v))} formatYLabel={integerTick} showValuesOnTopOfBars legend={false} interaction={{ mode: 'tap', onSelect: e => setSelected(`${e.raw?.date}: ${e.value} commit quan sát được`) }} tooltip accessibilityLabel="Biểu đồ cột commit theo thời gian UTC" />
  </ScrollView><Selection>{selected}</Selection><DataChoices title="commit" rows={rows.map(r => ({ label: r.date, count: r.count }))} onSelect={setSelected} /></>;
}

export function ContributorBarChart({ metric, width, memberLabel }: { metric: InsightMetric; width: number; memberLabel: (id: string) => string }) {
  const [selected, setSelected] = useState('Theo author · gán thành viên bằng lịch sử đã xác minh.');
  const rows = contributorRows(metric.contributors, memberLabel);
  if (!rows.length) return <Text style={styles.muted}>Chưa xác định contributor.</Text>;
  return <><ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled>
    <BarChart data={rows} xKey="label" series={[{ yKey: 'count', label: 'Authored commits' }]} width={width} height={Math.max(180, rows.length * 36 + 48)} theme={theme} orientation="horizontal" barRadius={4} barWidthRatio={0.5} yDomain={[0, Math.max(1, ...rows.map(r => r.count))]} yTickCount={Math.min(5, Math.max(1, ...rows.map(r => r.count)) + 1)} showHorizontalGridLines formatXLabel={v => String(v).length > 20 ? String(v).slice(0, 18) + '…' : String(v)} formatYLabel={integerTick} showValuesOnTopOfBars legend={false} tooltip interaction={{ mode: 'tap', onSelect: e => setSelected(`${e.raw?.label}: ${e.value} commit · ${e.raw?.detail}`) }} accessibilityLabel="Biểu đồ authored commits theo contributor" />
  </ScrollView><Selection>{selected}</Selection><DataChoices title="contributor" rows={rows} onSelect={setSelected} /></>;
}

export function GitActivityHeatmap({ metric, compact, width = 340 }: { metric: InsightMetric; compact: boolean; width?: number }) {
  const [selected, setSelected] = useState('Chạm hoặc di chuột vào một ngày để xem hoạt động.');
  const layout = heatmapPresentation(metric.buckets);
  const maximum = Math.max(1, ...metric.buckets.map(b => b.count));
  const size = compact ? 18 : 21, step = size + 4;
  const columns = Math.min(7, Math.max(1, layout.days.length));
  const tileWidth = Math.min(68, Math.max(44, (width - (columns - 1) * 6) / columns));
  const weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  const dayCell = (day: { date: string; count: number | null; inRange?: boolean }, tile = false) => {
    if (day.inRange === false) return <View key={day.date} style={{ width: size, height: step }} />;
    const detail = `${day.date}: ${day.count === null ? 'Chưa có bucket xác minh' : `${day.count} event quan sát được`} · UTC`;
    const level = day.count === null || day.count === 0 ? 0 : Math.min(4, Math.ceil(day.count / maximum * 4));
    const color = day.count === null ? '#FFFFFF' : heatColors[level];
    return <Pressable key={day.date} accessibilityRole="button" accessibilityLabel={detail} onPress={() => setSelected(detail)} onHoverIn={() => setSelected(detail)} onFocus={() => setSelected(detail)} hitSlop={tile ? 0 : 2} style={({ pressed }) => [tile ? styles.dayTile : { width: size, height: size, marginBottom: 4, borderRadius: 3 }, { width: tile ? tileWidth : size, borderWidth: 1, borderColor: pressed || selected.startsWith(day.date) ? chartBlue : '#E7EDF5', backgroundColor: tile ? '#FAFCFF' : color }]}>
      {tile && <><Text style={styles.kpiNote}>{weekdays[(new Date(day.date + 'T00:00:00Z').getUTCDay() + 6) % 7]}</Text><View style={[styles.dayCount, { backgroundColor: color }]}><Text style={{ fontSize: 16, fontWeight: '600', color: level >= 3 ? '#FFFFFF' : '#28446B' }}>{day.count}</Text></View><Text style={styles.kpiNote}>{shortDate(day.date)}</Text></>}
    </Pressable>;
  };
  return <><ScrollView horizontal showsHorizontalScrollIndicator style={styles.chartScroll}>
    {layout.mode === 'days' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: columns * (tileWidth + 6) - 6, paddingVertical: 6 }}>{layout.days.map(day => dayCell(day, true))}</View> : <View style={{ flexDirection: 'row', paddingBottom: 4 }}>
      <View style={{ width: 28, paddingTop: 24 }}>{weekdays.map(day => <Text key={day} style={{ height: step, fontSize: 10, color: '#64748B' }}>{day}</Text>)}</View>
      {layout.weeks.map(week => <View key={week.key} style={{ width: step }}><Text style={[styles.month, { width: step }]} accessibilityLabel={week.month}>{week.month ? week.month.split(' ')[1].split('/')[0] : ''}</Text>{week.days.map(day => dayCell(day))}</View>)}
    </View>}
  </ScrollView><View style={styles.legend}><Text style={styles.kpiNote}>Ít</Text>{heatColors.map(color => <View key={color} style={{ width: 13, height: 13, borderRadius: 2, backgroundColor: color }} />)}<Text style={styles.kpiNote}>Nhiều{layout.mode === 'calendar' ? ' · ô trắng: chưa xác minh' : ` · ${layout.days.length} ngày có bucket`}</Text></View><Selection>{selected}</Selection></>;
}

export function RepositoryPulseDonut({ metric, width }: { metric: InsightMetric; width: number }) {
  const [selected, setSelected] = useState('Các event quan sát được, không phải điểm Contribution.');
  const [index, setIndex] = useState<number>();
  const parts = pulseParts(metric);
  if (!parts) return <Text style={styles.muted}>Không đủ dữ liệu category nhất quán để vẽ tỷ lệ.</Text>;
  const rows = parts.map(p => ({ ...p, label: pulseLabels[p.key] }));
  const choose = (i: number) => { setIndex(i); setSelected(`${rows[i].label}: ${rows[i].count} event (${rows[i].percentage.toFixed(1)}%)`); };
  return <><View style={[styles.pulse, width < 390 && { flexDirection: 'column' }]}>
    <View style={{ alignSelf: 'center' }}>{metric.total === 0 ? <View style={styles.zeroDonut}><Text style={styles.kpiValue}>0</Text><Text style={styles.muted}>event quan sát</Text></View> : <PieChart data={rows} valueKey="count" labelKey="label" colorKey="color" width={154} height={160} innerRadiusRatio={0.72} theme={theme} legend={false} selectedIndex={index} interaction={{ mode: 'tap', onSelect: e => choose(e.index) }} activeSlice={{ activeOffset: 3 }} centerLabel={<View style={{ alignItems: 'center' }}><Text style={styles.kpiValue}>{metric.total}</Text><Text style={styles.kpiNote}>event quan sát</Text></View>} accessibilityLabel="Repository Pulse theo loại sự kiện" />}</View>
    <View style={{ flex: 1, minWidth: 120, width: width < 390 ? '100%' : undefined }}>{rows.map((p, i) => <Pressable key={p.key} accessibilityRole="button" accessibilityState={{ selected: i === index }} hitSlop={4} onPress={() => choose(i)} onHoverIn={() => choose(i)} style={[styles.pulseRow, index === i && { backgroundColor: '#EFF5FF' }]}><View style={[styles.dot, { backgroundColor: p.color }]} /><Text style={styles.rowLabel}>{p.label}</Text><Text style={styles.count}>{p.count} <Text style={styles.kpiNote}>({p.percentage.toFixed(1)}%)</Text></Text></Pressable>)}</View>
  </View><Selection>{selected}</Selection></>;
}

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, borderColor: '#E2E9F4', borderRadius: 14, backgroundColor: '#FFFFFF', gap: 8, minWidth: 0, boxShadow: '0px 2px 8px rgba(34, 73, 130, 0.035)' },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }, heading: { color: c.ink, fontSize: 16, fontWeight: '700', letterSpacing: -0.3 },
  badge: { backgroundColor: '#F0F5FF', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5 }, badgeText: { color: '#3562A0', fontSize: 10, fontWeight: '500' },
  muted: { fontSize: 12, lineHeight: 19, color: '#64748B' }, empty: { minHeight: 145, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 20 },
  kpi: { padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderColor: '#E2E9F4', borderRadius: 12, backgroundColor: '#FFFFFF', flex: 1, minWidth: 0 },
  kpiIcon: { padding: 9, borderRadius: 10, backgroundColor: '#EEF4FF' }, kpiLabel: { color: '#35456C', fontSize: 12, fontWeight: '500' }, kpiValue: { color: c.ink, fontSize: 26, fontWeight: '700', letterSpacing: -0.6, fontVariant: ['tabular-nums'] }, kpiNote: { fontSize: 11, color: '#64748B', lineHeight: 17 },
  chartScroll: { maxWidth: '100%' }, selection: { fontSize: 11, color: '#526581', lineHeight: 17, minHeight: 20 },
  link: { color: '#2563B9', fontSize: 11, fontWeight: '500' }, dataToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 }, dataRow: { flexDirection: 'row', minHeight: 44, alignItems: 'center', gap: 12, borderBottomWidth: 1, borderColor: '#F0F3F9' },
  count: { color: c.ink, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] }, rowLabel: { color: '#35456C', fontSize: 12, flex: 1 },
  month: { width: 70, height: 24, color: '#526581', fontSize: 10, paddingTop: 3 }, legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, paddingVertical: 4 },
  dayTile: { alignItems: 'center', paddingVertical: 7, gap: 3, borderRadius: 8 }, dayCount: { width: 32, height: 28, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  pulse: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 180 }, pulseRow: { flexDirection: 'row', minHeight: 36, alignItems: 'center', gap: 7, paddingHorizontal: 4, borderRadius: 5 }, dot: { width: 8, height: 8, borderRadius: 4 }, zeroDonut: { width: 160, height: 160, borderWidth: 19, borderColor: '#EDF1F8', borderRadius: 80, alignItems: 'center', justifyContent: 'center' },
});

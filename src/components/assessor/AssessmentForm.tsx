import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import type { AssessmentInput, AssessmentRubric, DraftAssessment, SubmitReportRequest } from '@/services/assessor.service';
import { AutoGrowingTextInput } from '@/components/ui/AutoGrowingTextInput';
import { assessorDetailStyles as s } from './assessor-ui';
import { colors } from '@/constants/colors';

export function restoreAssessment(rubric: AssessmentRubric, draft: DraftAssessment | null | undefined): AssessmentInput {
  const saved = draft?.rubricVersion === rubric.version ? draft : undefined;
  return {
    rubricVersion: rubric.version,
    scores: rubric.criteria.map(({ code }) => {
      const row = saved?.scores?.find(item => item?.code === code);
      return { code, score: row?.score ?? null, reason: row?.reason ?? '', ...(row?.evidence != null && { evidence: row.evidence }) };
    }),
    conditions: rubric.conditions.map(({ code }) => {
      const row = saved?.conditions?.find(item => item?.code === code);
      return { code, passed: row?.passed ?? null, reason: row?.reason ?? '' };
    }),
  };
}

export function emptyAssessment(rubric: AssessmentRubric): AssessmentInput {
  return restoreAssessment(rubric, null);
}
function validScore(score: unknown): score is number {
  return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100
    && Math.abs(score * 100 - Math.round(score * 100)) < 0.000001;
}

export function parseCriterionScore(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  const parsed = Number(normalized);
  return /^(?:[0-9]+(?:[.][0-9]{0,2})?|[.][0-9]{1,2})$/.test(normalized) && validScore(parsed) ? parsed : null;
}

export function assessmentError(rubric: AssessmentRubric, value: AssessmentInput): string {
  if (value.rubricVersion !== rubric.version || value.scores.length !== rubric.criteria.length || value.conditions.length !== rubric.conditions.length) return 'Rubric đã thay đổi. Vui lòng tải lại hồ sơ.';
  for (const c of rubric.criteria) {
    const matches = value.scores.filter(s => s.code === c.code), row = matches[0];
    if (matches.length !== 1 || !row.reason.trim() || row.reason.trim().length > 4000) return `Bổ sung nhận xét cho ${c.name} (tối đa 4.000 ký tự).`;
    if (row.score === null) return `Vui lòng nhập điểm cho ${c.name}.`;
    if (!validScore(row.score)) return `Điểm ${c.name} phải từ 0–100, tối đa 2 số thập phân.`;
    if (row.evidence != null && row.evidence.length > 4000) return `Minh chứng cho ${c.name} được chứa tối đa 4.000 ký tự.`;
  }
  for (const c of rubric.conditions) {
    const matches = value.conditions.filter(s => s.code === c.code);
    if (matches.length === 1 && typeof matches[0].passed !== 'boolean') return `Vui lòng chọn kết quả cho điều kiện: ${c.description}.`;
    if (matches.length !== 1 || !matches[0].reason.trim() || matches[0].reason.trim().length > 4000) return `Nhận xét cho điều kiện “${c.description}” phải có từ 1 đến 4.000 ký tự.`;
  }
  return '';
}

export function prepareAssessment(rubric: AssessmentRubric, value: AssessmentInput):
  { error: string } | { assessment: SubmitReportRequest['assessment'] } {
  const error = assessmentError(rubric, value);
  if (error) return { error };
  return {
    assessment: {
      rubricVersion: rubric.version,
      scores: value.scores.map(({ code, score, reason, evidence }) => ({
        code, score: score!, reason: reason.trim(), ...(evidence != null && { evidence: evidence.trim() }),
      })),
      conditions: value.conditions.map(({ code, passed, reason }) => ({ code, passed: passed!, reason: reason.trim() })),
    },
  };
}
export function assessmentPreview(rubric: AssessmentRubric, value: AssessmentInput) {
  const complete = rubric.criteria.every(c => {
    const score = value.scores.find(row => row.code === c.code)?.score;
    return validScore(score);
  }) && rubric.conditions.every(c => typeof value.conditions.find(row => row.code === c.code)?.passed === 'boolean');
  if (!complete) return { total: null, outcome: null };
  const total = rubric.criteria.reduce((sum, c) => sum + Math.round(value.scores.find(row => row.code === c.code)!.score! * 100) * c.weight, 0) / 10000;
  return { total, outcome: total >= rubric.passingScore && rubric.conditions.every(c => value.conditions.find(row => row.code === c.code)?.passed === true) ? 1 : 2 };
}
const displayPoints = (score: number) => score.toLocaleString('vi-VN', { maximumFractionDigits: 4 });

function isCriterionComplete(row: AssessmentInput['scores'][number] | undefined): boolean {
  if (!row) return false;
  const reasonValid = row.reason.trim().length > 0 && row.reason.trim().length <= 4000;
  if (!reasonValid) return false;
  return validScore(row.score) && (row.evidence == null || row.evidence.length <= 4000);
}

function isConditionComplete(row: AssessmentInput['conditions'][number] | undefined): boolean {
  if (!row) return false;
  return typeof row.passed === 'boolean' && row.reason.trim().length > 0 && row.reason.trim().length <= 4000;
}

/** Pinned score summary bar rendered above the report ScrollView. */
export function AssessmentScoreSummaryBar({
  rubric,
  value,
  contentDone,
  contentTotal,
  onOpenReference,
}: {
  rubric: AssessmentRubric;
  value: AssessmentInput;
  contentDone: number;
  contentTotal: number;
  onOpenReference?: () => void;
}) {
  const narrow = useWindowDimensions().width < 700;
  const preview = assessmentPreview(rubric, value);
  const scoredRows = rubric.criteria.filter(c => {
    const score = value.scores.find(row => row.code === c.code)?.score;
    return validScore(score);
  });
  const partialTotal = scoredRows.reduce((sum, c) => {
    const score = value.scores.find(row => row.code === c.code)!.score!;
    return sum + Math.round(score * 100) * c.weight;
  }, 0) / 10000;

  const criteriaDone = rubric.criteria.filter(c => isCriterionComplete(value.scores.find(r => r.code === c.code))).length;
  const conditionsDone = rubric.conditions.filter(c => isConditionComplete(value.conditions.find(r => r.code === c.code))).length;

  const scoreText = preview.total !== null
    ? `${displayPoints(preview.total)} / 100 điểm`
    : scoredRows.length > 0
      ? `${displayPoints(partialTotal)} / 100 điểm`
      : '-- / 100 điểm';

  const badgeLabel = preview.outcome === 1
    ? 'Đạt'
    : preview.outcome === 2
      ? 'Không đạt'
      : 'Chưa hoàn tất';
  const badgeBoxStyle = preview.outcome === 1
    ? s.stickyOutcomeBadgePass
    : preview.outcome === 2
      ? s.stickyOutcomeBadgeFail
      : s.stickyOutcomeBadgePending;
  const badgeTextStyle = preview.outcome === 1
    ? s.stickyOutcomeTextPass
    : preview.outcome === 2
      ? s.stickyOutcomeTextFail
      : s.stickyOutcomeTextPending;

  return (
    <View role="region" accessibilityLabel="Tổng điểm dự kiến" style={s.stickySummaryOuter}>
      <View style={[s.stickySummaryInner, narrow && s.stickySummaryInnerMobile]}>
        <View style={s.stickySummaryTopRow}>
          <View style={s.stickyScoreCluster}>
            <Text style={s.stickyScoreLabel}>Tổng điểm dự kiến:</Text>
            <Text style={s.stickyScoreValue}>{scoreText}</Text>
            <Text style={s.stickyThresholdText}>
              ({preview.total === null && scoredRows.length > 0 ? 'tạm tính · ' : ''}ngưỡng đạt {rubric.passingScore}/100)
            </Text>
            <View style={[s.stickyOutcomeBadge, badgeBoxStyle]}>
              <Text style={[s.stickyOutcomeText, badgeTextStyle]}>{badgeLabel}</Text>
            </View>
          </View>
          {onOpenReference && (
            <Pressable
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Xem hồ sơ dự án"
              onPress={onOpenReference}
              style={({ pressed }) => [
                s.stickyReferenceButton,
                narrow && s.stickyReferenceButtonMobile,
                pressed && { opacity: 0.75 },
              ]}
            >
              <SymbolView
                name={{ ios: 'doc.text.magnifyingglass', android: 'description', web: 'description' }}
                size={15}
                tintColor={colors.primaryDark}
              />
              <Text style={s.stickyReferenceButtonText}>Xem hồ sơ dự án</Text>
            </Pressable>
          )}
        </View>
        <View style={s.stickyProgressRow}>
          <Text style={[s.stickyProgressItem, contentDone === contentTotal && s.stickyProgressDone]}>
            Nội dung: {contentDone}/{contentTotal}
          </Text>
          <Text style={s.stickyProgressSep}>|</Text>
          <Text style={[s.stickyProgressItem, criteriaDone === rubric.criteria.length && s.stickyProgressDone]}>
            Tiêu chí: {criteriaDone}/{rubric.criteria.length}
          </Text>
          <Text style={s.stickyProgressSep}>|</Text>
          <Text style={[s.stickyProgressItem, conditionsDone === rubric.conditions.length && s.stickyProgressDone]}>
            Điều kiện: {conditionsDone}/{rubric.conditions.length}
          </Text>
        </View>
      </View>
    </View>
  );
}

export function AssessmentForm({
  rubric,
  value,
  onChange,
  disabled = false,
  showInlineSummary = false,
}: {
  rubric: AssessmentRubric;
  value: AssessmentInput;
  onChange?: (value: AssessmentInput) => void;
  disabled?: boolean;
  showInlineSummary?: boolean;
}) {
  const { width } = useWindowDimensions();
  const compactHeader = width < 460;
  const [collapsedCodes, setCollapsedCodes] = useState<Record<string, boolean>>({});
  const preview = assessmentPreview(rubric, value);
  const allCollapsed = rubric.criteria.length > 0 && rubric.criteria.every(c => !!collapsedCodes[c.code]);

  const toggleAllCriteria = () => {
    if (allCollapsed) {
      setCollapsedCodes({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const c of rubric.criteria) next[c.code] = true;
    setCollapsedCodes(next);
  };

  return <View style={{ gap: 12 }}>
    <View style={s.criteriaHeaderRow}>
      <Text style={s.sectionTitle}>Đánh giá theo tiêu chí</Text>
      {rubric.criteria.length > 0 && (
        <Pressable
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={allCollapsed ? 'Mở rộng tất cả tiêu chí' : 'Thu gọn tất cả tiêu chí'}
          onPress={toggleAllCriteria}
          style={({ pressed }) => [s.collapseAllButton, pressed && { opacity: 0.72 }]}
        >
          <SymbolView
            name={{
              ios: allCollapsed ? 'chevron.down' : 'chevron.up',
              android: allCollapsed ? 'unfold_more' : 'unfold_less',
              web: allCollapsed ? 'unfold_more' : 'unfold_less',
            }}
            size={15}
            tintColor={colors.primary}
          />
          <Text style={s.collapseAllText}>{allCollapsed ? 'Mở rộng tất cả' : 'Thu gọn tất cả'}</Text>
        </Pressable>
      )}
    </View>
    <Text style={s.muted}>
      {rubric.code} · Phiên bản {rubric.version} · Điểm đạt {rubric.passingScore}/100. Nhập điểm từ 0 đến 100, tối đa hai chữ số thập phân.
    </Text>
    {(disabled || showInlineSummary) && (
      <View style={[s.input, { gap: 6, backgroundColor: colors.background }]}>
        <Text style={s.label}>Tổng điểm dự kiến: {preview.total === null ? 'Chưa chấm' : displayPoints(preview.total) + '/100'}</Text>
        <Text style={s.body}>Kết quả dự kiến: {preview.outcome === null ? 'Chưa chấm' : preview.outcome === 1 ? 'Đạt yêu cầu' : 'Không đạt'}</Text>
      </View>
    )}
    {rubric.criteria.map((c, index) => {
      const row = value.scores.find(r => r.code === c.code); if (!row) return null;
      const isCollapsed = !!collapsedCodes[c.code];
      const complete = isCriterionComplete(row);
      const change = (patch: Partial<typeof row>) => onChange?.({ ...value, scores: value.scores.map(r => r.code === c.code ? { ...r, ...patch } : r) });
      const scoreBadgeLabel = row.score === null ? 'Chưa chấm' : `${displayPoints(row.score)}/100`;

      return (
        <View key={c.code} style={s.criterionCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tiêu chí ${index + 1}: ${c.name}`}
            accessibilityState={{ expanded: !isCollapsed }}
            onPress={() => setCollapsedCodes(prev => ({ ...prev, [c.code]: !isCollapsed }))}
            style={({ pressed }) => [
              s.criterionHeader,
              isCollapsed && s.criterionHeaderCollapsed,
              pressed && { opacity: 0.8 },
            ]}
          >
            <View style={s.criterionHeaderLeft}>
              <Text style={s.criterionIndex}>{index + 1}.</Text>
              <Text numberOfLines={isCollapsed ? 1 : 2} style={s.criterionTitle}>
                {c.name}
              </Text>
              <View style={s.criterionWeightPill}>
                <Text style={s.criterionWeightText}>
                  {compactHeader && isCollapsed ? `${c.weight}%` : `Trọng số ${c.weight}%`}
                </Text>
              </View>
            </View>
            <View style={s.criterionHeaderRight}>
              <View style={[s.criterionScoreChip, row.score === null && s.criterionScoreChipEmpty]}>
                <Text style={[s.criterionScoreChipText, row.score === null && s.criterionScoreChipTextEmpty]}>
                  {scoreBadgeLabel}
                </Text>
              </View>
              <SymbolView
                name={{
                  ios: complete ? 'checkmark.circle.fill' : 'exclamationmark.triangle.fill',
                  android: complete ? 'check_circle' : 'warning',
                  web: complete ? 'check_circle' : 'warning',
                }}
                size={16}
                tintColor={complete ? colors.success : colors.warning}
              />
              <SymbolView
                name={{
                  ios: isCollapsed ? 'chevron.down' : 'chevron.up',
                  android: isCollapsed ? 'keyboard_arrow_down' : 'keyboard_arrow_up',
                  web: isCollapsed ? 'keyboard_arrow_down' : 'keyboard_arrow_up',
                }}
                size={18}
                tintColor={colors.textSecondary}
              />
              {row.evidence != null && <>
                <Text style={s.label}>Minh chứng</Text>
                <AutoGrowingTextInput
                  accessibilityLabel={`Minh chứng ${c.name}`}
                  multiline
                  minHeight={48}
                  maxLength={4000}
                  value={row.evidence}
                  editable={!disabled && !!onChange}
                  onChangeText={evidence => change({ evidence })}
                  style={s.input}
                />
              </>}
            </View>
          </Pressable>

          {!isCollapsed && (
            <View style={s.criterionBody}>
              <ScoreInput name={c.name} score={row.score} disabled={disabled || !onChange} onChange={score => change({ score })} />
              <Text style={s.muted}>Điểm quy đổi: {row.score === null ? 'Chưa chấm' : displayPoints(row.score * c.weight / 100) + ' / ' + c.weight + ' điểm'}</Text>
              <Text style={s.label}>Nhận xét *</Text>
              <AutoGrowingTextInput
                accessibilityLabel={`Nhận xét ${c.name}`}
                placeholder="Nhận xét (bắt buộc)"
                multiline
                minHeight={68}
                textAlignVertical="top"
                value={row.reason}
                editable={!disabled && !!onChange}
                onChangeText={reason => change({ reason })}
                style={s.input}
              />
            </View>
          )}
        </View>
      );
    })}

    <Text style={s.sectionTitle}>Điều kiện bắt buộc</Text>
    <Text style={s.muted}>Các điều kiện không cộng điểm. Tất cả điều kiện bắt buộc phải đạt để dự án đạt thẩm định.</Text>
    {rubric.conditions.map(c => {
      const row = value.conditions.find(r => r.code === c.code); if (!row) return null;
      const change = (patch: Partial<typeof row>) => onChange?.({ ...value, conditions: value.conditions.map(r => r.code === c.code ? { ...r, ...patch } : r) });
      const copyright = c.code === 'no_copyright_violation';
      const description = copyright ? 'Có dấu hiệu vi phạm bản quyền?' : c.description;
      const options = [
        { label: copyright ? 'Không' : 'Đạt', passed: true as boolean | null, activeStyle: s.segmentedButtonPassActive, activeText: s.segmentedTextPassActive },
        { label: copyright ? 'Có' : 'Không đạt', passed: false as boolean | null, activeStyle: s.segmentedButtonFailActive, activeText: s.segmentedTextFailActive },
      ];
      return (
        <View key={c.code} style={s.detailCriterion}>
          <Text style={s.label}>{description}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={description} style={s.segmentedGroup}>
            {options.map(option => {
              const active = row.passed === option.passed;
              return (
                <Pressable
                  hitSlop={4}
                  key={option.label}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  disabled={disabled || !onChange}
                  onPress={() => change({ passed: option.passed })}
                  style={({ pressed }) => [
                    s.segmentedButton,
                    active && option.activeStyle,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text style={[s.segmentedText, active && option.activeText]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <AutoGrowingTextInput
            accessibilityLabel={`Nhận xét ${c.description}`}
            placeholder="Nhận xét (bắt buộc)"
            multiline
            minHeight={68}
            textAlignVertical="top"
            value={row.reason}
            editable={!disabled && !!onChange}
            onChangeText={reason => change({ reason })}
            style={s.input}
          />
        </View>
      );
    })}
  </View>;
}

function ScoreInput({ name, score, disabled, onChange }: { name: string; score: number | null; disabled: boolean; onChange: (score: number | null) => void }) {
  const [entry, setEntry] = useState<{ raw: string; score: number | null } | null>(null);
  const raw = entry && entry.score === score ? entry.raw : score == null ? '' : String(score);
  return <View>
    <Text style={s.label}>Điểm {name} (0–100)</Text>
    <TextInput accessibilityLabel={'Điểm ' + name} inputMode="decimal" placeholder="Chưa chấm"
      value={raw} editable={!disabled} style={s.input} onChangeText={text => {
        const next = parseCriterionScore(text);
        setEntry({ raw: text, score: next });
        onChange(next);
      }} />
    {raw !== '' && score === null && <Text style={s.error}>Điểm phải từ 0 đến 100 và có tối đa hai chữ số thập phân.</Text>}
  </View>;
}

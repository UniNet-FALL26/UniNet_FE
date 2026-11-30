import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import type { AssessmentInput, AssessmentRubric } from '@/services/assessor.service';
import { AutoGrowingTextInput } from '@/components/ui/AutoGrowingTextInput';
import { assessorDetailStyles as s } from './assessor-ui';
import { colors } from '@/constants/colors';

export function emptyAssessment(rubric: AssessmentRubric): AssessmentInput {
  return { rubricVersion: rubric.version, scores: rubric.criteria.map(c => ({ code: c.code, score: null, reason: '', evidence: null })), conditions: rubric.conditions.map(c => ({ code: c.code, passed: null, reason: '' })) };
}
export function assessmentError(rubric: AssessmentRubric, value: AssessmentInput): string {
  if (value.rubricVersion !== rubric.version || value.scores.length !== rubric.criteria.length || value.conditions.length !== rubric.conditions.length) return 'Rubric đã thay đổi. Vui lòng tải lại hồ sơ.';
  for (const c of rubric.criteria) {
    const matches = value.scores.filter(s => s.code === c.code), row = matches[0];
    if (matches.length !== 1 || !row.reason.trim() || row.reason.trim().length > 4000) return `Bổ sung lý do đánh giá cho ${c.name} (tối đa 4.000 ký tự).`;
    if (row.score !== null && (!Number.isFinite(row.score) || row.score < 0 || row.score > 100 || Math.abs(row.score * 100 - Math.round(row.score * 100)) > 0.000001)) return `Điểm ${c.name} phải từ 0–100, tối đa 2 số thập phân.`;
    if (row.score !== null && !row.evidence?.trim()) return `Bổ sung minh chứng cho ${c.name}.`;
  }
  for (const c of rubric.conditions) {
    const matches = value.conditions.filter(s => s.code === c.code);
    if (matches.length !== 1 || !matches[0].reason.trim() || matches[0].reason.trim().length > 4000) return `Bổ sung lý do cho điều kiện: ${c.description}.`;
  }
  return '';
}
// API scores stay on the published 0–100 scale; the UI selects 0–10.
export function scoreFromTen(score: number): number {
  if (!Number.isInteger(score) || score < 0 || score > 10) throw new Error('Điểm phải là số nguyên từ 0 đến 10.');
  return score * 10;
}
export function assessmentPreview(rubric: AssessmentRubric, value: AssessmentInput) {
  const complete = rubric.criteria.every(c => {
    const score = value.scores.find(row => row.code === c.code)?.score;
    return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100;
  }) && rubric.conditions.every(c => typeof value.conditions.find(row => row.code === c.code)?.passed === 'boolean');
  if (!complete) return { total: null, outcome: 4 };
  const total = rubric.criteria.reduce((sum, c) => sum + Math.round(value.scores.find(row => row.code === c.code)!.score! * 100) * c.weight, 0) / 10000;
  return { total, outcome: total >= rubric.passingScore && rubric.conditions.every(c => value.conditions.find(row => row.code === c.code)?.passed === true) ? 1 : 2 };
}
const displayPoints = (score: number) => score.toLocaleString('vi-VN', { maximumFractionDigits: 4 });

function isCriterionComplete(row: AssessmentInput['scores'][number] | undefined): boolean {
  if (!row) return false;
  const reasonValid = row.reason.trim().length > 0 && row.reason.trim().length <= 4000;
  if (!reasonValid) return false;
  return row.score === null || !!row.evidence?.trim();
}

function isConditionComplete(row: AssessmentInput['conditions'][number] | undefined): boolean {
  if (!row) return false;
  return row.reason.trim().length > 0 && row.reason.trim().length <= 4000;
}

/** Pinned score summary bar rendered above the report ScrollView. */
export function AssessmentScoreSummaryBar({
  rubric,
  value,
  contentDone,
  contentTotal = 3,
  onOpenReference,
}: {
  rubric: AssessmentRubric;
  value: AssessmentInput;
  contentDone: number;
  contentTotal?: number;
  onOpenReference?: () => void;
}) {
  const narrow = useWindowDimensions().width < 700;
  const preview = assessmentPreview(rubric, value);
  const scoredRows = rubric.criteria.filter(c => {
    const score = value.scores.find(row => row.code === c.code)?.score;
    return typeof score === 'number' && Number.isFinite(score);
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
      : 'Chưa đủ cơ sở / Chưa hoàn tất';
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
      {rubric.code} · Phiên bản {rubric.version} · Điểm đạt {rubric.passingScore}/100. Chọn điểm 0–10 cho từng tiêu chí (điểm quy đổi = điểm ÷ 10 × trọng số). Chọn “Chưa đủ minh chứng” khi chưa thể chấm; không dùng điểm 0 thay thế.
    </Text>
    {(disabled || showInlineSummary) && (
      <View style={[s.input, { gap: 6, backgroundColor: colors.background }]}>
        <Text style={s.label}>{disabled ? 'Tổng điểm theo trọng số' : 'Tổng điểm dự kiến'}: {preview.total === null ? 'Chưa đủ minh chứng' : displayPoints(preview.total) + '/100'}</Text>
        <Text style={s.body}>Kết quả{disabled ? '' : ' dự kiến'}: {preview.outcome === 4 ? 'Chưa đủ minh chứng' : preview.outcome === 1 ? 'Đạt yêu cầu' : 'Không đạt'}</Text>
      </View>
    )}
    {rubric.criteria.map((c, index) => {
      const row = value.scores.find(r => r.code === c.code); if (!row) return null;
      const isCollapsed = !!collapsedCodes[c.code];
      const complete = isCriterionComplete(row);
      const change = (patch: Partial<typeof row>) => onChange?.({ ...value, scores: value.scores.map(r => r.code === c.code ? { ...r, ...patch } : r) });
      const scoreBadgeLabel = row.score === null ? 'Chưa đủ MC' : `${displayPoints(row.score / 10)}/10`;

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
            </View>
          </Pressable>

          {!isCollapsed && (
            <View style={s.criterionBody}>
              <ScoreInput name={c.name} score={row.score} disabled={disabled || !onChange} onChange={score => change({ score })} />
              <Text style={s.muted}>Điểm quy đổi: {row.score === null ? 'Chưa đủ minh chứng' : displayPoints(row.score * c.weight / 100) + ' / ' + c.weight + ' điểm'}</Text>
              <Text style={s.label}>Lý do đánh giá *</Text>
              <AutoGrowingTextInput
                accessibilityLabel={`Lý do ${c.name}`}
                placeholder="Lý do đánh giá (bắt buộc)"
                multiline
                minHeight={68}
                textAlignVertical="top"
                maxLength={4000}
                value={row.reason}
                editable={!disabled && !!onChange}
                onChangeText={reason => change({ reason })}
                style={s.input}
              />
              <Text style={s.label}>Minh chứng{row.score === null ? ' (nếu có)' : ' *'}</Text>
              <AutoGrowingTextInput
                accessibilityLabel={`Minh chứng ${c.name}`}
                placeholder="Tài liệu, đường dẫn hoặc vị trí minh chứng"
                multiline
                minHeight={68}
                textAlignVertical="top"
                maxLength={4000}
                value={row.evidence ?? ''}
                editable={!disabled && !!onChange}
                onChangeText={evidence => change({ evidence })}
                style={s.input}
              />
            </View>
          )}
        </View>
      );
    })}

    <Text style={s.sectionTitle}>Điều kiện bắt buộc</Text>
    <Text style={s.muted}>Các điều kiện không cộng điểm. Một điều kiện không đạt khiến kết quả không đạt; chưa đủ cơ sở thì kết quả là chưa đủ minh chứng.</Text>
    {rubric.conditions.map(c => {
      const row = value.conditions.find(r => r.code === c.code); if (!row) return null;
      const change = (patch: Partial<typeof row>) => onChange?.({ ...value, conditions: value.conditions.map(r => r.code === c.code ? { ...r, ...patch } : r) });
      const options = [
        { label: 'Đạt', passed: true as boolean | null, activeStyle: s.segmentedButtonPassActive, activeText: s.segmentedTextPassActive },
        { label: 'Không Đạt', passed: false as boolean | null, activeStyle: s.segmentedButtonFailActive, activeText: s.segmentedTextFailActive },
        { label: 'Chưa đủ cơ sở', passed: null as boolean | null, activeStyle: s.segmentedButtonUnknownActive, activeText: s.segmentedTextUnknownActive },
      ];
      return (
        <View key={c.code} style={s.detailCriterion}>
          <Text style={s.label}>{c.description}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={c.description} style={s.segmentedGroup}>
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
            accessibilityLabel={`Lý do ${c.description}`}
            placeholder="Lý do kết luận (bắt buộc)"
            multiline
            minHeight={68}
            textAlignVertical="top"
            maxLength={4000}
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
  const narrow = useWindowDimensions().width < 700;
  if (disabled) return <Text style={s.body}>Điểm: {score === null ? 'Chưa đủ minh chứng' : displayPoints(score / 10) + '/10'}</Text>;
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>Điểm {name}: {score === null ? 'Chưa đủ minh chứng' : displayPoints(score / 10) + '/10'}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={'Điểm ' + name + ' (0–10)'}
        style={[s.scoreSelectorContainer, narrow && s.scoreSelectorContainerNarrow]}
      >
        <View style={s.scoreNumberGroup}>
          {Array.from({ length: 11 }, (_, point) => {
            const active = score === point * 10;
            return (
              <Pressable
                hitSlop={6}
                key={point}
                accessibilityRole="radio"
                accessibilityLabel={name + ': ' + point + '/10'}
                accessibilityState={{ checked: active }}
                onPress={() => onChange(scoreFromTen(point))}
                style={({ pressed }) => [
                  s.scoreNumberButton,
                  active && s.scoreNumberButtonActive,
                  pressed && { opacity: 0.78 },
                ]}
              >
                <Text style={[s.scoreNumberText, active && s.scoreNumberTextActive]}>{point}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          hitSlop={6}
          accessibilityRole="radio"
          accessibilityLabel={name + ': Chưa đủ minh chứng'}
          accessibilityState={{ checked: score === null }}
          onPress={() => onChange(null)}
          style={({ pressed }) => [
            s.insufficientButton,
            narrow && s.insufficientButtonNarrow,
            score === null && s.insufficientButtonActive,
            pressed && { opacity: 0.78 },
          ]}
        >
          <Text style={[s.insufficientText, score === null && s.insufficientTextActive]}>
            Chưa đủ minh chứng
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

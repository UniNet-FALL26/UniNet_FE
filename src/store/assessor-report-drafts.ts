import type { SaveReportDraftRequest } from '@/services/assessor.service';

export const reportContent = {
  recommendations: { label: 'Khuyến nghị', maxLength: 10000, errorCode: 'INVALID_RECOMMENDATIONS' },
  findings: { label: 'Kết quả kiểm tra', maxLength: 30000, errorCode: 'INVALID_FINDINGS' },
} as const;
export type ReportContentField = keyof typeof reportContent;
export const reportContentFields = Object.keys(reportContent) as ReportContentField[];
export type AssessorReportDraft = Record<ReportContentField, string> & {
  assessment?: SaveReportDraftRequest['assessment'];
};

export function reportContentError(field: ReportContentField, value: string, required = true) {
  const { label, maxLength } = reportContent[field];
  const length = value.trim().length;
  return length > maxLength || (required && length === 0)
    ? `${label} phải có ${required ? 'từ 1 đến' : 'tối đa'} ${maxLength.toLocaleString('vi-VN')} ký tự.`
    : '';
}

export function restoreReportDraft(draft: SaveReportDraftRequest): AssessorReportDraft {
  return {
    findings: draft.findings ?? '',
    recommendations: draft.recommendations ?? '',
    assessment: draft.assessment,
  };
}

const drafts = new Map<string, AssessorReportDraft>();
export const emptyAssessorDraft = (): AssessorReportDraft => ({ findings: '', recommendations: '' });
export const assessorReportDrafts = {
  has: (key: string) => drafts.has(key),
  get: (key: string): AssessorReportDraft => drafts.get(key) ?? emptyAssessorDraft(),
  set: (key: string, value: AssessorReportDraft) => {
    drafts.set(key, { findings: value.findings, recommendations: value.recommendations, assessment: value.assessment });
  },
  remove: (key: string) => { drafts.delete(key); },
  clear: () => drafts.clear(),
};

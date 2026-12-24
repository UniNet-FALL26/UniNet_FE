import type { HubProject } from '@/types/project-hub';

export const PROJECT_REPORT_REASONS = [
  'Tên hoặc mô tả dự án chứa từ ngữ bị cấm, xúc phạm hoặc thù ghét',
  'Có dấu hiệu vi phạm bản quyền, sao chép hoặc đạo nhái sản phẩm',
  'Thông tin dự án hoặc thông tin tuyển thành viên sai sự thật',
  'Có dấu hiệu lừa đảo, yêu cầu đóng tiền hoặc thu thập thông tin trái phép',
  'Quảng cáo, spam hoặc tuyển thành viên không liên quan đến dự án',
  'Nội dung đồi trụy, bạo lực hoặc vi phạm quy định cộng đồng',
  'Khác',
] as const;

export function canReportProject(project: HubProject, role: number | undefined, now = Date.now()) {
  const recruitment = project.recruitment;
  return role === 0 && !project.isOwner && project.visibility === 1 &&
    (project.status === 0 || project.status === 1) && recruitment?.status === 1 &&
    (!recruitment.deadline || Date.parse(recruitment.deadline) > now) &&
    (project.currentVersionVerificationStatus !== undefined ? project.currentVersionVerificationStatus !== 'Verified' : project.verification?.status !== 'Verified' && project.verification?.status !== 1);
}

export function projectReportReason(selected: string, other: string) {
  if (!PROJECT_REPORT_REASONS.some(reason => reason === selected)) return '';
  return selected === 'Khác' ? other.trim() : selected;
}
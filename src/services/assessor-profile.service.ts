import { apiRequest } from '@/services/api';
import type { AuthAccount } from '@/types/auth';
import type { ProjectSpecialization } from '@/types/project';
import { assessorCardSection, type AssessorProfileSection, type AssessorProfileSectionValues } from '@/constants/assessor-profile-sections';

export type AssessorDetails = {
  jobTitle: string | null; companyName: string | null; yearsOfExperience: number; expertise: string[];
  education: string | null; university: string | null; linkedInUrl: string | null; gitHubUrl: string | null; portfolioUrl: string | null;
};
export type AssessorPublicProfile = {
  id: string; accountId: string; role: 2; fullName: string; nickname: string;
  avatarUrl: string | null; coverUrl: string | null; bio: string | null;
  contactEmail: string | null; phone: string | null; address: string | null; isVerified: boolean;
  assessorJson: AssessorDetails | null;
  specializations: { id: string; code: string; name: string; isActive: boolean }[];
  createdAt: string; updatedAt: string;
};
export type AssessorProfile = NonNullable<AuthAccount['profile']> & {
  bio: string | null; contactEmail: string | null; phone: string | null; address: string | null;
  universityName?: string | null; major?: string | null; assessorJson?: AssessorDetails | null;
  specializations?: ProjectSpecialization[];
};
type AssessorDetailsInput = Omit<AssessorDetails, 'expertise'> & { expertise?: string[] };
export type AssessorProfileInput = {
  fullName: string; nickname: string; avatarUrl: string | null; coverUrl: string | null;
  bio: string | null; contactEmail: string | null; phone: string | null; address: string | null; assessorJson: AssessorDetailsInput | null;
};
export type AssessorAccount = AuthAccount & { profile: AssessorProfile };
const emptyDetails = (): AssessorDetails => ({ jobTitle: null, companyName: null, yearsOfExperience: 0, expertise: [], education: null, university: null, linkedInUrl: null, gitHubUrl: null, portfolioUrl: null });
// Names returned in AssessorJson are display values, never the IDs to send back.
export function preserveExpertise(details?: AssessorDetails | null): AssessorDetailsInput | null {
  if (!details) return null;
  const { expertise: _expertise, ...rest } = details;
  return rest;
}
export function assessorExpertiseError(cause: unknown) {
  const code = (cause as { code?: string } | null)?.code;
  const messages: Record<string, string> = {
    SPECIALIZATION_IN_USE: 'Không thể bỏ chuyên ngành đang có lịch đặt hoặc hồ sơ thẩm định chưa hoàn thành.',
    SPECIALIZATION_CONFLICT: 'Danh sách chuyên ngành vừa thay đổi. Vui lòng tải lại và kiểm tra trước khi lưu.',
    INVALID_EXPERTISE: 'Vui lòng tải lại và chọn tối đa 30 chuyên ngành hợp lệ đang hoạt động.',
    INVALID_PROFILE: 'Thông tin hồ sơ không hợp lệ. Vui lòng kiểm tra lại.',
    INVALID_NAME: 'Họ và tên không được để trống và tối đa 255 ký tự.',
    INVALID_NICKNAME: 'Biệt danh không được để trống và tối đa 100 ký tự.',
    INVALID_PORTRAIT_ASSET: 'Ảnh không thuộc tài khoản hoặc đã hết hạn.',
    UNAUTHORIZED: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.',
    FORBIDDEN_ROLE: 'Bạn không có quyền thực hiện thao tác này.',
    FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
    ACCOUNT_SUSPENDED: 'Tài khoản của bạn không hoạt động.',
    ASSESSOR_NOT_FOUND: 'Không tìm thấy hồ sơ thẩm định viên.',
    PROFILE_NOT_FOUND: 'Không tìm thấy hồ sơ.',
    ACCOUNT_NOT_FOUND: 'Không tìm thấy tài khoản.',
  };
  if (code && Object.hasOwn(messages, code)) return messages[code];
  return cause instanceof Error ? cause.message : 'Chưa lưu được thông tin.';
}
export function profileSectionInput(profile: AssessorProfile, section: AssessorProfileSection, values: AssessorProfileSectionValues, summary = false, clear = false): AssessorProfileInput {
  const input: AssessorProfileInput = {
    fullName: profile.fullName, nickname: profile.nickname, avatarUrl: profile.avatarUrl ?? null, coverUrl: profile.coverUrl ?? null,
    bio: profile.bio, contactEmail: profile.contactEmail, phone: profile.phone, address: profile.address, assessorJson: preserveExpertise(profile.assessorJson),
  };
  const details: AssessorDetailsInput = { ...preserveExpertise(emptyDetails())!, ...preserveExpertise(profile.assessorJson) }; let changedDetails = false;
  let hasExplicitYears = false;
  for (const [key] of assessorCardSection(section, summary).fields) {
    if (key === 'bio' || key === 'contactEmail' || key === 'phone' || key === 'address') input[key] = values[key].trim() || null;
    else {
      changedDetails = true;
      if (key === 'yearsOfExperience') {
        if (!/^\d+$/.test(values[key]) || Number(values[key]) > 80) throw new Error('Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.');
        details.yearsOfExperience = Number(values[key]);
        hasExplicitYears = !clear;
      } else if (key === 'expertise') {
        if (typeof values[key] !== 'string') throw new Error('Chưa tải được chuyên ngành hiện tại.');
        details.expertise = [...new Set(values[key].split(',').map(value => value.trim().toLowerCase()).filter(Boolean))];
        if (details.expertise.length > 30 || details.expertise.some(value => !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value))) throw new Error('Vui lòng chọn tối đa 30 chuyên ngành hợp lệ.');
      }
      else details[key] = values[key].trim() || null;
    }
  }
  if (changedDetails) {
    input.assessorJson = details.expertise !== undefined || profile.assessorJson != null || hasExplicitYears || Object.values(details).some(value => !!value) ? details : null;
  }
  const validated = input.assessorJson;
  if (validated) {
    for (const key of ['linkedInUrl', 'gitHubUrl', 'portfolioUrl'] as const) {
      if (!validated[key]) continue;
      try { const url = new URL(validated[key]); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || validated[key].length > 2048) throw new Error(); }
      catch { throw new Error('Liên kết phải là URL http/https hợp lệ, không chứa thông tin đăng nhập.'); }
    }
  }
  return input;
}
export const assessorProfileService = {
  getPublic: (profileId: string, signal?: AbortSignal) => apiRequest<AssessorPublicProfile>(`/profile/assessor/${encodeURIComponent(profileId)}`, { method: 'GET', signal, feedback: false }),
  get: (signal?: AbortSignal) => apiRequest<AssessorAccount>('/profile/me', { signal }),
  async withSpecializations(account: AssessorAccount, signal?: AbortSignal): Promise<AssessorAccount> {
    try {
      const detail = await assessorProfileService.getPublic(account.profile.id, signal);
      if (detail.id !== account.profile.id || !Array.isArray(detail.specializations)) throw new Error('Dữ liệu chuyên ngành không hợp lệ.');
      return { ...account, profile: { ...account.profile, specializations: detail.specializations } };
    } catch {
      // Never represent a failed query as an empty list of assignments.
      return { ...account, profile: { ...account.profile, specializations: undefined } };
    }
  },
  save: (input: AssessorProfileInput, signal?: AbortSignal) => apiRequest<AssessorAccount>('/profile/assessor', { method: 'PUT', body: JSON.stringify(input), signal, feedback: false }),
  clear: () => apiRequest<AssessorAccount>('/profile/assessor', { method: 'DELETE', feedback: false }),
  saveSection: async (section: AssessorProfileSection, values: AssessorProfileSectionValues, signal?: AbortSignal, summary = false, clear = false) => {
    const { profile } = await apiRequest<AssessorAccount>('/profile/me', { signal });
    return apiRequest<AssessorAccount>('/profile/assessor', { method: 'PUT', body: JSON.stringify(profileSectionInput(profile, section, values, summary, clear)), signal, feedback: false });
  },
  saveName: async (fullName: string, signal?: AbortSignal) => {
    const { profile } = await apiRequest<AssessorAccount>('/profile/me', { signal });
    const input: AssessorProfileInput = {
      fullName, nickname: profile.nickname, avatarUrl: profile.avatarUrl ?? null, coverUrl: profile.coverUrl ?? null,
      bio: profile.bio, contactEmail: profile.contactEmail, phone: profile.phone, address: profile.address, assessorJson: preserveExpertise(profile.assessorJson),
    };
    return apiRequest<AssessorAccount>('/profile/assessor', { method: 'PUT', body: JSON.stringify(input), signal, feedback: false });
  },
};

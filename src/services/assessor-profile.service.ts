import { apiRequest } from '@/services/api';
import type { AuthAccount } from '@/types/auth';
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
};
export type AssessorProfileInput = {
  fullName: string; nickname: string; avatarUrl: string | null; coverUrl: string | null;
  bio: string | null; contactEmail: string | null; phone: string | null; address: string | null; assessorJson: AssessorDetails | null;
};
export type AssessorAccount = AuthAccount & { profile: AssessorProfile };
const emptyDetails = (): AssessorDetails => ({ jobTitle: null, companyName: null, yearsOfExperience: 0, expertise: [], education: null, university: null, linkedInUrl: null, gitHubUrl: null, portfolioUrl: null });
export function profileSectionInput(profile: AssessorProfile, section: AssessorProfileSection, values: AssessorProfileSectionValues, summary = false, clear = false): AssessorProfileInput {
  const input: AssessorProfileInput = {
    fullName: profile.fullName, nickname: profile.nickname, avatarUrl: profile.avatarUrl ?? null, coverUrl: profile.coverUrl ?? null,
    bio: profile.bio, contactEmail: profile.contactEmail, phone: profile.phone, address: profile.address, assessorJson: profile.assessorJson ?? null,
  };
  const details = { ...emptyDetails(), ...profile.assessorJson }; let changedDetails = false;
  let hasExplicitYears = false;
  for (const [key] of assessorCardSection(section, summary).fields) {
    if (key === 'bio' || key === 'contactEmail' || key === 'phone' || key === 'address') input[key] = values[key].trim() || null;
    else {
      changedDetails = true;
      if (key === 'yearsOfExperience') {
        if (!/^\d+$/.test(values[key]) || Number(values[key]) > 80) throw new Error('Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.');
        details.yearsOfExperience = Number(values[key]);
        hasExplicitYears = !clear;
      } else if (key === 'expertise') details.expertise = values[key].split(/[,\n]/).map(value => value.trim()).filter(Boolean);
      else details[key] = values[key].trim() || null;
    }
  }
  if (changedDetails) {
    input.assessorJson = hasExplicitYears || Object.values(details).some(value => Array.isArray(value) ? value.length > 0 : !!value) ? details : null;
  }
  const validated = input.assessorJson;
  if (validated) {
    validated.expertise = [...new Map(validated.expertise.map(value => [value.toLocaleLowerCase(), value])).values()];
    if (validated.expertise.length > 30 || validated.expertise.some(value => value.length > 100)) throw new Error('Tối đa 30 lĩnh vực, mỗi lĩnh vực tối đa 100 ký tự.');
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
      bio: profile.bio, contactEmail: profile.contactEmail, phone: profile.phone, address: profile.address, assessorJson: profile.assessorJson ?? null,
    };
    return apiRequest<AssessorAccount>('/profile/assessor', { method: 'PUT', body: JSON.stringify(input), signal, feedback: false });
  },
};

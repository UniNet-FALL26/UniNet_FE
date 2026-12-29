import type { AccountRole } from '@/constants/roles';

export type AuthAccount = {
  id: string;
  email: string;
  createdAt?: string;
  role: AccountRole;
  profileComplete: boolean;
  profile: { id: string; fullName: string; nickname: string; organizationName: string | null; partnerType?: number | null; displayName: string; isVerified: boolean; avatarUrl?: string | null; coverUrl?: string | null } | null;
};
export type LoginRequest = { email: string; password: string };
export type ForgotPasswordRequest = { email: string };
export type ResetPasswordRequest = { token: string; newPassword: string; confirmPassword: string };
export type LoginResponse = { account: AuthAccount; accessToken: string; refreshToken: string; expiresAt?: string; requiresProfileCompletion: boolean };
export type RegisterStudentRequest = { fullName: string; nickname?: string; email: string; password: string; confirmPassword: string; universityName?: string; major?: string };
export type RegisterPartnerRequest = { organizationName: string; email: string; password: string; confirmPassword: string; partnerType: number };

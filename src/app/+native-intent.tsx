import { captureOnboardingLink } from '@/utils/assessor-onboarding';
import { capturePasswordResetLink } from '@/utils/password-reset-link';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (capturePasswordResetLink(path, 'reset-password')) return '/reset-password';
  const link = captureOnboardingLink(path);
  return link ? `/assessor-onboarding/${link.step}` : path;
}

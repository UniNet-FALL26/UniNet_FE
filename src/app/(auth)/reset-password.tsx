import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { usePasswordResetLink } from '@/hooks/usePasswordResetLink';
import { Loading } from '@/components/ui/Loading';

export default function ResetPasswordScreen() {
  const { link, ready, clear, invalidate } = usePasswordResetLink('reset-password');
  if (!ready) return <Loading />;
  return <ResetPasswordForm key={link?.id ?? 0} token={link?.token} onClear={clear} onInvalid={invalidate} />;
}

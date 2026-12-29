import { useLocalSearchParams } from 'expo-router';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export default function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  return <ResetPasswordForm token={token} />;
}

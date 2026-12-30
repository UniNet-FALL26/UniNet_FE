import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { AuthScreen, authStyles } from '@/components/auth/AuthScreen';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TextLink } from '@/components/ui/TextLink';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/services/api';
import { validEmail, normalizeEmail } from '@/utils/validation';
import { usePasswordResetLink } from '@/hooks/usePasswordResetLink';
import { Loading } from '@/components/ui/Loading';
import { passwordRecoveryErrorMessage } from '@/utils/api-feedback';

export default function ForgotPasswordScreen() {
  const { link, ready, clear, invalidate } = usePasswordResetLink('forgot-password');
  // Email links can target the previously configured /forgot-password route.
  if (!ready) return <Loading />;
  if (link) return <ResetPasswordForm key={link.id} token={link.token} onClear={clear} onInvalid={invalidate} />;
  return <ForgotPasswordForm />;
}

function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const submit = async () => {
    if (request.current) return;
    setServerError('');
    if (!validEmail(email)) {
      setError(email.trim() ? 'Email không đúng định dạng.' : 'Vui lòng nhập email.');
      return;
    }
    setError('');
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      await authService.forgotPassword({ email: normalizeEmail(email) }, controller.signal);
      if (!controller.signal.aborted) router.replace('/(auth)/email-sent');
    } catch (cause) {
      if (!controller.signal.aborted) setServerError(cause instanceof ApiError ? passwordRecoveryErrorMessage(cause.status, cause.code, false) : passwordRecoveryErrorMessage(undefined, undefined, false));
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  };
  const back = () => { if (!request.current) router.replace('/(auth)/login'); };

  return <AuthScreen compact title="Quên mật khẩu?" subtitle="Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu." onBack={back}>
    <View style={authStyles.form}>
      <Input appearance="auth" leftIcon="email" label="Email" placeholder="example@gmail.com" value={email} onChangeText={value => { setEmail(value); setError(''); setServerError(''); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!loading} error={error} />
      {!!serverError && <Text accessibilityRole="alert" style={authStyles.serverError}>{serverError}</Text>}
      <Button title={loading ? 'Đang gửi yêu cầu...' : 'Gửi liên kết đặt lại mật khẩu'} loading={loading} onPress={() => void submit()} />
      <TextLink title="Quay lại đăng nhập" onPress={back} style={authStyles.center} />
    </View>
  </AuthScreen>;
}

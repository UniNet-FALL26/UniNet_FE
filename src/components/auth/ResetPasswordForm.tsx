import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { AuthScreen, authStyles } from './AuthScreen';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TextLink } from '@/components/ui/TextLink';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/services/api';
import { toast } from '@/store/toast.store';
import { tokenStorage } from '@/utils/storage';

const passwordRule = 'Mật khẩu mới cần từ 8 đến 1024 ký tự, gồm ít nhất một chữ cái và một chữ số.';
const invalidLink = 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng gửi yêu cầu mới.';

export function ResetPasswordForm({ token }: { token?: string | string[] }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string }>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const validToken = typeof token === 'string' && token.trim().length > 0;
  const restart = () => { if (!request.current) router.replace('/(auth)/forgot-password'); };

  const submit = async () => {
    if (typeof token !== 'string' || !validToken || request.current) return;
    const next = {
      password: !password ? 'Vui lòng nhập mật khẩu mới.' : password.length < 8 || password.length > 1024 || !/\p{L}/u.test(password) || !/\p{Nd}/u.test(password) ? passwordRule : undefined,
      confirmation: !confirmation ? 'Vui lòng nhập lại mật khẩu mới.' : confirmation !== password ? 'Mật khẩu nhập lại không khớp.' : undefined,
    };
    setErrors(next);
    setServerError('');
    if (next.password || next.confirmation) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    const session = tokenStorage.getSession();
    try {
      await authService.resetPassword({ token, newPassword: password, confirmPassword: confirmation }, controller.signal);
      if (controller.signal.aborted) return;
      // Return to sign-in rather than retaining any previous local login.
      const active = tokenStorage.getSession();
      if (active && active.generation === session?.generation) await tokenStorage.clear(active);
      toast.success('Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.');
      router.replace('/(auth)/login');
    } catch (cause) {
      if (!controller.signal.aborted) setServerError(cause instanceof ApiError ? cause.message : 'Không thể đặt lại mật khẩu. Vui lòng thử lại.');
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  return <AuthScreen compact title="Đặt lại mật khẩu" subtitle={validToken ? passwordRule : invalidLink} onBack={restart}>
    <View style={authStyles.form}>
      {validToken && <>
        <Input appearance="auth" leftIcon="password" label="Mật khẩu mới" placeholder="Nhập mật khẩu mới" secureTextEntry={!visible} passwordVisibility={{ visible, onToggle: () => setVisible(value => !value) }} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!loading} value={password} error={errors.password} onChangeText={value => { setPassword(value); setErrors({}); setServerError(''); }} />
        <Input appearance="auth" leftIcon="password" label="Xác nhận mật khẩu mới" placeholder="Nhập lại mật khẩu mới" secureTextEntry={!confirmVisible} passwordVisibility={{ visible: confirmVisible, onToggle: () => setConfirmVisible(value => !value) }} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!loading} value={confirmation} error={errors.confirmation} onChangeText={value => { setConfirmation(value); setErrors(previous => ({ ...previous, confirmation: undefined })); setServerError(''); }} />
        {!!serverError && <Text accessibilityRole="alert" style={authStyles.serverError}>{serverError}</Text>}
        <Button title={loading ? 'Đang đặt lại mật khẩu...' : 'Đặt lại mật khẩu'} loading={loading} onPress={() => void submit()} />
      </>}
      <TextLink title="Yêu cầu liên kết mới" onPress={restart} style={authStyles.center} />
      <TextLink title="Quay lại đăng nhập" onPress={() => { if (!request.current) router.replace('/(auth)/login'); }} style={authStyles.center} />
    </View>
  </AuthScreen>;
}

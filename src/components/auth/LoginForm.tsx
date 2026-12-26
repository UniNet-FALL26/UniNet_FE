import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AuthScreen, authStyles } from './AuthScreen';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TextLink } from '@/components/ui/TextLink';
import { GoogleLoginButton } from './GoogleLoginButton';
import { useAuth } from '@/hooks/useAuth';
import { normalizeEmail, validEmail } from '@/utils/validation';
import { colors } from '@/constants/colors';

export function LoginForm() {
  const { paymentReturn, registered, versionProject, versionNumber, versionId } = useLocalSearchParams<{ paymentReturn?: string; registered?: string; versionProject?: string; versionNumber?: string; versionId?: string }>();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false); const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [lastAction, setLastAction] = useState<'login' | 'google'>('login');
  const { login, google, loading, error, clearError } = useAuth();
  function afterLogin() {
    if (typeof paymentReturn === 'string' && paymentReturn.length <= 128) router.replace({ pathname: '/payment/result', params: paymentReturn === 'resume' ? {} : { verificationId: paymentReturn } } as never);
    else if (typeof versionProject === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(versionProject) && typeof versionNumber === 'string' && /^[1-9][0-9]{0,8}$/.test(versionNumber)) router.replace({ pathname: '/group/[id]/versions/[version]', params: { id: versionProject, version: versionNumber, ...(typeof versionId === 'string' ? { versionId } : {}) } } as never);
    else router.replace('/');
  }
  async function submit() {
    setLastAction('login');
    const next = { email: !email.trim() ? 'Vui lòng nhập email.' : !validEmail(email) ? 'Email không đúng định dạng.' : undefined, password: !password ? 'Vui lòng nhập mật khẩu.' : undefined };
    setErrors(next); if (next.email || next.password) return;
    if (await login({ email: normalizeEmail(email), password })) afterLogin();
  }
  return <AuthScreen backTo="/(auth)/welcome" title="Chào mừng trở lại" subtitle="Đăng nhập để tiếp tục với UniNet.">
    <View style={authStyles.form}>
      {registered === '1' && <Text accessibilityRole="alert" style={styles.success}>Đăng ký thành công. Vui lòng đăng nhập để tiếp tục.</Text>}
      <Input appearance="auth" label="Email" placeholder="example@gmail.com" value={email} onChangeText={value => { setEmail(value); setErrors(previous => ({ ...previous, email: undefined })); clearError(); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" leftIcon="email" error={errors.email} />
      <Input appearance="auth" label="Mật khẩu" placeholder="Nhập mật khẩu" value={password} onChangeText={value => { setPassword(value); setErrors(previous => ({ ...previous, password: undefined })); clearError(); }} secureTextEntry={!showPassword} textContentType="password" leftIcon="password" passwordVisibility={{ visible: showPassword, onToggle: () => setShowPassword(value => !value) }} error={errors.password ?? (lastAction === 'login' ? error ?? undefined : undefined)} />
      <Pressable onPress={() => router.push('/(auth)/forgot-password')} accessibilityRole="link" style={styles.forgot}><Text style={authStyles.link}>Quên mật khẩu?</Text></Pressable>
      <Button title={loading ? 'Đang đăng nhập...' : 'Đăng nhập'} loading={loading} onPress={submit} />
      <View style={authStyles.divider}><View style={authStyles.line} /><Text style={authStyles.dividerText}>Hoặc tiếp tục với</Text><View style={authStyles.line} /></View>
      <GoogleLoginButton disabled={loading} onSignIn={async getIdToken => { setLastAction('google'); if (await google(getIdToken)) afterLogin(); }} />
      {lastAction === 'google' && !!error && <Text accessibilityRole="alert" style={authStyles.serverError}>{error}</Text>}
    </View>
    <View style={authStyles.footer}>
      <View style={styles.footerRow}><Text style={authStyles.muted}>Chưa có tài khoản?</Text><TextLink title="Đăng ký ngay" onPress={() => router.push('/(auth)/register')} /></View>
      <Text style={authStyles.muted}>Bạn là đối tác?</Text>
      <TextLink title="Đăng ký tài khoản đối tác →" onPress={() => router.push('/(auth)/register-partner')} />
    </View>
  </AuthScreen>;
}
const styles = StyleSheet.create({ success: { padding: 14, borderRadius: 10, backgroundColor: colors.primaryLight, color: colors.success, fontSize: 14, lineHeight: 22 }, forgot: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginTop: -8 }, footerRow: { flexDirection: 'row', alignItems: 'center', gap: 2 } });

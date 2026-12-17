import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { colors } from '@/constants/colors';
import { ApiError } from '@/services/api';
import { authService } from '@/services/auth.service';
import { toast } from '@/store/toast.store';

const fields = [
  { key: 'currentPassword', label: 'Mật khẩu hiện tại' },
  { key: 'newPassword', label: 'Mật khẩu mới' },
  { key: 'confirmPassword', label: 'Nhập lại mật khẩu mới' },
] as const;
type Field = (typeof fields)[number]['key'];
const passwordRule = 'Mật khẩu mới cần từ 8 đến 1024 ký tự, gồm ít nhất một chữ cái và một chữ số.';

export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  const submit = async () => {
    if (submitting.current) return;
    const nextErrors: typeof errors = {};
    for (const { key, label } of fields) {
      if (!values[key].length) nextErrors[key] = `${label} là trường bắt buộc.`;
      else if (values[key].length > 1024) nextErrors[key] = 'Chỉ được nhập tối đa 1024 ký tự.';
    }
    if (!nextErrors.newPassword &&
        (values.newPassword.length < 8 || !/\p{L}/u.test(values.newPassword) || !/\p{Nd}/u.test(values.newPassword))) {
      nextErrors.newPassword = passwordRule;
    }
    if (!nextErrors.confirmPassword && values.confirmPassword !== values.newPassword) {
      nextErrors.confirmPassword = 'Mật khẩu nhập lại không khớp.';
    }
    setErrors(nextErrors);
    setError('');
    if (Object.keys(nextErrors).length) return;

    submitting.current = true;
    setLoading(true);
    try {
      if (await authService.changePassword(values)) {
        toast.success('Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.');
        router.replace('/(auth)/login');
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'INVALID_CURRENT_PASSWORD') {
        setErrors({ currentPassword: cause.message });
      } else {
        setError(cause instanceof ApiError ? cause.message : 'Chưa thể đổi mật khẩu. Vui lòng thử lại.');
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={() => { if (!submitting.current) onClose(); }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.scrim}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View role="dialog" aria-modal accessibilityViewIsModal style={styles.dialog}>
            <Text role="heading" style={styles.title}>Đổi mật khẩu</Text>
            <Text style={styles.hint}>{passwordRule} Sau khi đổi, bạn cần đăng nhập lại.</Text>
            {fields.map(({ key, label }) => (
              <Input
                key={key}
                label={label}
                appearance="auth"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'}
                editable={!loading}
                value={values[key]}
                error={errors[key]}
                onChangeText={value => {
                  setValues(previous => ({ ...previous, [key]: value }));
                  setErrors(previous => ({ ...previous, [key]: undefined, confirmPassword: undefined }));
                  setError('');
                }}
              />
            ))}
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Button title="Đổi mật khẩu" loading={loading} onPress={() => void submit()} />
            <Button title="Hủy" variant="outline" disabled={loading} onPress={onClose} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: colors.navy + '66' },
  content: { flexGrow: 1, padding: 20, justifyContent: 'center', alignItems: 'center' },
  dialog: { width: '100%', maxWidth: 440, backgroundColor: colors.surface, borderRadius: 22, padding: 24, gap: 14 },
  title: { color: colors.navy, fontSize: 18, fontWeight: '700' },
  hint: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  error: { color: colors.error, fontSize: 13 },
});

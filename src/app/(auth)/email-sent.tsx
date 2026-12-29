import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { AuthScreen, authStyles } from '@/components/auth/AuthScreen';
import { Button } from '@/components/ui/Button';
import { TextLink } from '@/components/ui/TextLink';
import { colors } from '@/constants/colors';

export default function EmailSentScreen() {
  return <AuthScreen compact onBack={() => router.replace('/(auth)/forgot-password')} title="Kiểm tra email của bạn" subtitle="Yêu cầu đặt lại mật khẩu đã được tiếp nhận.">
    <View style={authStyles.form}>
      <View style={styles.icon}><SymbolView name={{ ios: 'envelope', android: 'mail', web: 'mail' }} size={36} tintColor={colors.primary} /></View>
      <View style={styles.notice}><Text style={styles.noticeText}>Nếu email đã đăng ký hợp lệ, bạn sẽ nhận được liên kết đặt lại mật khẩu. Hãy kiểm tra hộp thư đến và thư rác.</Text></View>
      <Button title="Quay lại đăng nhập" onPress={() => router.replace('/(auth)/login')} />
      <TextLink title="Gửi lại yêu cầu / Thử email khác" onPress={() => router.replace('/(auth)/forgot-password')} style={authStyles.center} />
    </View>
  </AuthScreen>;
}
const styles = StyleSheet.create({
  icon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight, alignSelf: 'center' },
  notice: { backgroundColor: colors.primaryLight, padding: 16, borderRadius: 12 },
  noticeText: { color: colors.textSecondary, lineHeight: 21, fontSize: 14 },
});

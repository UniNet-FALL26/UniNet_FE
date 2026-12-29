import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { HubIcon, HubModal } from '@/components/projects/hub/ProjectHubUI';
import { Button } from '@/components/ui/Button';
import { colors } from '@/constants/colors';
import { profileShareUrl, shareProfile } from '@/utils/share-profile';

export function ProfileShareDialog({ profileId, fullName, onClose }: {
  profileId: string; fullName: string; onClose: () => void;
}) {
  const [busy, setBusy] = useState<'copy' | 'share' | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const compact = useWindowDimensions().width < 400;
  const initials = fullName.trim().split(/\s+/).slice(-2).map(word => word[0]).join('').toUpperCase();
  const url = profileShareUrl(profileId);
  const canShare = Platform.OS !== 'web' || typeof navigator.share === 'function';

  async function perform(action: 'copy' | 'share') {
    setBusy(action); setError(''); setCopied(false);
    try {
      if (action === 'copy') {
        if (!await Clipboard.setStringAsync(url)) throw new Error('Clipboard unavailable');
        setCopied(true);
      } else {
        const result = await shareProfile(profileId, fullName);
        if (result === 'copied') setCopied(true);
      }
    } catch {
      setError(action === 'copy' ? 'Chưa sao chép được liên kết. Vui lòng thử lại.' : 'Chưa chia sẻ được hồ sơ. Vui lòng thử lại.');
    } finally { setBusy(null); }
  }

  return <HubModal title="Chia sẻ hồ sơ" subtitle="Thêm kết nối, mở thêm cơ hội." icon="share" maxWidth={440} contentContainerStyle={s.body} onClose={onClose}>
    <View style={s.content}>
      <View style={s.profileCard}>
        <View style={s.avatar} accessibilityElementsHidden aria-hidden><Text style={s.initials}>{initials || 'U'}</Text></View>
        <View style={s.profileCopy}>
          <Text style={s.eyebrow}>HỒ SƠ UNINET</Text>
          <Text style={s.name}>{fullName}</Text>
          <Text style={s.description}>Giới thiệu bạn với những kết nối mới.</Text>
        </View>
      </View>
      <View style={s.linkSection}>
        <Text style={s.label}>Liên kết hồ sơ</Text>
        <View style={s.linkRow}>
          <View style={s.linkIcon}><HubIcon name="link" color={colors.primary} size={18} /></View>
          <TextInput accessibilityLabel="Liên kết hồ sơ" value={url} editable={false} selectTextOnFocus style={s.link} />
        </View>
        <Text style={s.helper}>Gửi liên kết này để mọi người xem hồ sơ của bạn.</Text>
      </View>
      <View style={[s.actions, compact && s.actionsCompact]}>
        <Button title={copied ? 'Đã sao chép' : 'Sao chép liên kết'} onPress={() => void perform('copy')} loading={busy === 'copy'} disabled={busy !== null}
          leadingIcon={<HubIcon name={copied ? 'check' : 'link'} color={colors.surface} size={16} />} style={s.button} textStyle={s.buttonText} />
        {canShare && <Button title="Chia sẻ qua…" variant="outline" onPress={() => void perform('share')} loading={busy === 'share'} disabled={busy !== null}
          leadingIcon={<HubIcon name="share" size={16} />} style={s.button} textStyle={s.buttonText} />}
      </View>
      {copied && <View style={s.successRow}><HubIcon name="check" color={colors.success} size={16} /><Text accessibilityLiveRegion="polite" role="status" style={s.success}>Đã sao chép liên kết hồ sơ.</Text></View>}
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </View>
  </HubModal>;
}

const s = StyleSheet.create({
  body: { padding: 20, backgroundColor: colors.surface },
  content: { gap: 20 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.primaryDark, fontSize: 18, fontWeight: '700' },
  profileCopy: { flex: 1, minWidth: 0, gap: 4 },
  eyebrow: { color: colors.primaryDark, fontSize: 10, lineHeight: 14, fontWeight: '700', letterSpacing: 1.2 },
  name: { color: colors.textPrimary, fontSize: 17, lineHeight: 24, fontWeight: '700' },
  description: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  linkSection: { gap: 8 },
  label: { color: colors.textPrimary, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: 10, paddingHorizontal: 10 },
  linkIcon: { width: 30, height: 30, borderRadius: 8, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  link: { flex: 1, minWidth: 0, height: 48, paddingVertical: 12, color: colors.textSecondary, fontSize: 12 },
  helper: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 10 },
  actionsCompact: { flexDirection: 'column' },
  button: { flexGrow: 1, flexBasis: 0, minHeight: 46, paddingHorizontal: 12, borderRadius: 10 },
  buttonText: { fontSize: 13, fontWeight: '600' },
  successRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 8, backgroundColor: colors.projectCompletedBackground },
  success: { flex: 1, color: colors.success, fontSize: 12, lineHeight: 18 },
  error: { color: colors.error, fontSize: 12, lineHeight: 18, padding: 12, borderWidth: 1, borderColor: colors.error, borderRadius: 8 },
});

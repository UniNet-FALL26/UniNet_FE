import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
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

  return <HubModal title="Chia sẻ hồ sơ" subtitle={fullName} icon="share" maxWidth={400} contentContainerStyle={s.body} onClose={onClose}>
    <View style={s.content}>
      <Text style={s.label}>Liên kết hồ sơ</Text>
      <View style={s.linkRow}>
        <HubIcon name="link" color={colors.textMuted} size={16} />
        <TextInput accessibilityLabel="Liên kết hồ sơ" value={url} editable={false} selectTextOnFocus style={s.link} />
      </View>
      <View style={s.actions}>
        <Button title={copied ? 'Đã sao chép' : 'Sao chép liên kết'} onPress={() => void perform('copy')} loading={busy === 'copy'} disabled={busy !== null}
          leadingIcon={<HubIcon name={copied ? 'check' : 'link'} color={colors.surface} size={16} />} style={s.button} textStyle={s.buttonText} />
        {canShare && <Button title="Chia sẻ qua…" variant="outline" onPress={() => void perform('share')} loading={busy === 'share'} disabled={busy !== null}
          leadingIcon={<HubIcon name="share" size={16} />} style={s.button} textStyle={s.buttonText} />}
      </View>
      {copied && <Text accessibilityLiveRegion="polite" role="status" style={s.success}>Đã sao chép liên kết hồ sơ.</Text>}
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </View>
  </HubModal>;
}

const s = StyleSheet.create({
  body: { padding: 14 },
  content: { gap: 10 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '500' },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: 8, paddingHorizontal: 10 },
  link: { flex: 1, minWidth: 0, height: 40, paddingVertical: 10, color: colors.textPrimary, fontSize: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: { flexGrow: 1, minHeight: 44, paddingHorizontal: 12, borderRadius: 8 },
  buttonText: { fontSize: 13, fontWeight: '600' },
  success: { color: colors.success, fontSize: 12, lineHeight: 18 },
  error: { color: colors.error, fontSize: 12, lineHeight: 18 },
});

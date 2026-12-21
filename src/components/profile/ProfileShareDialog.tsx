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

  return <HubModal title="Chia sẻ hồ sơ" subtitle={`Hồ sơ của ${fullName}`} icon="share" maxWidth={480} onClose={onClose}>
    <View style={s.content}>
      <Text style={s.description}>Gửi liên kết này để người khác xem hồ sơ cá nhân của bạn.</Text>
      <Text style={s.label}>Liên kết hồ sơ</Text>
      <TextInput accessibilityLabel="Liên kết hồ sơ" value={url} editable={false} selectTextOnFocus style={s.link} />
      <View style={s.actions}>
        <Button title={copied ? 'Đã sao chép' : 'Sao chép liên kết'} onPress={() => void perform('copy')} loading={busy === 'copy'} disabled={busy !== null}
          leadingIcon={<HubIcon name={copied ? 'check' : 'link'} color={colors.surface} size={18} />} style={s.button} />
        {canShare && <Button title="Chia sẻ qua…" variant="outline" onPress={() => void perform('share')} loading={busy === 'share'} disabled={busy !== null}
          leadingIcon={<HubIcon name="share" size={18} />} style={s.button} />}
      </View>
      {copied && <Text accessibilityLiveRegion="polite" role="status" style={s.success}>Đã sao chép liên kết hồ sơ.</Text>}
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </View>
  </HubModal>;
}

const s = StyleSheet.create({
  content: { gap: 12 },
  description: { color: colors.textSecondary, fontSize: 14, lineHeight: 22 },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  link: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 8, padding: 12, color: colors.textPrimary, fontSize: 13 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { flexGrow: 1, minHeight: 44 },
  success: { color: colors.success, fontSize: 13, lineHeight: 20 },
  error: { color: colors.error, fontSize: 13, lineHeight: 20 },
});

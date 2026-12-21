import * as Clipboard from 'expo-clipboard';
import { createURL } from 'expo-linking';
import { Platform, Share } from 'react-native';

export const profileShareUrl = (profileId: string) => createURL(`/profile/view/${encodeURIComponent(profileId)}`);

export async function shareProfile(profileId: string, fullName: string): Promise<'shared' | 'copied' | 'dismissed'> {
  const url = profileShareUrl(profileId);
  const title = `Hồ sơ của ${fullName} | UniNet`;
  try {
    if (Platform.OS === 'web') {
      if (navigator.share) {
        await navigator.share({ title, url });
        return 'shared';
      }
      if (!await Clipboard.setStringAsync(url)) throw new Error('Clipboard unavailable');
      return 'copied';
    }
    const result = await Share.share({ title, message: url, url });
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch (error) {
    if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') return 'dismissed';
    throw error;
  }
}

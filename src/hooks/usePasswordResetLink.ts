import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { captureWebPasswordResetLink, subscribePasswordResetLink, takePasswordResetLink, type PasswordRecoveryRoute } from '@/utils/password-reset-link';

export function usePasswordResetLink(route: PasswordRecoveryRoute) {
  const [link, setLink] = useState<ReturnType<typeof takePasswordResetLink>>(null);
  const [ready, setReady] = useState(false);
  const { token: queryToken, '#': hashToken } = useLocalSearchParams<{ token?: string; '#'?: string }>();
  const navigation = useNavigation();
  const clear = useCallback(() => setLink(null), []);
  const invalidate = useCallback(() => setLink(current => current ? { ...current, token: '' } : null), []);

  useFocusEffect(useCallback(() => {
    const receive = () => {
      const next = takePasswordResetLink(route);
      if (next) setLink(next);
    };
    const unsubscribe = subscribePasswordResetLink(receive);
    const unsubscribeBlur = navigation.addListener('blur', clear);
    if (Platform.OS === 'web') captureWebPasswordResetLink();
    receive();
    setReady(true);
    const onUrl = () => captureWebPasswordResetLink();
    if (Platform.OS === 'web') {
      window.addEventListener('hashchange', onUrl);
      window.addEventListener('popstate', onUrl);
    }
    return () => {
      unsubscribe();
      unsubscribeBlur();
      if (Platform.OS === 'web') {
        window.removeEventListener('hashchange', onUrl);
        window.removeEventListener('popstate', onUrl);
      }
    };
  }, [route, navigation, clear]));

  useEffect(() => {
    // Web navigation within an already-running app may also update Router params.
    // Read the original URL first and then remove the params from navigation state.
    if (Platform.OS === 'web' && (queryToken !== undefined || hashToken !== undefined)) {
      captureWebPasswordResetLink();
      router.setParams({ token: undefined, '#': undefined });
    }
  }, [queryToken, hashToken]);

  return { link, ready, clear, invalidate };
}

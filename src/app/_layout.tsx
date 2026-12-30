import '@/global.css';
import { useEffect, type ComponentProps } from 'react';
import { Stack, useSegments } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { authStore, useAuthStore } from '@/store/auth.store';
import { NotificationsProvider } from '@/components/notifications/NotificationsProvider';
import { ChatProvider } from '@/components/messaging/ChatProvider';
import { tokenStorage } from '@/utils/storage';
import { View } from 'react-native';
import { ToastHost } from '@/components/ui/ToastHost';
import { AccountShell } from '@/components/navigation/AccountShell';
import { PwaBootstrap } from '@/components/pwa/PwaBootstrap';

const screenLayout: NonNullable<ComponentProps<typeof Stack>['screenLayout']> = ({ children, route }) => <AccountShell routeName={route.name}>{children}</AccountShell>;

export default function RootLayout() {
  const { account, isAuthenticated } = useAuthStore();
  // Restoring an existing account must not remount the public screen after its fragment was removed.
  const segments = useSegments();
  const publicOnboarding = segments[0] === 'assessor-onboarding';
  const publicRecovery = segments[0] === '(auth)' && ['forgot-password', 'reset-password'].includes(segments[1]);
  const publicKey = publicOnboarding ? 'onboarding-public' : publicRecovery ? 'password-recovery-public' : null;
  useEffect(() => { void authStore.restoreSession(); }, []);
  return <SafeAreaProvider><View style={{ flex: 1 }}><PwaBootstrap /><NotificationsProvider key={publicKey ?? (isAuthenticated ? `${account?.id}:${tokenStorage.getSession()?.generation}` : 'anonymous')}><ChatProvider><Stack key={publicKey ?? (isAuthenticated ? account?.id : 'anonymous')} screenOptions={{ headerShown: false }} screenLayout={screenLayout} /></ChatProvider></NotificationsProvider><ToastHost /></View></SafeAreaProvider>;
}

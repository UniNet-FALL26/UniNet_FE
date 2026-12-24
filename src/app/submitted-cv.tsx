import { DetailNavigation } from '@/components/navigation/DetailNavigation';
import { ProfileTemplateRenderer } from '@/components/profile/ProfileTemplateRenderer';
import { getProfileTemplate, getProfileTheme } from '@/data/profile-templates';
import { companyService } from '@/services/company.service';
import { colors } from '@/constants/colors';
import type { PortfolioResponse } from '@/types/portfolio';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '@/store/auth.store';
import { accountHome } from '@/utils/role-navigation';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

export default function SubmittedCvScreen() {
  const { account, isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return <ActivityIndicator color={colors.primary} />;
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (account?.role !== 1) return <Redirect href={accountHome(account?.role)} />;
  return <SubmittedCvContent key={account.id} />;
}

function SubmittedCvContent() {
  const { jobId, applicantId } = useLocalSearchParams<{ jobId: string; applicantId: string }>();
  const { width } = useWindowDimensions();
  const cvWidth = Platform.OS === 'web' && width >= 1200 ? Math.min(width, 1800) - 456 : Math.min(width, 1120);
  const [frameWidth, setFrameWidth] = useState(0);
  const [portfolio, setPortfolio] = useState<PortfolioResponse | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setPortfolio(null); setError('');
    if (!jobId || !applicantId) { setError('Không tìm thấy hồ sơ đã nộp.'); return; }
    void companyService.listApplicants(jobId, controller.signal).then(rows => {
      if (controller.signal.aborted) return;
      const submitted = rows.find(row => row.id === applicantId)?.submittedPortfolio;
      if (!submitted) setError('Không tìm thấy hồ sơ đã nộp.');
      else setPortfolio(submitted);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được hồ sơ đã nộp.');
    });
    return () => controller.abort();
  }, [jobId, applicantId]);

  const jobHref = '/job-detail?jobId=' + encodeURIComponent(jobId ?? '');
  const template = getProfileTemplate(portfolio?.portfolio.appearance.profile.template);
  const theme = getProfileTheme(template.id, portfolio?.portfolio.appearance.profile.theme);
  return <View style={styles.page}>
    <DetailNavigation title="CV đã nộp" crumbs={[{ label: 'Quản lý bài đăng', href: '/(company)/jobs' }, { label: 'Chi tiết', href: jobHref }, { label: 'CV đã nộp' }]} backLabel="Đóng CV" onBack={() => router.canGoBack() ? router.back() : router.replace({ pathname: '/(company)/job-detail', params: { jobId } })} />
    {error ? <View style={styles.state}><Text accessibilityRole="alert" style={styles.error}>{error}</Text></View>
      : !portfolio ? <View style={styles.state}><ActivityIndicator color={colors.primary} /></View>
      : <ScrollView contentContainerStyle={styles.content}><View style={{ width: '100%', maxWidth: cvWidth, alignSelf: 'center' }} onLayout={event => setFrameWidth(event.nativeEvent.layout.width)}>
        <ProfileTemplateRenderer historicalSnapshot templateId={template.id} data={portfolio} theme={theme} width={Math.min(frameWidth || cvWidth, cvWidth)} />
      </View></ScrollView>}
  </View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F9FD' },
  content: { paddingBottom: 24 },
  state: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  error: { color: colors.error, textAlign: 'center' },
});

import { useScreenSafeAreaEdges } from '@/hooks/useScreenSafeAreaEdges';
import { DetailNavigation } from '@/components/navigation/DetailNavigation';
import { useCallback, useEffect, useState } from 'react';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { ProfileTemplateRenderer } from '@/components/profile/ProfileTemplateRenderer';
import { getProfileTemplate, getProfileTheme } from '@/data/profile-templates';
import { portfolioService } from '@/services/portfolio.service';
import { publicProfileService, type PublicRoleProfile } from '@/services/public-profile.service';
import { assessorProfileService, type AssessorPublicProfile } from '@/services/assessor-profile.service';
import { colors } from '@/constants/colors';
import type { PortfolioResponse } from '@/types/portfolio';
import { useAuthStore } from '@/store/auth.store';
import { FriendProfileActions } from '@/components/friends/FriendProfileActions';
import { CommunityProfilePosts } from '@/components/community/CommunityProfilePosts';
import CompanyProfile from '@/app/(company)/profile';
import type { CompanyProfile as CompanyProfileData } from '@/services/company.service';
import { accountHome, accountProfile } from '@/utils/role-navigation';
import { AssessorProfileHero } from '@/components/assessor/AssessorProfileHero';
import { AssessorProfileCards } from '@/components/assessor/AssessorProfileCards';
import { ApiError } from '@/services/api';
import { safeReturnPath } from '@/utils/detail-navigation';

type LoadedProfile =
  | { publicProfile: PublicRoleProfile; studentPortfolio?: PortfolioResponse; assessorProfile?: never }
  | { studentPortfolio: PortfolioResponse; publicProfile?: never; assessorProfile?: never }
  | { assessorProfile: AssessorPublicProfile; publicProfile?: never; studentPortfolio?: never };

export default function RoleProfileViewer() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { id, source, returnTo, returnLabel } = useLocalSearchParams<{ id: string; source?: string; returnTo?: string; returnLabel?: string }>();
  const fromAssessment = source === 'portfolio-assessor';
  const { account, isAuthenticated, isLoading } = useAuthStore();
  const viewerKey = isAuthenticated ? account?.id : 'anonymous';
  const [loaded, setLoaded] = useState<{ id: string; viewerKey: string | undefined; data: LoadedProfile } | null>(null);
  const [error, setError] = useState(''); const [attempt, setAttempt] = useState(0); const [frameWidth, setFrameWidth] = useState(0);
  const { width } = useWindowDimensions();
  useFocusEffect(useCallback(() => { setAttempt(value => value + 1); }, []));
  useEffect(() => {
    if (isLoading || !id || (fromAssessment && !isAuthenticated)) return;
    const controller = new AbortController(); setLoaded(null); setError('');
    void (async () => {
      try {
        if (fromAssessment) {
          const assessorProfile = await assessorProfileService.getPublic(id, controller.signal);
          if (assessorProfile.role !== 2) throw new ApiError('Không tìm thấy hồ sơ thẩm định viên.', 404, 'ASSESSOR_NOT_FOUND');
          if (!controller.signal.aborted) setLoaded({ id, viewerKey, data: { assessorProfile } });
          return;
        }
        if (!isAuthenticated) {
          const studentPortfolio = await portfolioService.getById(id, controller.signal);
          if (!controller.signal.aborted) setLoaded({ id, viewerKey, data: { studentPortfolio } });
          return;
        }
        const publicProfile = await publicProfileService.getById(id, controller.signal);
        const studentPortfolio = publicProfile.role === 0 ? await portfolioService.getById(id, controller.signal) : undefined;
        if (!controller.signal.aborted) setLoaded({ id, viewerKey, data: { publicProfile, studentPortfolio } });
      } catch (cause) {
        if (controller.signal.aborted) return;
        const missingAssessor = fromAssessment && cause instanceof ApiError && (cause.status === 404 || cause.code === 'PROFILE_NOT_FOUND' || cause.code === 'ASSESSOR_NOT_FOUND');
        setError(missingAssessor ? 'Không tìm thấy hồ sơ thẩm định viên.' : cause instanceof Error ? cause.message : 'Không thể xem hồ sơ này.');
      }
    })();
    return () => controller.abort();
  }, [id, attempt, viewerKey, isLoading, fromAssessment, isAuthenticated]);

  const data = loaded?.id === id && loaded.viewerKey === viewerKey ? loaded.data : null;
  const profile = data?.publicProfile;
  const viewedRole = data?.assessorProfile?.role ?? profile?.role ?? (data?.studentPortfolio ? 0 : account?.profile?.id === id ? account.role : null);
  const title = fromAssessment ? 'Hồ sơ thẩm định viên' : viewedRole === 0 ? 'Hồ sơ sinh viên' : viewedRole === 1 ? 'Hồ sơ đối tác' : viewedRole === null ? 'Hồ sơ' : 'Hồ sơ thành viên';
  const assessmentParent = fromAssessment && typeof returnTo === 'string' ? safeReturnPath(returnTo) : undefined;
  const back = () => router.canGoBack() ? router.back() : router.replace((assessmentParent || (fromAssessment ? accountProfile(account?.role) : '/(tabs)/community')) as never);
  const isOwnPartner = profile?.role === 1 && account?.role === 1 && account.profile?.id === id;
  const partnerProfile: CompanyProfileData | null = profile?.role === 1 ? {
    id: profile.id, companyName: profile.organizationName || profile.fullName, partnerType: profile.partnerType ?? 4,
    description: profile.bio, industry: profile.industry, website: profile.websites[0] ?? null, websites: profile.websites,
    phone: profile.phone, address: profile.address, contactEmail: profile.contactEmail,
    avatarUrl: profile.avatarUrl, coverUrl: profile.coverUrl, isVerified: profile.isVerified,
    updatedAt: '', openJobs: [], introduction: profile.introduction,
  } : null;

  if (profile?.role === 2 && !fromAssessment) return <Redirect href={account?.profile?.id === id ? accountProfile(account.role) : accountHome(account?.role)} />;
  if (isOwnPartner) return <SafeAreaView style={s.safe} edges={safeAreaEdges}>
    <DetailNavigation title="Hồ sơ đối tác" role={1} onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/community')} />
    <CompanyProfile />
  </SafeAreaView>;
  if (partnerProfile) return <SafeAreaView style={s.safe} edges={safeAreaEdges}>
    <DetailNavigation title="Hồ sơ đối tác" role={1} onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/community')} />
    <CompanyProfile publicProfile={partnerProfile} />
  </SafeAreaView>;

  return <SafeAreaView style={s.safe} edges={safeAreaEdges}>
    <DetailNavigation title={title} role={viewedRole ?? 0} onBack={back} {...(fromAssessment ? { crumbs: [...(assessmentParent ? [{ label: typeof returnLabel === 'string' && returnLabel.trim() ? returnLabel.slice(0, 100) : 'Trang trước', href: assessmentParent }] : []), { label: title }], onParentNavigate: back } : {})} />
    {fromAssessment && !isLoading && !isAuthenticated ? <View style={s.state}><Text>Vui lòng đăng nhập để xem hồ sơ thẩm định viên.</Text><Button title="Đăng nhập" onPress={() => router.push('/(auth)/login')} /></View>
      : error ? <View style={s.state}><Text accessibilityRole="alert" style={s.error}>{error}</Text><Button title="Thử lại" onPress={() => setAttempt(value => value + 1)} /></View>
      : !data ? <View style={s.state}><ActivityIndicator accessibilityLabel="Đang tải hồ sơ" color={colors.primary} /></View>
      : data.studentPortfolio ? <StudentPortfolioView id={id} portfolio={data.studentPortfolio} isAuthenticated={isAuthenticated} viewerKey={viewerKey} width={width} frameWidth={frameWidth} setFrameWidth={setFrameWidth} />
      : data.assessorProfile ? <PublicAssessorProfile key={`${viewerKey}:${data.assessorProfile.id}`} profile={data.assessorProfile} />
      : profile ? <ScrollView contentContainerStyle={s.readOnlyContent}>
        <View testID="public-role-profile" style={s.identity}>
          {profile.coverUrl ? <Image accessibilityLabel="Ảnh bìa hồ sơ" source={{ uri: profile.coverUrl }} style={s.cover} /> : <View style={s.coverFallback} />}
          <View style={s.person}>
            <View style={s.avatar}>{profile.avatarUrl ? <Image accessibilityLabel={`Ảnh đại diện của ${profile.fullName}`} source={{ uri: profile.avatarUrl }} style={s.avatarImage} /> : <Text style={s.avatarText}>{profile.fullName.slice(0, 1).toUpperCase()}</Text>}</View>
            <View style={s.personText}><Text accessibilityRole="header" style={s.name}>{profile.organizationName || profile.fullName}</Text>
              {!!profile.isVerified && <Text style={s.verified}>Đã xác minh</Text>}
              <Text style={s.role}>Thành viên UniNet</Text>
            </View>
          </View>
          {!!profile.bio && <Text style={s.bio}>{profile.bio}</Text>}
          {!!profile.universityName && <Text style={s.meta}>{profile.universityName}{profile.major ? ` · ${profile.major}` : ''}</Text>}
        </View>
        {isAuthenticated && <CommunityProfilePosts key={`${viewerKey}:${id}`} profileId={profile.id} readOnly showHeading title="Bài viết" emptyMessage="Chưa có bài viết công khai." communityHref="/(tabs)/community" />}
      </ScrollView> : null}
  </SafeAreaView>;
}

function PublicAssessorProfile({ profile }: { profile: AssessorPublicProfile }) {
  const [tab, setTab] = useState<'info' | 'posts'>('info');
  const details = profile.assessorJson;
  const sections = [
    'bio',
    ...(details ? ['work'] as const : []),
    ...(details && (details.education || details.university) ? ['education'] as const : []),
    ...(profile.contactEmail || profile.phone || profile.address ? ['contact'] as const : []),
    ...(details && (details.linkedInUrl || details.gitHubUrl || details.portfolioUrl) ? ['links'] as const : []),
  ] as const;

  return <ScrollView contentContainerStyle={s.readOnlyContent}>
    <View testID="public-role-profile">
      <AssessorProfileHero fullName={profile.fullName || profile.nickname} avatarUrl={profile.avatarUrl} coverUrl={profile.coverUrl} isVerified={profile.isVerified}>
        <View role="tablist" aria-label="Hồ sơ thẩm định viên" style={s.toolbar}>
          {([{ id: 'info', label: 'Thông tin thẩm định viên' }, { id: 'posts', label: 'Bài đăng cộng đồng' }] as const).map(item => (
            <Pressable key={item.id} role="tab" aria-selected={tab === item.id} style={[s.tab, tab === item.id && s.activeTab]} onPress={() => setTab(item.id)}>
              <Text style={[s.tabLabel, tab === item.id && s.activeLabel]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </AssessorProfileHero>
    </View>
    <View role="tabpanel" aria-label={tab === 'info' ? 'Thông tin thẩm định viên' : 'Bài đăng cộng đồng'} style={s.posts}>
      {tab === 'info'
        ? <AssessorProfileCards profile={profile} sections={[...sections]} specializations={profile.specializations} embedded />
        : <CommunityProfilePosts profileId={profile.id} readOnly showHeading={false} title="Bài đăng cộng đồng" emptyMessage="Chưa có bài đăng cộng đồng công khai." communityHref="/(tabs)/community" />}
    </View>
  </ScrollView>;
}

function StudentPortfolioView({ id, portfolio, isAuthenticated, viewerKey, width, frameWidth, setFrameWidth }: { id: string; portfolio: PortfolioResponse; isAuthenticated: boolean; viewerKey: string | undefined; width: number; frameWidth: number; setFrameWidth: (width: number) => void }) {
  const [activeTab, setActiveTab] = useState<'profile' | 'posts'>('profile');
  useEffect(() => { setActiveTab('profile'); }, [id, viewerKey]);
  return <>
    <View testID="profile-view-header" style={[s.toolbar, width < 600 && s.mobileToolbar]}>
      <View role="tablist" aria-label="Nội dung hồ sơ" style={s.tabs}>
        {([{ id: 'profile', label: 'Hồ sơ' }, { id: 'posts', label: 'Bài viết' }] as const).map(tab => <Pressable key={tab.id} role="tab" aria-label={tab.label} aria-selected={activeTab === tab.id} onPress={() => setActiveTab(tab.id)} style={[s.tab, activeTab === tab.id && s.activeTab]}><Text style={[s.tabLabel, activeTab === tab.id && s.activeLabel]}>{tab.label}</Text></Pressable>)}
      </View>
      <View testID="profile-view-actions" style={s.actions}><FriendProfileActions profileId={portfolio.profile.id} profileRole={0} /></View>
    </View>
    <ScrollView key={`${id}:${activeTab}`} contentContainerStyle={s.content}>
      {activeTab === 'profile' ? <View onLayout={event => setFrameWidth(event.nativeEvent.layout.width)}><ProfileTemplateRenderer templateId={getProfileTemplate(portfolio.portfolio.appearance.profile.template).id} data={portfolio} theme={getProfileTheme(getProfileTemplate(portfolio.portfolio.appearance.profile.template).id, portfolio.portfolio.appearance.profile.theme)} width={Math.min(frameWidth || width, 1120)} /></View>
        : isAuthenticated ? <View style={s.posts}><CommunityProfilePosts key={`${viewerKey}:${id}`} profileId={portfolio.profile.id} readOnly showHeading={false} title="Bài viết" emptyMessage="Chưa có bài viết công khai." communityHref="/(tabs)/community" /></View> : <Text style={s.signIn}>Đăng nhập để xem bài viết.</Text>}
    </ScrollView>
  </>;
}

const s = StyleSheet.create({
  toolbar: { width: '100%', maxWidth: 1120, alignSelf: 'center', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 10, paddingTop: 4, paddingBottom: 4, borderBottomWidth: 1, borderColor: '#E2E9F5', backgroundColor: '#F8FAFE' }, mobileToolbar: { paddingHorizontal: 10, gap: 6 }, tabs: { flexDirection: 'row', alignItems: 'center', minWidth: 0, gap: 0 }, tab: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' }, activeTab: { borderBottomColor: colors.primary }, tabLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' }, activeLabel: { color: colors.primary }, actions: { marginLeft: 'auto', maxWidth: '100%', paddingVertical: 4 },
  safe: { flex: 1, backgroundColor: colors.background }, content: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingBottom: 24 }, posts: { padding: 16 }, signIn: { padding: 24, color: colors.textSecondary, textAlign: 'center' }, state: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }, error: { color: colors.error, textAlign: 'center', lineHeight: 22 },
  readOnlyContent: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: 16, gap: 16 }, identity: { borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, cover: { width: '100%', height: 180, resizeMode: 'cover' }, coverFallback: { height: 140, backgroundColor: colors.primaryLight }, person: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 }, avatar: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, avatarImage: { width: '100%', height: '100%' }, avatarText: { color: colors.primary, fontSize: 25, fontWeight: '800' }, personText: { flex: 1, gap: 4 }, name: { color: colors.navy, fontSize: 20, fontWeight: '800' }, role: { color: colors.textSecondary, fontSize: 13 }, verified: { color: colors.primary, fontSize: 12, fontWeight: '700' }, bio: { paddingHorizontal: 18, paddingBottom: 12, color: colors.textPrimary, fontSize: 14, lineHeight: 22 }, meta: { paddingHorizontal: 18, paddingBottom: 18, color: colors.textSecondary, fontSize: 13 },
});

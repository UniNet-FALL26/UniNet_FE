import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { AssessorProfile } from '@/services/assessor-profile.service';
import { assessorProfileTabs, type AssessorProfileTab } from '@/constants/assessor-profile-tabs';
import type { AssessorProfileSection } from '@/constants/assessor-profile-sections';
import { AssessorProfileCards } from './AssessorProfileCards';
import { AssessorProfilePosts } from './AssessorProfilePosts';
import { AssessorProfileTabs } from './AssessorProfileTabs';
import { CompanyProfilePostsLiked } from '@/components/company/CompanyProfilePostsLiked';

export function AssessorProfileContent({ profile, accountEmail, joinedAt, onEdit }: { profile: AssessorProfile; accountEmail?: string; joinedAt?: string; onEdit: (section: AssessorProfileSection) => void }) {
  const [active, setActive] = useState<AssessorProfileTab>('about');
  const desktop = useWindowDimensions().width >= 1200;
  return <View testID="assessor-profile-content" style={[s.content, desktop && s.desktop]}>
    <AssessorProfileTabs active={active} onChange={setActive} />
    <View role="tabpanel" accessibilityLabel={assessorProfileTabs.find(tab => tab.id === active)?.label}>
      {active === 'about' && <AssessorProfileCards profile={profile} specializations={profile.specializations} accountEmail={accountEmail} joinedAt={joinedAt} summary embedded sections={['bio', 'work', 'contact', 'education', 'links']} onEdit={onEdit} />}
      {active === 'posts' && <AssessorProfilePosts profileId={profile.id} />}
      {active === 'saved' && <CompanyProfilePostsLiked />}
    </View>
  </View>;
}
const s = StyleSheet.create({
  content: { marginHorizontal: 12, gap: 16 }, desktop: { marginHorizontal: 0 },
});

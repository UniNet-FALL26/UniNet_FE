import { ProjectHubDetailScreen } from '@/components/projects/hub/ProjectHubDetailScreen';

import { PartnerProjectDetailScreen } from '@/components/projects/hub/PartnerProjectDetailScreen';
import { useAuthStore } from '@/store/auth.store';

export default function GroupDetailScreen() {
  const { account } = useAuthStore();
  return account?.role === 1 ? <PartnerProjectDetailScreen /> : <ProjectHubDetailScreen />;
}

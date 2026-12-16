import { CommunityProfilePosts } from '@/components/community/CommunityProfilePosts';

export function AssessorProfilePosts({ profileId }: { profileId: string }) {
  return <CommunityProfilePosts
    profileId={profileId}
    title="Bài đăng cộng đồng"
    emptyMessage="Những bài viết bạn chia sẻ với cộng đồng sẽ xuất hiện tại đây."
    communityHref="/(assessor)/assessor-community"
  />;
}

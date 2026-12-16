export const assessorProfileTabs = [
  { id: 'about', label: 'Giới thiệu', icon: { ios: 'house', android: 'home', web: 'home' } },
  { id: 'posts', label: 'Bài đăng cộng đồng', icon: { ios: 'doc.text', android: 'article', web: 'article' } },
  { id: 'saved', label: 'Đã lưu', icon: { ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' } },
] as const;
export type AssessorProfileTab = typeof assessorProfileTabs[number]['id'];

import { router, useLocalSearchParams, usePathname, useSegments } from 'expo-router';
import { detailNavigation } from '@/utils/detail-navigation';

// Carry the actual screen (including its selected tab/version) rather than guessing Community.
export function useAssessorProfileLink(label?: string) {
  const pathname = usePathname();
  const params = useLocalSearchParams();
  const segments = useSegments();
  const group = segments[0]?.startsWith('(') ? segments[0] : '';
  const route = group ? `/${group}${pathname === '/' ? '' : pathname}` : pathname;
  const dynamic = new Set(segments.filter(segment => segment.startsWith('[')).map(segment => segment.replace(/[\[\].]/g, '')));
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (dynamic.has(key) || key === 'returnTo' || key === 'returnLabel') continue;
    if (typeof value === 'string') query.set(key, value);
    else if (Array.isArray(value)) value.forEach(item => query.append(key, item));
  }
  const returnTo = route + (query.size ? `?${query}` : '');
  const role = group === '(company)' ? 1 : group === '(assessor)' ? 2 : 0;
  const crumbs = detailNavigation(pathname, role)?.crumbs;
  const labels: Record<string, string> = { '/profile': 'Hồ sơ cá nhân', '/opportunities': 'Hợp tác', '/groups': 'Dự án', '/workspace': 'Không gian làm việc', '/': 'Cộng đồng' };
  const returnLabel = label ?? (pathname.startsWith('/profile/view/') ? 'Hồ sơ sinh viên' : crumbs?.[crumbs.length - 1]?.label ?? labels[pathname] ?? 'Trang trước');
  return (id: string) => router.push({ pathname: '/profile/view/[id]', params: { id, source: 'portfolio-assessor', returnTo, returnLabel } });
}

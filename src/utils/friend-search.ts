export type FriendSearch = { kind: 'empty' } | { kind: 'text'; term: string } | { kind: 'profile'; profileId: string } | { kind: 'invalid'; error: string };

export function parseFriendSearch(input: string, currentOrigin?: string): FriendSearch {
  const value = input.trim();
  if (!value) return { kind: 'empty' };
  const isLink = /^[a-z][a-z\d+.-]*:|^www\.|^\/|^uninet-pearl\.vercel\.app(?:\/|$)/i.test(value);
  if (!isLink) {
    const term = value.replace(/^@/, '').trim();
    if (!term) return { kind: 'empty' };
    return term.length <= 100 ? { kind: 'text', term } : { kind: 'invalid', error: 'Tên hoặc nickname tối đa 100 ký tự.' };
  }
  try {
    const url = new URL(/^uninet-pearl\.vercel\.app\//i.test(value) ? `https://${value}` : value);
    if (url.username || url.password) throw new Error('Invalid profile link');
    const native = url.protocol === 'uninet:' && url.hostname === 'profile';
    const web = url.origin === 'https://uninet-pearl.vercel.app' || !!currentOrigin && url.origin === currentOrigin;
    if (!native && !web) throw new Error('Invalid profile origin');
    const match = (native ? /^\/view\/([^/]+)\/?$/ : /^\/profile\/view\/([^/]+)\/?$/).exec(url.pathname);
    const profileId = match && decodeURIComponent(match[1]);
    if (!profileId || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(profileId)) throw new Error('Invalid profile ID');
    return { kind: 'profile', profileId };
  } catch {
    return { kind: 'invalid', error: 'Liên kết hồ sơ UniNet không hợp lệ. Vui lòng kiểm tra lại.' };
  }
}

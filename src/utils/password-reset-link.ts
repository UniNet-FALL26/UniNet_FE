export type PasswordRecoveryRoute = 'forgot-password' | 'reset-password';
type ResetLink = { route: PasswordRecoveryRoute; token: string; id: number };

// Data Protection tokens are base64url; accept standard base64 as well for
// compatibility, without guessing the length or interpreting the opaque value.
export function validResetToken(token: unknown): token is string {
  return typeof token === 'string' && token.length <= 4096 && /^[A-Za-z0-9_+/-]+={0,2}$/.test(token) && !/\s/.test(token);
}

function readToken(part: string): string | undefined {
  const values: string[] = [];
  for (const pair of part.split('&')) {
    const [name, ...value] = pair.split('=');
    let key: string;
    try { key = decodeURIComponent(name); } catch { continue; }
    if (key !== 'token') continue;
    try {
      values.push(decodeURIComponent(value.join('=')));
    } catch {
      return '';
    }
  }
  if (!values.length) return undefined;
  return values.length === 1 && validResetToken(values[0]) ? values[0] : '';
}

function recoveryRoute(path: string): PasswordRecoveryRoute | undefined {
  return path.match(/(?:^|\/)(forgot-password|reset-password)(?:\.html)?\/?$/)?.[1] as PasswordRecoveryRoute | undefined;
}

export function passwordResetLink(url: string): Omit<ResetLink, 'id'> | null {
  const hashIndex = url.indexOf('#');
  const beforeHash = hashIndex < 0 ? url : url.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf('?');
  const path = queryIndex < 0 ? beforeHash : beforeHash.slice(0, queryIndex);
  const route = recoveryRoute(path);
  if (!route) return null;
  const fragment = hashIndex < 0 ? undefined : readToken(url.slice(hashIndex + 1));
  const query = queryIndex < 0 ? undefined : readToken(beforeHash.slice(queryIndex + 1));
  const token = fragment ?? query;
  // Distinguish an ordinary forgot-password visit from a malformed email link.
  if (token === undefined) return null;
  return { route, token };
}

// One-use handoff from URL handlers to the focused recovery screen. Never persist.
let pending: ResetLink | null = null;
let nextId = 0;
const listeners = new Set<() => void>();

export function capturePasswordResetLink(url: string, destination?: PasswordRecoveryRoute) {
  const link = passwordResetLink(url) ?? (destination && recoveryRoute(url.split(/[?#]/)[0]) === 'reset-password' ? { route: destination, token: '' } : null);
  if (!link) return false;
  pending = { ...link, route: destination ?? link.route, id: ++nextId };
  listeners.forEach(listener => listener());
  return true;
}

export function takePasswordResetLink(route: PasswordRecoveryRoute) {
  if (pending?.route !== route) return null;
  const link = pending;
  pending = null;
  return link;
}

export function subscribePasswordResetLink(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Run before Expo Router reads the initial web URL, so neither its route params
// nor its browser history state retain the reset credential.
export function captureWebPasswordResetLink() {
  if (typeof window === 'undefined' || !window.location?.href) return false;
  if (!passwordResetLink(window.location.href)) return false;
  const url = window.location.href;
  window.history.replaceState(window.history.state, '', window.location.pathname);
  return capturePasswordResetLink(url);
}

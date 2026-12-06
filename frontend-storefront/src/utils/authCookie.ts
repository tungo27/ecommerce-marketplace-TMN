const MAX_AGE_SECONDS = 60 * 60 * 24; // 1 day
const EXPIRED = 'expires=Thu, 01 Jan 1970 00:00:00 GMT';

function secureAttribute(): string {
  // Only mark cookies Secure when the page is actually served over HTTPS.
  // This keeps local http://localhost development working.
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return '; Secure';
  }
  return '';
}

/**
 * Persists the auth token (and optionally the serialized user) in cookies so
 * the Next.js middleware and SSR can read them.
 */
export function setAuthCookies(token: string, user?: unknown): void {
  if (typeof document === 'undefined') return;

  const secure = secureAttribute();
  document.cookie = `accessToken=${token}; path=/; max-age=${MAX_AGE_SECONDS}; SameSite=Lax${secure}`;

  if (user !== undefined) {
    document.cookie = `userCookie=${encodeURIComponent(
      JSON.stringify(user),
    )}; path=/; max-age=${MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
  }
}

/**
 * Clears the auth cookies. The Secure flag must match how they were set.
 */
export function clearAuthCookies(): void {
  if (typeof document === 'undefined') return;

  const secure = secureAttribute();
  document.cookie = `accessToken=; path=/; ${EXPIRED}; SameSite=Lax${secure}`;
  document.cookie = `userCookie=; path=/; ${EXPIRED}; SameSite=Lax${secure}`;
}

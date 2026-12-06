const FALLBACK_API_URL = 'http://localhost:4000';

/**
 * Returns the backend API base URL including the `/api` suffix.
 * NEXT_PUBLIC_API_URL is expected WITHOUT `/api` (the code appends it).
 */
export function getApiBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || FALLBACK_API_URL)
    .trim()
    .replace(/\/+$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

/**
 * Returns the backend origin (without `/api`) for Socket.IO connections.
 */
export function getSocketBaseUrl(): string {
  return getApiBaseUrl().replace(/\/api$/, '');
}

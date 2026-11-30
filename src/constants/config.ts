/**
 * Public runtime config. Only EXPO_PUBLIC_* values are readable in the client.
 * Never store secrets, DB credentials, or private API keys here.
 *
 * EXPO_PUBLIC_API_BASE_URL must be the Laravel web origin (no /api suffix), e.g.:
 * - Android emulator → host machine: http://10.0.2.2/tazen_web/public_html/public
 * - iOS simulator: http://localhost/tazen_web/public_html/public
 * - Physical device: http://<LAN-IP>/tazen_web/public_html/public
 *
 * Public availability routes live under /api/...
 * Sanctum customer auth routes live under /api/v1/...
 */
const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ?? '';
/** Set to "production" in store builds so a LAN or localhost URL cannot be shipped. */
const appEnv = process.env.EXPO_PUBLIC_APP_ENV?.trim() || 'development';

function normalizeOrigin(url: string): string {
  return url.replace(/\/$/, '');
}

/** Production builds must not call localhost, LAN, or the wrong local project. */
function isBlockedProductionOrigin(url: string): boolean {
  if (appEnv !== 'production') return false;
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return true;
  }
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host.endsWith('.local')) {
    return true;
  }
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host)) return true;
  return false;
}

const resolvedBaseUrl = isBlockedProductionOrigin(rawBaseUrl) ? '' : normalizeOrigin(rawBaseUrl);

export const APP_CONFIG = {
  appName: 'YuktiOne',
  appEnv,
  /** Laravel public origin only — no trailing slash, no /api path. */
  apiBaseUrl: resolvedBaseUrl,
  /** Confirmed live public API prefix (availability). */
  publicApiPrefix: '/api',
  /** Sanctum mobile auth APIs. */
  apiVersionPath: '/api/v1',
} as const;

export function isApiConfigured(): boolean {
  return APP_CONFIG.apiBaseUrl.length > 0;
}

/** Absolute URL for a path on the Laravel origin (must start with /). */
export function buildOriginUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${APP_CONFIG.apiBaseUrl}${normalizedPath}`;
}

/** Absolute URL under the public /api prefix. */
export function buildPublicApiUrl(pathWithinApi: string): string {
  const suffix = pathWithinApi.startsWith('/')
    ? pathWithinApi
    : `/${pathWithinApi}`;
  return buildOriginUrl(`${APP_CONFIG.publicApiPrefix}${suffix}`);
}

/** Absolute URL under /api/v1. */
export function buildVersionedApiUrl(pathWithinV1: string): string {
  const suffix = pathWithinV1.startsWith('/')
    ? pathWithinV1
    : `/${pathWithinV1}`;
  return buildOriginUrl(`${APP_CONFIG.apiVersionPath}${suffix}`);
}

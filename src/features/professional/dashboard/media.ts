import { APP_CONFIG } from '@/constants/config';

/** Keep profile photos on the same origin the app already uses for API calls. */
export function resolveProfessionalMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (!APP_CONFIG.apiBaseUrl) return url;

  try {
    const parsed = new URL(url, `${APP_CONFIG.apiBaseUrl}/`);
    const origin = new URL(APP_CONFIG.apiBaseUrl);
    parsed.protocol = origin.protocol;
    parsed.host = origin.host;
    return parsed.toString();
  } catch {
    if (url.startsWith('/')) return `${APP_CONFIG.apiBaseUrl}${url}`;
    return `${APP_CONFIG.apiBaseUrl}/${url.replace(/^\//, '')}`;
  }
}

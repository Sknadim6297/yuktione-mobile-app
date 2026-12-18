import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { apiRequest } from '@/services/api/client';

export type AppPlatform = 'android' | 'ios';

export type AppVersionCheck = {
  platform: AppPlatform;
  notification_enabled: boolean;
  latest_version: string;
  latest_build: number;
  minimum_version: string;
  minimum_build: number;
  update_title: string | null;
  update_message: string | null;
  release_notes: string | null;
  store_url: string | null;
  update_policy: 'optional' | 'mandatory';
  update_available: boolean;
  update_required: boolean;
  can_open_store: boolean;
  installed_version: string;
  installed_build: number;
};

const TRUSTED_HOSTS = new Set([
  'play.google.com',
  'apps.apple.com',
  'itunes.apple.com',
  'yuktione.in',
  'www.yuktione.in',
]);

export function getInstalledAppIdentity(): {
  platform: AppPlatform | 'web';
  version: string;
  build: number;
} {
  const platform =
    Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web';

  const version =
    Application.nativeApplicationVersion ||
    Constants.expoConfig?.version ||
    '1.0.0';

  const rawBuild =
    Application.nativeBuildVersion ||
    (Platform.OS === 'android'
      ? Constants.expoConfig?.android?.versionCode
      : Constants.expoConfig?.ios?.buildNumber) ||
    '1';

  const build = Number.parseInt(String(rawBuild), 10);

  return {
    platform,
    version: String(version),
    build: Number.isFinite(build) && build >= 0 ? build : 1,
  };
}

/** Trusted HTTPS store / YuktiOne download destinations only. */
export function isTrustedUpdateUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  if (TRUSTED_HOSTS.has(host)) return true;
  return host.endsWith('.yuktione.in');
}

export async function fetchAppVersionCheck(
  platform: AppPlatform,
  version: string,
  build: number,
): Promise<AppVersionCheck | null> {
  const search = new URLSearchParams({
    platform,
    version,
    build: String(build),
  });
  const result = await apiRequest<AppVersionCheck & { status?: string }>({
    path: `/app/version?${search.toString()}`,
    method: 'GET',
    auth: false,
    mode: 'v1',
  });

  if (!result.ok || !result.data) {
    return null;
  }

  const data = result.data;
  if (typeof data.update_available !== 'boolean' || typeof data.update_required !== 'boolean') {
    return null;
  }

  // Client-side safety: never treat a non-trusted URL as actionable.
  if (data.store_url && !isTrustedUpdateUrl(data.store_url)) {
    return {
      ...data,
      store_url: null,
      can_open_store: false,
      update_available: false,
      update_required: false,
    };
  }

  if (!data.store_url || !data.can_open_store) {
    return {
      ...data,
      update_available: false,
      update_required: false,
      can_open_store: false,
    };
  }

  return data;
}

import { Platform } from 'react-native';

import { apiClient } from '@/services/api/client';
import type { ApiUser } from '@/services/api/auth';
import type { ApiResult } from '@/services/api/types';

export type ProfileUpdateInput = {
  name: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  city: string;
  state: string;
  zip_code: string;
};

function messageFrom(result: ApiResult<unknown>): string {
  if (result.ok) return 'Unexpected response.';
  if (result.status === 0) {
    return result.error.message ?? 'Network request failed.';
  }
  const firstField = result.error.errors
    ? Object.values(result.error.errors)[0]?.[0]
    : undefined;
  return firstField ?? result.error.message ?? 'Request failed.';
}

export async function fetchProfile(): Promise<
  | { ok: true; user: ApiUser }
  | { ok: false; message: string; status: number }
> {
  const result = await apiClient.get<{ status: string; user: ApiUser }>(
    '/profile',
    true,
    'v1',
  );
  if (!result.ok) {
    return { ok: false, message: messageFrom(result), status: result.status };
  }
  if (!result.data.user) {
    return { ok: false, message: 'Profile response was incomplete.', status: result.status };
  }
  return { ok: true, user: result.data.user };
}

export async function updateProfile(
  input: ProfileUpdateInput,
): Promise<
  | { ok: true; user: ApiUser; message: string }
  | { ok: false; message: string; status: number; errors?: Record<string, string[]> }
> {
  // PATCH is more reliable than PUT for JSON bodies on some React Native / Android stacks.
  const result = await apiClient.patch<{ status: string; message?: string; user: ApiUser }>(
    '/profile',
    {
      name: input.name,
      email: input.email,
      phone: input.phone,
      address: input.address,
      notes: input.notes,
      city: input.city,
      state: input.state,
      zip_code: input.zip_code,
    },
    true,
    'v1',
  );
  if (!result.ok) {
    return {
      ok: false,
      message: messageFrom(result),
      status: result.status,
      errors: result.error.errors,
    };
  }
  if (!result.data.user) {
    return {
      ok: false,
      message: 'Profile was saved but the server returned an incomplete user.',
      status: result.status,
    };
  }
  return {
    ok: true,
    user: result.data.user,
    message: result.data.message ?? 'Profile updated successfully',
  };
}

function normalizeUploadUri(uri: string): string {
  if (Platform.OS !== 'android') return uri;
  if (uri.startsWith('file://') || uri.startsWith('content://')) return uri;
  return `file://${uri}`;
}

function normalizeMimeType(mimeType: string, fileName: string): string {
  const lower = (mimeType || '').toLowerCase();
  if (lower === 'image/jpg' || lower === 'image/jpeg') return 'image/jpeg';
  if (lower === 'image/png' || lower === 'image/gif') return lower;
  const name = fileName.toLowerCase();
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

/** Multipart upload to the same public/uploads/profiles path as the website. */
export async function uploadProfileImage(
  uri: string,
  fileName = 'profile.jpg',
  mimeType = 'image/jpeg',
): Promise<
  | { ok: true; user: ApiUser; message: string }
  | { ok: false; message: string; status: number }
> {
  const { APP_CONFIG, buildVersionedApiUrl, isApiConfigured } = await import('@/constants');
  const { getAuthToken } = await import('@/services/api/tokenStorage');

  if (!isApiConfigured()) {
    return { ok: false, message: 'API base URL is not configured.', status: 0 };
  }

  const safeName = fileName.includes('.') ? fileName : `${fileName}.jpg`;
  const safeMime = normalizeMimeType(mimeType, safeName);
  const form = new FormData();
  form.append('profile_image', {
    uri: normalizeUploadUri(uri),
    name: safeName,
    type: safeMime,
  } as unknown as Blob);

  try {
    const token = await getAuthToken();
    const response = await fetch(buildVersionedApiUrl('/profile/image'), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form,
    });
    const payload = (await response.json().catch(() => ({}))) as {
      status?: string;
      message?: string;
      user?: ApiUser;
      errors?: Record<string, string[]>;
    };
    if (!response.ok || !payload.user) {
      const firstField = payload.errors ? Object.values(payload.errors)[0]?.[0] : undefined;
      return {
        ok: false,
        message: firstField ?? payload.message ?? `Upload failed (${APP_CONFIG.apiBaseUrl}).`,
        status: response.status || 0,
      };
    }
    return {
      ok: true,
      user: payload.user,
      message: payload.message ?? 'Profile image updated successfully',
    };
  } catch {
    return {
      ok: false,
      message: 'Could not upload your photo. Check your connection and try again.',
      status: 0,
    };
  }
}

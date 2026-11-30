import { Platform } from 'react-native';

import { apiRequest, OTP_REQUEST_TIMEOUT_MS } from '@/services/api/client';
import {
  clearProfessionalAuthToken,
  setProfessionalAuthToken,
} from '@/services/api/professionalTokenStorage';
import type { ApiResult } from '@/services/api/types';

export type ApiProfessional = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  status: string;
  active: boolean;
  profile?: Record<string, unknown> | null;
};

export type ProfessionalLoginSuccess = {
  status: 'success' | 'rejected';
  message: string;
  token: string;
  token_type: string;
  application_status: string;
  professional: ApiProfessional;
};

type LoginConfirm = { status: 'confirm_logout'; message: string };
type LoginDeactivated = { status: 'deactivated'; message: string };

export type ProfessionalLoginOutcome =
  | { kind: 'success'; data: ProfessionalLoginSuccess }
  | { kind: 'confirm_logout'; message: string }
  | { kind: 'deactivated'; message: string }
  | { kind: 'error'; message: string; status: number };

function deviceName(): string {
  return `YuktiOne Professional (${Platform.OS})`;
}

function messageFromResult(result: ApiResult<unknown>): string {
  if (result.ok) return 'Unexpected response.';
  if (result.status === 0) {
    return result.error.message ?? 'Network request failed.';
  }
  if (result.error.message) return result.error.message;
  const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : undefined;
  return first ?? 'Request failed.';
}

export async function loginProfessional(input: {
  email: string;
  password: string;
  forceLogin?: boolean;
}): Promise<ProfessionalLoginOutcome> {
  const result = await apiRequest<ProfessionalLoginSuccess | LoginConfirm | LoginDeactivated>({
    method: 'POST',
    path: '/professional/auth/login',
    auth: false,
    body: {
      email: input.email,
      password: input.password,
      force_login: input.forceLogin ?? false,
      device_name: deviceName(),
    },
  });

  if (
    (!result.ok && result.status === 409) ||
    (result.ok && (result.data as { status?: string }).status === 'confirm_logout')
  ) {
    const message = result.ok
      ? (result.data as LoginConfirm).message
      : result.error.message;
    return {
      kind: 'confirm_logout',
      message:
        message ??
        'You are currently logged in on another device. Would you like to log out from all other devices?',
    };
  }

  if (!result.ok) {
    if (result.status === 403) {
      const body = result.error as LoginDeactivated & { message?: string };
      if (body.status === 'deactivated' || /deactivated/i.test(body.message ?? '')) {
        return { kind: 'deactivated', message: body.message ?? 'Account deactivated' };
      }
    }
    return { kind: 'error', message: messageFromResult(result), status: result.status };
  }

  const data = result.data as ProfessionalLoginSuccess | LoginDeactivated;
  if (data.status === 'deactivated') {
    return { kind: 'deactivated', message: data.message };
  }
  if (!('token' in data) || !data.token) {
    return { kind: 'error', message: 'Login response missing token.', status: result.status };
  }

  await setProfessionalAuthToken(data.token);
  return { kind: 'success', data };
}

export async function logoutProfessional(): Promise<void> {
  try {
    await apiRequest({
      method: 'POST',
      path: '/professional/auth/logout',
      authRole: 'professional',
    });
  } finally {
    await clearProfessionalAuthToken();
  }
}

export async function fetchProfessionalMe(): Promise<ApiResult<{ status: string; professional: ApiProfessional }>> {
  return apiRequest({
    method: 'GET',
    path: '/professional/me',
    authRole: 'professional',
  });
}

export async function fetchApplicationStatus(): Promise<
  ApiResult<{ status: string; application_status: string; rejection_reason?: string | null }>
> {
  return apiRequest({
    method: 'GET',
    path: '/professional/application-status',
    authRole: 'professional',
  });
}

export async function sendProfessionalRegistrationOtp(email: string): Promise<ApiResult<{ status: string; message: string }>> {
  return apiRequest({
    method: 'POST',
    path: '/professional/auth/register/send-otp',
    auth: false,
    body: { email },
    timeoutMs: OTP_REQUEST_TIMEOUT_MS,
  });
}

export async function verifyProfessionalRegistrationOtp(
  email: string,
  otp: string,
): Promise<ApiResult<{ status: string; message: string }>> {
  return apiRequest({
    method: 'POST',
    path: '/professional/auth/register/verify-otp',
    auth: false,
    body: { email, otp },
  });
}

export async function fetchProfessionalRegisterOptions(): Promise<
  ApiResult<{
    status: string;
    services: { id: number; name: string; slug: string }[];
    experience_options: string[];
  }>
> {
  return apiRequest({
    method: 'GET',
    path: '/professional/auth/register/options',
    auth: false,
  });
}

export async function fetchProfessionalDashboardSummary(): Promise<
  ApiResult<{
    status: string;
    counts: Record<string, number>;
    setup: Record<string, boolean>;
  }>
> {
  return apiRequest({
    method: 'GET',
    path: '/professional/dashboard/summary',
    authRole: 'professional',
  });
}

export async function fetchProfessionalAppointments(): Promise<
  ApiResult<{ status: string; appointments: unknown[]; meta?: unknown }>
> {
  return apiRequest({
    method: 'GET',
    path: '/professional/appointments',
    authRole: 'professional',
  });
}

export async function fetchProfessionalNotifications(): Promise<
  ApiResult<{ status: string; notifications: unknown[] }>
> {
  return apiRequest({
    method: 'GET',
    path: '/professional/notifications',
    authRole: 'professional',
  });
}

export async function requestProfessionalPasswordReset(email: string): Promise<ApiResult<{ status: string; message: string }>> {
  return apiRequest({
    method: 'POST',
    path: '/professional/auth/forgot-password',
    auth: false,
    body: { email },
  });
}

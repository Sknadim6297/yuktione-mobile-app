import { Platform } from 'react-native';

import { setActiveAuthRole, clearActiveAuthRole, getActiveAuthRole } from '@/services/api/activeRoleStorage';
import { apiRequest, OTP_REQUEST_TIMEOUT_MS } from '@/services/api/client';
import {
  clearProfessionalAuthToken,
  getProfessionalAuthToken,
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

async function professionalRequest<T>(
  options: Parameters<typeof apiRequest<T>>[0],
): Promise<ApiResult<T>> {
  const result = await apiRequest<T>({ ...options, authRole: 'professional' });
  if (!result.ok) {
    const expired =
      result.status === 401 ||
      (result.status === 403 && /token|session|unauthenticated/i.test(result.error.message ?? ''));
    if (expired) {
      await clearProfessionalSession();
    }
  }
  return result;
}

export async function clearProfessionalSession(): Promise<void> {
  await clearProfessionalAuthToken();
  const role = await getActiveAuthRole();
  if (role === 'professional') {
    await clearActiveAuthRole();
  }
}

export async function loginProfessional(input: {
  email: string;
  password: string;
  forceLogin?: boolean;
  termsAccepted: boolean;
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
      terms_accepted: input.termsAccepted,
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
  await setActiveAuthRole('professional');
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
    await clearProfessionalSession();
  }
}

export async function fetchProfessionalMe(): Promise<ApiResult<{ status: string; professional: ApiProfessional }>> {
  return professionalRequest({
    method: 'GET',
    path: '/professional/me',
  });
}

export async function fetchApplicationStatus(): Promise<
  ApiResult<{
    status: string;
    application_status: string;
    active?: boolean;
    rejection_reason?: string | null;
    documents?: {
      kind: string;
      index?: number;
      label: string;
      present: boolean;
      file_name: string | null;
      mime: string | null;
    }[];
  }>
> {
  return professionalRequest({
    method: 'GET',
    path: '/professional/application-status',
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

export { fetchProfessionalRegisterOptions } from '@/services/api/professionalRegistration';

export type ProfessionalDashboardSummary = {
  status: string;
  professional: {
    id: number;
    name: string;
    email: string;
    status: string;
    active: boolean;
    approval_label: string;
    photo?: string | null;
    photo_url?: string | null;
  };
  eligibility: {
    approved: boolean;
    active: boolean;
    booking_eligible: boolean;
    publicly_visible: boolean;
    booking_block_reason?: string | null;
    preview_label?: string | null;
    preview_detail?: string | null;
  };
  counts: {
    total_bookings: number;
    new_bookings_24h: number;
    active_clients: number;
    pending_sessions: number;
    pending_sessions_today: number;
    pending_sessions_upcoming: number;
  };
  earnings: {
    amount: number;
    currency: string;
    current_month: number;
    previous_month: number;
    change_percent: number;
    has_previous_month: boolean;
  };
  setup: {
    has_services: boolean;
    has_rates: boolean;
    has_availability: boolean;
    has_requested_services: boolean;
    complete: boolean;
  };
  margins: {
    main: number;
    service_request: number;
    negotiation_offset: number;
  };
  subscription?: {
    has_active_plan: boolean;
    plan_name?: string | null;
    status: string;
    start_date?: string | null;
    end_date?: string | null;
  };
  unread_count: number;
  chat_unread_count?: number;
  booking_chat_unread_count?: number;
  admin_chat_unread_count?: number;
};

export type ProfessionalNotification = {
  id: string;
  type: string;
  title: string;
  message?: string | null;
  kind?: string | null;
  service_name?: string | null;
  additional_service_id?: number | null;
  booking_id?: number | null;
  event_id?: number | null;
  destination?: 'bookings' | 'additional_services' | 'messages' | 'events' | 'event_bookings' | null;
  read: boolean;
  read_at?: string | null;
  created_at?: string | null;
};

export async function fetchProfessionalDashboardSummary(): Promise<ApiResult<ProfessionalDashboardSummary>> {
  return professionalRequest({
    method: 'GET',
    path: '/professional/dashboard/summary',
  });
}

export async function fetchProfessionalAppointments(): Promise<
  ApiResult<{ status: string; appointments: unknown[]; meta?: unknown }>
> {
  return professionalRequest({
    method: 'GET',
    path: '/professional/appointments',
  });
}

export async function fetchProfessionalNotifications(options?: {
  page?: number;
  perPage?: number;
  filter?: 'all' | 'unread';
}): Promise<
  ApiResult<{
    status: string;
    notifications: ProfessionalNotification[];
    unread_count: number;
    meta?: {
      current_page: number;
      last_page: number;
      per_page: number;
      total: number;
    };
  }>
> {
  const params = new URLSearchParams();
  if (options?.page) params.set('page', String(options.page));
  if (options?.perPage) params.set('per_page', String(options.perPage));
  if (options?.filter) params.set('filter', options.filter);
  const query = params.toString();
  return professionalRequest({
    method: 'GET',
    path: `/professional/notifications${query ? `?${query}` : ''}`,
  });
}

export async function markProfessionalNotificationRead(
  notificationId: string,
): Promise<ApiResult<{ status: string; notification: ProfessionalNotification; unread_count: number }>> {
  return professionalRequest({
    method: 'POST',
    path: `/professional/notifications/${encodeURIComponent(notificationId)}/read`,
  });
}

export async function requestProfessionalPasswordReset(
  email: string,
): Promise<ApiResult<{ status: string; message: string }>> {
  return apiRequest({
    method: 'POST',
    path: '/professional/auth/forgot-password',
    auth: false,
    body: { email },
    timeoutMs: OTP_REQUEST_TIMEOUT_MS,
  });
}

export async function resetProfessionalPassword(input: {
  email: string;
  token: string;
  password: string;
  passwordConfirmation: string;
}): Promise<ApiResult<{ status: string; message: string }>> {
  return apiRequest({
    method: 'POST',
    path: '/professional/auth/reset-password',
    auth: false,
    body: {
      email: input.email,
      token: input.token,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    },
  });
}

export async function fetchProfessionalTerms(): Promise<
  ApiResult<{
    status: string;
    title: string;
    lead: string;
    sections: { heading: string | null; paragraphs: string[] }[];
  }>
> {
  return apiRequest({
    method: 'GET',
    path: '/content/professional-terms',
    auth: false,
  });
}

export async function hasProfessionalAuthToken(): Promise<boolean> {
  return Boolean(await getProfessionalAuthToken());
}

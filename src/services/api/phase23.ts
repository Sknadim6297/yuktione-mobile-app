import { buildOriginUrl, buildVersionedApiUrl } from '@/constants';
import { apiClient } from '@/services/api/client';
import { getAuthToken } from '@/services/api/tokenStorage';
import type { ApiResult } from '@/services/api/types';

export class Phase23RequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'Phase23RequestError';
    this.status = status;
  }
}

function unwrap<T>(result: ApiResult<T>): T {
  if (result.ok) return result.data;
  const body = result.error as { message?: string; errors?: Record<string, string[]> };
  const first = body.errors ? Object.values(body.errors).flat()[0] : undefined;
  const message =
    result.status === 401
      ? 'Please sign in again to continue.'
      : first ?? body.message ?? 'Something went wrong. Please try again.';
  throw new Phase23RequestError(message, result.status);
}

export type AdditionalServiceStatus = 'all' | 'pending' | 'paid' | 'in_progress' | 'completed';

export type AdditionalServiceItem = {
  id: number;
  service_name: string | null;
  reason: string | null;
  booking_id: number | null;
  professional: { id: number; name: string | null } | null;
  base_price: number | null;
  effective_base_price: number;
  final_price: number;
  payment_status: string | null;
  consulting_status: string | null;
  negotiation_status: string | null;
  user_negotiated_price: number | null;
  user_negotiation_reason: string | null;
  admin_final_negotiated_price: number | null;
  admin_negotiation_response: string | null;
  can_negotiate: boolean;
  min_negotiated_price: number;
  max_discount_percent: number;
  can_confirm: boolean;
  customer_confirmed_at: string | null;
  delivery_date: string | null;
  created_at: string | null;
};

export type AdditionalServicePage = {
  services: AdditionalServiceItem[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export async function fetchAdditionalServices(params: {
  status?: AdditionalServiceStatus;
  page?: number;
}): Promise<AdditionalServicePage> {
  const query = new URLSearchParams();
  if (params.status && params.status !== 'all') query.set('status', params.status);
  if (params.page) query.set('page', String(params.page));
  const suffix = query.toString() ? `?${query}` : '';
  const data = unwrap(
    await apiClient.get<AdditionalServicePage & { status: string }>(`/additional-services${suffix}`),
  );
  return { services: data.services ?? [], meta: data.meta };
}

export async function fetchAdditionalService(id: number): Promise<AdditionalServiceItem> {
  return unwrap(await apiClient.get<{ service: AdditionalServiceItem }>(`/additional-services/${id}`)).service;
}

export async function negotiateAdditionalService(
  id: number,
  negotiatedPrice: number,
  reason: string,
): Promise<string> {
  const data = unwrap(
    await apiClient.post<{ message?: string }>(`/additional-services/${id}/negotiate`, {
      negotiated_price: negotiatedPrice,
      negotiation_reason: reason,
    }),
  );
  return data.message ?? 'Negotiation request submitted.';
}

export async function confirmAdditionalService(id: number): Promise<string> {
  const data = unwrap(await apiClient.post<{ message?: string }>(`/additional-services/${id}/confirm`));
  return data.message ?? 'Consultation confirmed.';
}

export type AdditionalPaymentOrder = {
  id: string;
  amount: number;
  currency: string;
  key: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
};

export async function createAdditionalServiceOrder(
  id: number,
  prefill: { name: string; email: string; contact: string },
): Promise<AdditionalPaymentOrder> {
  const data = unwrap(
    await apiClient.post<{
      order_id: string;
      amount: number;
      currency: string;
      key: string;
      service_name?: string;
    }>(`/additional-services/${id}/payment-order`),
  );
  return {
    id: data.order_id,
    amount: data.amount,
    currency: data.currency,
    key: data.key,
    name: 'YuktiOne',
    description: data.service_name ?? 'Additional service',
    prefill,
  };
}

export async function verifyAdditionalServicePayment(
  id: number,
  payment: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string },
): Promise<string> {
  const data = unwrap(
    await apiClient.post<{ message?: string }>(`/additional-services/${id}/payment-success`, payment),
  );
  return data.message ?? 'Payment recorded.';
}

export async function reportAdditionalServicePaymentFailure(
  id: number,
  body: { razorpay_order_id?: string; razorpay_payment_id?: string | null; error_description?: string | null },
): Promise<void> {
  await apiClient.post(`/additional-services/${id}/payment-failed`, body);
}

export type ChatPreview = {
  booking_id: number;
  service_name: string | null;
  status: string | null;
  professional: { id: number; name: string | null } | null;
  last_message: { message: string | null; sender_type: string; created_at: string | null } | null;
  unread_count: number;
};

export async function fetchBookingConversations(): Promise<{ total_unread: number; conversations: ChatPreview[] }> {
  const data = unwrap(
    await apiClient.get<{ total_unread: number; conversations: ChatPreview[] }>('/booking-chats'),
  );
  return { total_unread: data.total_unread ?? 0, conversations: data.conversations ?? [] };
}

export type ChatMessage = {
  id: number;
  message: string | null;
  attachment: string | null;
  sender_type: string;
  sender_name: string;
  is_read: boolean;
  is_system_message: boolean;
  created_at: string;
  formatted_time: string;
  formatted_date: string;
};

export function chatAttachmentUrl(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return buildOriginUrl(`/storage/${path.replace(/^\/+/, '')}`);
}

export async function fetchBookingMessages(bookingId: number): Promise<ChatMessage[]> {
  return unwrap(await apiClient.get<{ messages: ChatMessage[] }>(`/booking-chats/${bookingId}`)).messages ?? [];
}

export async function sendBookingMessage(
  bookingId: number,
  message: string,
  photo?: { uri: string; fileName: string; mimeType: string },
): Promise<void> {
  if (!photo) {
    unwrap(await apiClient.post(`/booking-chats/${bookingId}`, { message }));
    return;
  }

  const token = await getAuthToken();
  const form = new FormData();
  if (message.trim()) form.append('message', message.trim());
  form.append('attachment', {
    uri: photo.uri,
    name: photo.fileName,
    type: photo.mimeType,
  } as unknown as Blob);

  const response = await fetch(buildVersionedApiUrl(`/booking-chats/${bookingId}`), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: form,
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Phase23RequestError(payload?.message ?? 'Could not send the message.', response.status);
  }
}

export async function rescheduleBooking(
  bookingId: number,
  input: { new_date: string; new_time_slot: string; reschedule_reason: string },
): Promise<string> {
  const data = unwrap(await apiClient.post<{ message?: string }>(`/bookings/${bookingId}/reschedule`, input));
  return data.message ?? 'Appointment rescheduled.';
}

export type SavedMcqAnswer = {
  mcq_id: number;
  question: string;
  selected_answer: string;
  other_answer: string | null;
  booking_id: number | null;
  updated_at: string | null;
};

export async function fetchSavedBookingAnswers(bookingId: number): Promise<SavedMcqAnswer[]> {
  return unwrap(await apiClient.get<{ answers: SavedMcqAnswer[] }>(`/bookings/${bookingId}/saved-answers`)).answers ?? [];
}

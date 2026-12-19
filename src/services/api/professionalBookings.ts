import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { buildVersionedApiUrl } from '@/constants/config';
import { apiMultipartRequest, apiRequest } from '@/services/api/client';
import { getProfessionalAuthToken } from '@/services/api/professionalTokenStorage';
import type { ApiResult } from '@/services/api/types';
import type { PickedUpload } from '@/features/professional/setup/uploads';

export type BookingDocumentMeta = {
  name: string;
  available: boolean;
};

export type CustomerBookingDocument = BookingDocumentMeta & {
  index: number;
};

export type ProfessionalBookingListItem = {
  id: number;
  customer_name?: string | null;
  customer_email?: string | null;
  service_name?: string | null;
  sub_service_name?: string | null;
  plan_type?: string | null;
  session_type?: string | null;
  booking_date?: string | null;
  time_slot?: string | null;
  next_session_date?: string | null;
  next_session_slot?: string | null;
  amount?: number | null;
  payment_status?: string | null;
  status: string;
  status_label: string;
  meeting_link?: string | null;
  remarks?: string | null;
  professional_document?: BookingDocumentMeta | null;
  customer_documents: CustomerBookingDocument[];
  chat_available: boolean;
};

export type ProfessionalBookingSession = {
  id: number;
  date: string;
  time_slot: string[];
  status: string;
  remarks?: string | null;
  meeting_link?: string | null;
  can_update: boolean;
};

export type ProfessionalBookingDetails = ProfessionalBookingListItem & {
  customer_phone?: string | null;
  booking_status?: string | null;
  payment: {
    amount?: number | null;
    base_amount?: number | null;
    cgst_amount?: number | null;
    sgst_amount?: number | null;
    igst_amount?: number | null;
    paid_amount?: number | null;
    payment_status?: string | null;
    paid_status?: string | null;
    payment_method?: string | null;
    transaction_id?: string | null;
    payment_id?: string | null;
  };
  history: {
    reschedule_count: number;
    original_date?: string | null;
    original_time_slot?: string | null;
    reschedule_reason?: string | null;
    remarks_for_professional?: string | null;
  };
  sessions: ProfessionalBookingSession[];
  allowed_session_statuses: string[];
};

export type ProfessionalBookingsResponse = {
  status: string;
  bookings: ProfessionalBookingListItem[];
  plan_types: string[];
  statuses: string[];
  has_any_bookings: boolean;
  counts: {
    total_bookings: number;
    pending_sessions: number;
  };
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

export type BookingListQuery = {
  search_name?: string;
  search_date_from?: string;
  search_date_to?: string;
  plan_type?: string;
  status?: string;
  page?: number;
};

export type QuestionnaireAnswer = {
  question: string;
  answer: string;
  question_type?: string;
};

async function professionalJson<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<ApiResult<T>> {
  return apiRequest<T>({ method, path, body, authRole: 'professional' });
}

export function fetchProfessionalBookings(query: BookingListQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
  });
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return professionalJson<ProfessionalBookingsResponse>('GET', `/professional/bookings${suffix}`);
}

export function fetchProfessionalBooking(id: number) {
  return professionalJson<{ status: string; booking: ProfessionalBookingDetails }>('GET', `/professional/bookings/${id}`);
}

export function fetchProfessionalBookingQuestionnaire(id: number) {
  return professionalJson<{
    status: string;
    success: boolean;
    message?: string;
    answers: QuestionnaireAnswer[];
    booking_details?: { customer_name?: string; service_name?: string; answers_count?: number };
  }>('GET', `/professional/bookings/${id}/questionnaire`);
}

export function updateProfessionalBookingStatus(input: {
  booking_id: number;
  date: string;
  slot: string;
  remarks?: string;
  status: 'pending' | 'completed';
}) {
  return professionalJson<{
    status: string;
    message?: string;
    booking: ProfessionalBookingDetails;
    counts?: { total_bookings: number; pending_sessions: number };
  }>('POST', '/professional/bookings/update-status', input);
}

export function uploadProfessionalBookingDocument(bookingId: number, file: PickedUpload) {
  const form = new FormData();
  form.append('document', {
    uri: file.uri,
    name: file.fileName,
    type: file.mimeType || 'application/pdf',
  } as unknown as Blob);
  return apiMultipartRequest<{ status: string; message?: string; booking?: ProfessionalBookingDetails }>({
    path: `/professional/bookings/${bookingId}/documents`,
    form,
    authRole: 'professional',
  });
}

export async function downloadProfessionalBookingDocument(
  bookingId: number,
  kind: 'professional' | 'customer',
  fileName: string,
  index = 0,
) {
  const token = await getProfessionalAuthToken();
  if (!token) throw new Error('Sign in required to view this document.');
  const path =
    kind === 'professional'
      ? `/professional/bookings/${bookingId}/documents/professional`
      : `/professional/bookings/${bookingId}/documents/customer/${index}`;
  const dir = new Directory(Paths.cache, 'professional-booking-documents');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const safeName = (fileName || 'document.pdf').replace(/[^\w.\-]+/g, '_');
  const destination = new File(dir, safeName);
  const downloaded = await File.downloadFileAsync(buildVersionedApiUrl(path), destination, {
    headers: {
      Accept: '*/*',
      Authorization: `Bearer ${token}`,
    },
    idempotent: true,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(downloaded.uri);
  }
}

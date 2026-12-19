import { Directory, File, Paths } from 'expo-file-system';

import { buildVersionedApiUrl } from '@/constants/config';
import { apiRequest } from '@/services/api/client';
import { getProfessionalAuthToken } from '@/services/api/professionalTokenStorage';
import type { ApiResult } from '@/services/api/types';
import type { InvoicePdfResult } from '@/services/api/invoicePdf';

export type AdditionalServiceListItem = {
  id: number;
  service_name: string;
  customer_name?: string | null;
  booking_id: number;
  final_price: number;
  payment_status?: string | null;
  status_label: string;
  status_hint?: string | null;
  created_at?: string | null;
  can_set_delivery_date: boolean;
  can_mark_completed: boolean;
  invoice_available: boolean;
};

export type AdditionalServiceDetails = AdditionalServiceListItem & {
  reason?: string | null;
  base_price: number;
  original_professional_price: number;
  effective_base_price: number;
  effective_total_price: number;
  cgst: number;
  sgst: number;
  igst: number;
  gst_total: number;
  admin_status?: string | null;
  consulting_status?: string | null;
  negotiation_status?: string | null;
  user_negotiated_price?: number | null;
  user_negotiation_reason?: string | null;
  admin_final_negotiated_price?: number | null;
  admin_negotiation_response?: string | null;
  admin_reason?: string | null;
  price_modification_reason?: string | null;
  price_history: Array<Record<string, unknown>>;
  delivery_date?: string | null;
  delivery_date_reason?: string | null;
  customer?: { id: number; name?: string | null; email?: string | null; phone?: string | null } | null;
  booking?: EligibleBooking | null;
  earnings: {
    final_price: number;
    platform_commission: number;
    professional_final_amount: number;
    service_request_margin: number;
  };
  min_professional_price: number;
  professional_payment_status?: string | null;
  payment_transaction_id?: string | null;
  actions: {
    can_respond_negotiation: boolean;
    can_update_price: boolean;
    can_set_delivery_date: boolean;
    can_update_delivery_date: boolean;
    can_start_consultation: boolean;
    can_mark_completed: boolean;
    can_complete_consultation: boolean;
    invoice_available: boolean;
  };
};

export type EligibleBooking = {
  id: number;
  customer_name?: string | null;
  service_name?: string | null;
  booking_date?: string | null;
  amount?: number | null;
  status?: string | null;
};

export type AdditionalServicesResponse = {
  status: string;
  services: AdditionalServiceListItem[];
  customers: { id: number; name: string }[];
  service_statuses: string[];
  payment_statuses: string[];
  has_any_services: boolean;
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export type AdditionalServiceListQuery = {
  search?: string;
  customer_id?: string;
  payment_status?: string;
  service_status?: string;
  date_range?: string;
  from_date?: string;
  to_date?: string;
  page?: number;
};

async function professionalJson<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<ApiResult<T>> {
  return apiRequest<T>({ method, path, body, authRole: 'professional' });
}

export function fetchProfessionalAdditionalServices(query: AdditionalServiceListQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
  });
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return professionalJson<AdditionalServicesResponse>('GET', `/professional/additional-services${suffix}`);
}

export function fetchProfessionalAdditionalService(id: number) {
  return professionalJson<{ status: string; service: AdditionalServiceDetails }>('GET', `/professional/additional-services/${id}`);
}

export function fetchAdditionalServiceCreateOptions(bookingId?: number) {
  const suffix = bookingId ? `?booking_id=${bookingId}` : '';
  return professionalJson<{ status: string; bookings: EligibleBooking[]; selected_booking: EligibleBooking | null }>(
    'GET',
    `/professional/additional-services/create-options${suffix}`,
  );
}

export function quoteAdditionalService(basePrice: number) {
  return professionalJson<{ status: string; quote: { base_price: number; cgst: number; sgst: number; igst: number; total_price: number } }>(
    'GET',
    `/professional/additional-services/quote?base_price=${encodeURIComponent(String(basePrice))}`,
  );
}

export function createProfessionalAdditionalService(body: {
  booking_id: number;
  service_name: string;
  reason: string;
  base_price: number;
}) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails; duplicate?: boolean }>(
    'POST',
    '/professional/additional-services',
    body,
  );
}

export function respondAdditionalServiceNegotiation(id: number, professional_final_price: number, professional_response: string) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails }>(
    'POST',
    `/professional/additional-services/${id}/respond-negotiation`,
    { professional_final_price, professional_response },
  );
}

export function updateAdditionalServicePrice(id: number, new_price: number, reason: string) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails }>(
    'POST',
    `/professional/additional-services/${id}/update-price`,
    { new_price, reason },
  );
}

export function setAdditionalServiceDeliveryDate(id: number, delivery_date: string, delivery_reason: string) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails }>(
    'POST',
    `/professional/additional-services/${id}/set-delivery-date`,
    { delivery_date, delivery_reason },
  );
}

export function updateAdditionalServiceDeliveryDate(id: number, delivery_date: string, delivery_notes: string) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails }>(
    'POST',
    `/professional/additional-services/${id}/update-delivery-date`,
    { delivery_date, delivery_notes },
  );
}

export function startAdditionalServiceConsultation(id: number) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails }>(
    'POST',
    `/professional/additional-services/${id}/start-consultation`,
  );
}

export function markAdditionalServiceCompleted(id: number) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails }>(
    'POST',
    `/professional/additional-services/${id}/mark-completed`,
  );
}

export function completeAdditionalServiceConsultation(id: number) {
  return professionalJson<{ status: string; message?: string; service?: AdditionalServiceDetails }>(
    'POST',
    `/professional/additional-services/${id}/complete-consultation`,
  );
}

export async function downloadProfessionalAdditionalServiceInvoice(id: number): Promise<InvoicePdfResult> {
  const { downloadProfessionalAdditionalServiceInvoicePdf } = await import('@/services/api/professionalBilling');
  return downloadProfessionalAdditionalServiceInvoicePdf(id);
}

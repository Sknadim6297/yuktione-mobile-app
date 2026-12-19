import { apiMultipartRequest, apiRequest } from '@/services/api/client';
import { appendUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import type { ApiResult } from '@/services/api/types';

export type ProfessionalEventListItem = {
  id: number;
  heading: string;
  mini_heading?: string | null;
  short_description?: string | null;
  date?: string | null;
  time?: string | null;
  starting_fees?: number | null;
  status: string;
  status_label: string;
  card_image_url?: string | null;
  meet_link?: string | null;
  booking_count: number;
  has_details: boolean;
  detail_id?: number | null;
  event_mode?: string | null;
  city?: string | null;
  can_edit: boolean;
  can_delete: boolean;
};

export type EventImage = { path: string; url?: string | null };

export type ProfessionalEventDetail = {
  id: number;
  event_id: number;
  event_heading?: string | null;
  event_status?: string | null;
  event_type?: string | null;
  event_details?: string | null;
  starting_date?: string | null;
  time?: string | null;
  starting_fees?: number | null;
  event_mode?: string | null;
  city?: string | null;
  banner_images: EventImage[];
  gallery_images: EventImage[];
  meeting_link?: string | null;
  landmark?: string | null;
};

export type ProfessionalEventDetails = ProfessionalEventListItem & {
  admin_notes?: string | null;
  show_on_homepage: boolean;
  approved_at?: string | null;
  created_at?: string | null;
  publicly_visible: boolean;
  booking_eligible: boolean;
  details: ProfessionalEventDetail | null;
  bookings: { count: number; paid_count: number; paid_amount: number; persons: number };
  capacity: number | null;
  available_capacity: number | null;
  earnings: number | null;
  actions: {
    can_edit: boolean;
    can_delete: boolean;
    can_add_details: boolean;
    can_edit_details: boolean;
    can_set_meet_link: boolean;
    can_approve: boolean;
  };
};

export type ProfessionalEventsResponse = {
  status: string;
  events: ProfessionalEventListItem[];
  statistics: { total: number; pending: number; approved: number; rejected: number };
  statuses: string[];
  has_any_events: boolean;
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export type EventBookingItem = {
  id: number;
  event_id?: number | null;
  event_name?: string | null;
  event_date?: string | null;
  event_type?: string | null;
  location?: string | null;
  persons?: number | null;
  phone?: string | null;
  price?: number | null;
  total_price?: number | null;
  payment_status?: string | null;
  booking_status: string;
  booked_at?: string | null;
  meet_link?: string | null;
  payment_failure_reason?: string | null;
  customer: { id?: number | null; name?: string | null; email?: string | null; phone?: string | null };
  actions: {
    can_mark_paid: boolean;
    can_update_payment_status: boolean;
    can_confirm: boolean;
    can_cancel: boolean;
    can_complete: boolean;
  };
  action_block_reason?: string | null;
};

export type EventBookingsResponse = {
  status: string;
  bookings: EventBookingItem[];
  payment_statuses: string[];
  event_types: string[];
  has_any_bookings: boolean;
  status_supported: boolean;
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export type EventFormInput = {
  heading: string;
  mini_heading: string;
  short_description: string;
  date: string;
  time: string;
  starting_fees: string;
  card_image?: PickedUpload | null;
};

export type EventDetailFormInput = {
  event_id: number;
  event_type: string;
  event_details: string;
  starting_date: string;
  starting_fees: string;
  event_mode: string;
  city: string;
  banner_images: PickedUpload[];
  gallery_images: PickedUpload[];
};

function queryString(query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
  });
  const suffix = params.toString();
  return suffix ? `?${suffix}` : '';
}

function professionalJson<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<ApiResult<T>> {
  return apiRequest<T>({ method, path, body, authRole: 'professional' });
}

export function fetchProfessionalEvents(query: { search?: string; status?: string; from_date?: string; to_date?: string; page?: number } = {}) {
  return professionalJson<ProfessionalEventsResponse>('GET', `/professional/events${queryString(query)}`);
}

export function fetchProfessionalEvent(id: number) {
  return professionalJson<{ status: string; event: ProfessionalEventDetails }>('GET', `/professional/events/${id}`);
}

export function fetchProfessionalEventDetails(query: { search?: string; page?: number } = {}) {
  return professionalJson<{
    status: string;
    details: ProfessionalEventDetail[];
    events_without_details: Array<{ id: number; heading: string; date?: string | null; short_description?: string | null; mini_heading?: string | null; starting_fees?: number | null }>;
    meta: { current_page: number; last_page: number; per_page: number; total: number };
  }>('GET', `/professional/events/details${queryString(query)}`);
}

export function fetchEventDetailOptions() {
  return professionalJson<{
    status: string;
    events: Array<{ id: number; heading: string; date?: string | null; short_description?: string | null; mini_heading?: string | null; starting_fees?: number | null }>;
  }>('GET', '/professional/events/details/options');
}

export function fetchProfessionalEventDetail(id: number) {
  return professionalJson<{ status: string; detail: ProfessionalEventDetail }>('GET', `/professional/events/details/${id}`);
}

export function fetchProfessionalEventBookings(query: {
  search?: string;
  search_date_from?: string;
  search_date_to?: string;
  payment_status?: string;
  event_type?: string;
  event_id?: number;
  page?: number;
} = {}) {
  return professionalJson<EventBookingsResponse>('GET', `/professional/event-bookings${queryString({
    search: query.search,
    search_date_from: query.search_date_from,
    search_date_to: query.search_date_to,
    payment_status: query.payment_status,
    event_type: query.event_type,
    event_id: query.event_id,
    page: query.page,
  })}`);
}

export function fetchProfessionalEventBooking(id: number) {
  return professionalJson<{ status: string; booking: EventBookingItem }>('GET', `/professional/event-bookings/${id}`);
}

function eventForm(input: EventFormInput): FormData {
  const form = new FormData();
  form.append('heading', input.heading);
  form.append('mini_heading', input.mini_heading);
  form.append('short_description', input.short_description);
  form.append('date', input.date);
  form.append('time', input.time);
  form.append('starting_fees', input.starting_fees);
  appendUpload(form, 'card_image', input.card_image);
  return form;
}

function detailForm(input: EventDetailFormInput): FormData {
  const form = new FormData();
  form.append('event_id', String(input.event_id));
  form.append('event_type', input.event_type);
  form.append('event_details', input.event_details);
  form.append('starting_date', input.starting_date);
  form.append('starting_fees', input.starting_fees);
  form.append('event_mode', input.event_mode);
  if (input.city) form.append('city', input.city);
  input.banner_images.forEach((file) => appendUpload(form, 'banner_image[]', file));
  input.gallery_images.forEach((file) => appendUpload(form, 'event_gallery[]', file));
  return form;
}

export function createProfessionalEvent(input: EventFormInput) {
  return apiMultipartRequest<{ status: string; message?: string; event?: ProfessionalEventDetails; duplicate?: boolean }>({
    path: '/professional/events',
    form: eventForm(input),
    authRole: 'professional',
  });
}

export function updateProfessionalEvent(id: number, input: EventFormInput) {
  return apiMultipartRequest<{ status: string; message?: string; event?: ProfessionalEventDetails }>({
    path: `/professional/events/${id}`,
    form: eventForm(input),
    authRole: 'professional',
  });
}

export function deleteProfessionalEvent(id: number) {
  return professionalJson<{ status: string; message?: string }>('DELETE', `/professional/events/${id}`);
}

export function createProfessionalEventDetails(input: EventDetailFormInput) {
  return apiMultipartRequest<{ status: string; message?: string; detail?: ProfessionalEventDetail; event?: ProfessionalEventDetails; duplicate?: boolean }>({
    path: '/professional/events/details',
    form: detailForm(input),
    authRole: 'professional',
  });
}

export function updateProfessionalEventDetails(id: number, input: EventDetailFormInput) {
  return apiMultipartRequest<{ status: string; message?: string; detail?: ProfessionalEventDetail; event?: ProfessionalEventDetails }>({
    path: `/professional/events/details/${id}`,
    form: detailForm(input),
    authRole: 'professional',
  });
}

export function deleteProfessionalEventDetails(id: number) {
  return professionalJson<{ status: string; message?: string }>('DELETE', `/professional/events/details/${id}`);
}

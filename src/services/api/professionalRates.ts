import { apiRequest } from '@/services/api/client';
import type {
  ProfessionalEligibilitySlice,
  ProfessionalSetupSlice,
} from '@/services/api/professionalServices';
import type { ApiResult } from '@/services/api/types';

export type RateSessionType = 'One Time' | 'Monthly' | 'Quarterly' | 'Free Hand';

export type ProfessionalRate = {
  id: number;
  professional_service_id?: number | null;
  service_id?: number | null;
  service_name?: string | null;
  sub_service_id?: number | null;
  sub_service_name?: string | null;
  session_type: string;
  num_sessions: number;
  rate_per_session: number;
  final_rate: number;
  features: string[];
  legacy_unlinked: boolean;
};

export type ProfessionalRateService = {
  id: number;
  service_id?: number | null;
  name?: string | null;
  sub_services: { id: number; name: string }[];
};

export type ProfessionalRatesResponse = {
  status: string;
  rates: ProfessionalRate[];
  session_types: RateSessionType[];
  services: ProfessionalRateService[];
  can_create: boolean;
  setup: ProfessionalSetupSlice;
  eligibility: ProfessionalEligibilitySlice;
};

export type RateCombination = {
  session_type: string;
  sub_service_id: number | null;
};

export type RatePlanInput = {
  session_type: string;
  sub_service_id?: number | null;
  num_sessions: number;
  rate_per_session: number;
  final_rate: number;
  features?: string[];
};

export type RateMutationResponse = {
  status: string;
  message?: string;
  rate?: ProfessionalRate;
  rates?: ProfessionalRate[];
  setup?: ProfessionalSetupSlice;
  eligibility?: ProfessionalEligibilitySlice;
};

export type AvailabilitySlot = {
  id?: number;
  weekday: string;
  start_time: string;
  end_time: string;
};

export type ProfessionalAvailability = {
  id: number;
  month: string;
  month_label: string;
  session_duration: number;
  slots: AvailabilitySlot[];
};

export type ProfessionalAvailabilityResponse = {
  status: string;
  availability: ProfessionalAvailability[];
  available_months: string[];
  selectable_months: { value: string; label: string }[];
  session_durations: number[];
  timezone: string;
  setup: ProfessionalSetupSlice;
  eligibility: ProfessionalEligibilitySlice;
};

export type AvailabilityMutationResponse = {
  status: string;
  message?: string;
  successful_months?: string[];
  skipped_months?: string[];
  setup?: ProfessionalSetupSlice;
  eligibility?: ProfessionalEligibilitySlice;
};

export type AvailabilityInput = {
  months: string[];
  session_duration: number;
  weekly_slots: AvailabilitySlot[];
};

async function professionalJson<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<ApiResult<T>> {
  return apiRequest<T>({ method, path, body, authRole: 'professional' });
}

export function fetchProfessionalRates() {
  return professionalJson<ProfessionalRatesResponse>('GET', '/professional/rates');
}

export function fetchProfessionalRate(id: number) {
  return professionalJson<{ status: string; rate: ProfessionalRate }>('GET', `/professional/rates/${id}`);
}

export function fetchUsedRateCombinations(professionalServiceId: number) {
  return professionalJson<{ status: string; rates: RateCombination[] }>(
    'GET',
    `/professional/rates/session-types?professional_service_id=${professionalServiceId}`,
  );
}

export function createProfessionalRates(professionalServiceId: number, rateData: RatePlanInput[]) {
  return professionalJson<RateMutationResponse>('POST', '/professional/rates', {
    professional_service_id: professionalServiceId,
    rateData,
  });
}

export function updateProfessionalRate(
  id: number,
  input: { session_type: string; num_sessions: number; rate_per_session: number; features?: string[] },
) {
  return professionalJson<RateMutationResponse>('PUT', `/professional/rates/${id}`, input);
}

export function deleteProfessionalRate(id: number) {
  return professionalJson<RateMutationResponse>('DELETE', `/professional/rates/${id}`);
}

export function fetchProfessionalManagedAvailability(searchMonth?: string) {
  const query = searchMonth ? `?search_month=${encodeURIComponent(searchMonth)}` : '';
  return professionalJson<ProfessionalAvailabilityResponse>('GET', `/professional/availability${query}`);
}

export function fetchProfessionalAvailabilityRecord(id: number) {
  return professionalJson<{ status: string; availability: ProfessionalAvailability }>(
    'GET',
    `/professional/availability/${id}`,
  );
}

export function createProfessionalAvailability(input: AvailabilityInput) {
  return professionalJson<AvailabilityMutationResponse>('POST', '/professional/availability', input);
}

export function updateProfessionalAvailability(id: number, input: AvailabilityInput) {
  return professionalJson<AvailabilityMutationResponse>('PUT', `/professional/availability/${id}`, input);
}

export function deleteProfessionalAvailability(id: number) {
  return professionalJson<AvailabilityMutationResponse>('DELETE', `/professional/availability/${id}`);
}

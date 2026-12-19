import { apiRequest } from '@/services/api/client';
import type { ApiResult } from '@/services/api/types';

export type ProfessionalSetupSlice = {
  has_services: boolean;
  has_rates: boolean;
  has_availability: boolean;
  has_requested_services: boolean;
  complete: boolean;
};

export type ProfessionalEligibilitySlice = {
  publicly_visible: boolean;
  booking_eligible: boolean;
  booking_block_reason?: string | null;
  mapping_review?: boolean;
  preview_banner?: { label: string; detail: string } | null;
};

export type OwnedProfessionalService = {
  id: number;
  service_id?: number | null;
  service_name?: string | null;
  duration?: number | null;
  features: string[];
  tags?: string | null;
  requirements?: string | null;
  image_path?: string | null;
  sub_services: { id: number; name: string }[];
  can_delete: boolean;
};

export type ProfessionalServicesResponse = {
  status: string;
  services: OwnedProfessionalService[];
  can_create: boolean;
  one_service_limit: boolean;
  max_sub_services: number;
  setup: ProfessionalSetupSlice;
  eligibility: ProfessionalEligibilitySlice;
};

export type ProfessionalServiceOptions = {
  status: string;
  specialization?: string | null;
  expert_category_id?: number | null;
  consultation_service_id?: number | null;
  matching_service_id?: number | null;
  can_create: boolean;
  block_reason?: string | null;
  expert_categories: { id: number; name: string; slug: string }[];
  consultation_offerings: { id: number; name: string; expert_category_id?: number | null }[];
  max_sub_services: number;
};

export type ProfessionalServiceMutation = {
  status: string;
  message?: string;
  service?: OwnedProfessionalService;
  setup?: ProfessionalSetupSlice;
  eligibility?: ProfessionalEligibilitySlice;
};

export type OtherInformationRecord = {
  id: number;
  sub_heading?: string | null;
  requested_service: string[];
  price: (string | number)[];
  education_statement?: string | null;
  college_name: string[];
  degree: string[];
  specializations: string[];
};

export type OtherInformationResponse = {
  status: string;
  records: OtherInformationRecord[];
  can_create: boolean;
  setup: ProfessionalSetupSlice;
  eligibility: ProfessionalEligibilitySlice;
};

export type OtherInformationMutation = {
  status: string;
  message?: string;
  record?: OtherInformationRecord;
  setup?: ProfessionalSetupSlice;
  eligibility?: ProfessionalEligibilitySlice;
};

export type ProfessionalServiceInput = {
  serviceId: number;
  serviceDuration: number;
  features: string[];
  serviceTags?: string;
  serviceRequirements?: string;
  subServices: number[];
};

export type OtherInformationInput = {
  sub_heading: string;
  requested_service: string[];
  price: string[];
  education_statement?: string;
  college_name: string[];
  degree: string[];
};

async function professionalJson<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<ApiResult<T>> {
  return apiRequest<T>({ method, path, body, authRole: 'professional' });
}

export function fetchProfessionalServices() {
  return professionalJson<ProfessionalServicesResponse>('GET', '/professional/services');
}

export function fetchProfessionalServiceOptions() {
  return professionalJson<ProfessionalServiceOptions>('GET', '/professional/services/options');
}

export function fetchProfessionalSubServices(serviceId: number) {
  return professionalJson<{ status: string; sub_services: { id: number; name: string }[] }>(
    'GET',
    `/professional/services/offerings/${serviceId}/sub-services`,
  );
}

export function fetchProfessionalService(id: number) {
  return professionalJson<{ status: string; service: OwnedProfessionalService }>('GET', `/professional/services/${id}`);
}

export function createProfessionalService(input: ProfessionalServiceInput) {
  return professionalJson<ProfessionalServiceMutation>('POST', '/professional/services', input);
}

export function updateProfessionalService(id: number, input: ProfessionalServiceInput) {
  return professionalJson<ProfessionalServiceMutation>('PUT', `/professional/services/${id}`, input);
}

export function deleteProfessionalService(id: number) {
  return professionalJson<ProfessionalServiceMutation>('DELETE', `/professional/services/${id}`);
}

export function fetchOtherInformation() {
  return professionalJson<OtherInformationResponse>('GET', '/professional/other-information');
}

export function fetchOtherInformationRecord(id: number) {
  return professionalJson<{ status: string; record: OtherInformationRecord }>('GET', `/professional/other-information/${id}`);
}

export function createOtherInformation(input: OtherInformationInput) {
  return professionalJson<OtherInformationMutation>('POST', '/professional/other-information', input);
}

export function updateOtherInformation(id: number, input: OtherInformationInput) {
  return professionalJson<OtherInformationMutation>('PUT', `/professional/other-information/${id}`, input);
}

export function deleteOtherInformation(id: number) {
  return professionalJson<OtherInformationMutation>('DELETE', `/professional/other-information/${id}`);
}

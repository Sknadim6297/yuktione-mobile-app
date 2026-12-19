import { apiMultipartRequest, apiRequest } from '@/services/api/client';
import type { ApiResult } from '@/services/api/types';
import type { ApiExpert } from '@/services/api/catalog';
import { appendUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import type { ApplicationDocument } from '@/services/api/professionalRegistration';

export type ProfessionalOwnerProfile = {
  id: number;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  specialization?: string | null;
  experience?: string | null;
  starting_price?: string | null;
  address?: string | null;
  education?: string | null;
  education2?: string | null;
  comments?: string | null;
  bio?: string | null;
  photo?: string | null;
  photo_url?: string | null;
  gallery: { index: number; path: string; url?: string | null }[];
  gst_number?: string | null;
  gst_address?: string | null;
  state_code?: string | null;
  state_name?: string | null;
  account_holder_name?: string | null;
  bank_name?: string | null;
  account_number?: string | null;
  ifsc_code?: string | null;
  account_type?: string | null;
  bank_branch?: string | null;
  updated_at?: string | null;
};

export type ProfessionalProfileResponse = {
  status: string;
  message?: string;
  professional: {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    status: string;
    active: boolean;
  };
  profile: ProfessionalOwnerProfile | null;
  documents: ApplicationDocument[];
  eligibility: {
    publicly_visible: boolean;
    booking_eligible: boolean;
    booking_block_reason?: string | null;
    preview_label?: string | null;
    preview_detail?: string | null;
  };
};

export type ProfessionalProfilePreview = {
  status: string;
  expert: ApiExpert;
  publicly_visible: boolean;
  booking_enabled: boolean;
  booking_block_reason?: string | null;
  preview_banner?: { label: string; detail: string } | null;
};

export type ProfessionalProfileUpdate = {
  name: string;
  email: string;
  phone?: string;
  specialization?: string;
  experience?: string;
  startingPrice?: string;
  address?: string;
  education?: string;
  comments?: string;
  bio?: string;
  gst_number?: string;
  gst_address?: string;
  state_code?: string;
  state_name?: string;
  account_holder_name?: string;
  bank_name?: string;
  account_number?: string;
  ifsc_code?: string;
  account_type?: string;
  bank_branch?: string;
  photo?: PickedUpload | null;
  gallery?: PickedUpload[];
  deleted_images?: string[];
  qualificationDocument?: PickedUpload | null;
  idProofDocument?: PickedUpload | null;
  gst_certificate?: PickedUpload | null;
  bank_document?: PickedUpload | null;
};

async function professionalJson<T>(path: string): Promise<ApiResult<T>> {
  return apiRequest<T>({ method: 'GET', path, authRole: 'professional' });
}

export async function fetchProfessionalOwnerProfile(): Promise<ApiResult<ProfessionalProfileResponse>> {
  return professionalJson('/professional/profile');
}

export async function fetchProfessionalProfilePreview(): Promise<ApiResult<ProfessionalProfilePreview>> {
  return professionalJson('/professional/profile/preview');
}

export async function updateProfessionalOwnerProfile(
  input: ProfessionalProfileUpdate,
  onProgress?: (ratio: number) => void,
): Promise<ApiResult<ProfessionalProfileResponse>> {
  const form = new FormData();
  const fields: (keyof ProfessionalProfileUpdate)[] = [
    'name',
    'email',
    'phone',
    'specialization',
    'experience',
    'startingPrice',
    'address',
    'education',
    'comments',
    'bio',
    'gst_number',
    'gst_address',
    'state_code',
    'state_name',
    'account_holder_name',
    'bank_name',
    'account_number',
    'ifsc_code',
    'account_type',
    'bank_branch',
  ];
  for (const field of fields) {
    const value = input[field];
    if (typeof value === 'string') form.append(field, value);
  }
  if (input.deleted_images?.length) {
    form.append('deleted_images', JSON.stringify(input.deleted_images));
  }
  appendUpload(form, 'photo', input.photo);
  input.gallery?.forEach((file) => appendUpload(form, 'gallery[]', file));
  appendUpload(form, 'qualificationDocument', input.qualificationDocument);
  appendUpload(form, 'idProofDocument', input.idProofDocument);
  appendUpload(form, 'gst_certificate', input.gst_certificate);
  appendUpload(form, 'bank_document', input.bank_document);

  return apiMultipartRequest({
    path: '/professional/profile',
    form,
    authRole: 'professional',
    onProgress,
  });
}

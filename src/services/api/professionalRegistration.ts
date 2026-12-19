import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { buildVersionedApiUrl } from '@/constants/config';
import { setActiveAuthRole } from '@/services/api/activeRoleStorage';
import { apiMultipartRequest, apiRequest } from '@/services/api/client';
import { getProfessionalAuthToken, setProfessionalAuthToken } from '@/services/api/professionalTokenStorage';
import type { ApiResult } from '@/services/api/types';
import { appendUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import type { ProfessionalSetupDraft } from '@/features/professional/setup/schema';

export type RegisterOptions = {
  status: string;
  expert_categories: { id: number; name: string; slug: string }[];
  experience_options: string[];
  cities: string[];
  gst_states: { code: string; name: string }[];
};

export type ConsultationOffering = { id: number; name: string; slug: string };

export type ApplicationDocument = {
  kind: string;
  index?: number;
  label: string;
  present: boolean;
  file_name: string | null;
  mime: string | null;
};

export type ProfessionalApplication = {
  application_status: string;
  active: boolean;
  rejection_reason?: string | null;
  name: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  specialization?: string | null;
  display_title?: string | null;
  expert_category_id?: number | null;
  consultation_service_id?: number | null;
  experience?: string | null;
  address?: string | null;
  education?: string | null;
  education2?: string | null;
  comments?: string | null;
  gst_number?: string | null;
  gst_address?: string | null;
  state_code?: string | null;
  state_name?: string | null;
  has_gst?: boolean;
};

function deviceName(): string {
  return `YuktiOne Professional (${Platform.OS})`;
}

export async function fetchProfessionalRegisterOptions(): Promise<ApiResult<RegisterOptions>> {
  return apiRequest({
    method: 'GET',
    path: '/professional/auth/register/options',
    auth: false,
  });
}

export async function fetchConsultationOfferings(
  categoryId: string,
): Promise<ApiResult<{ status: string; services: ConsultationOffering[] }>> {
  return apiRequest({
    method: 'GET',
    path: `/professional/auth/register/consultation-offerings?category_id=${encodeURIComponent(categoryId)}`,
    auth: false,
  });
}

function appendDraft(form: FormData, values: ProfessionalSetupDraft): void {
  form.append('first_name', values.first_name.trim());
  form.append('last_name', values.last_name.trim());
  form.append('email', values.email.trim());
  form.append('phone', values.phone.trim());
  form.append('password', values.password);
  form.append('password_confirmation', values.password_confirmation);
  form.append('expert_category_id', values.expert_category_id);
  form.append('consultation_service_id', values.consultation_service_id);
  if (values.display_title.trim()) form.append('display_title', values.display_title.trim());
  form.append('experience', values.experience);
  form.append('address', values.address);
  form.append('education', values.education.trim());
  if (values.education2.trim()) form.append('education2', values.education2.trim());
  if (values.comments.trim()) form.append('comments', values.comments.trim());
  form.append('device_name', deviceName());
  appendUpload(form, 'qualification_document', values.qualification_document);
  appendUpload(form, 'id_proof_document', values.id_proof_document);
  appendUpload(form, 'profile_photo', values.profile_photo);
  values.gallery.forEach((file) => appendUpload(form, 'gallery[]', file));
  if (values.has_gst) {
    form.append('gst_number', values.gst_number.trim());
    form.append('gst_address', values.gst_address.trim());
    form.append('state_code', values.state_code);
    form.append('state_name', values.state_name);
    appendUpload(form, 'gst_certificate', values.gst_certificate);
  }
}

export async function submitProfessionalRegistration(
  values: ProfessionalSetupDraft,
  onProgress?: (ratio: number) => void,
): Promise<
  ApiResult<{
    status: string;
    message: string;
    application_status: string;
    token: string;
    professional: { id: number; email: string; status: string };
  }>
> {
  const form = new FormData();
  appendDraft(form, values);
  const result = await apiMultipartRequest<{
    status: string;
    message: string;
    application_status: string;
    token: string;
    professional: { id: number; email: string; status: string };
  }>({
    path: '/professional/auth/register',
    form,
    auth: false,
    onProgress,
  });

  if (result.ok && result.data.token) {
    await setProfessionalAuthToken(result.data.token);
    await setActiveAuthRole('professional');
  }
  return result;
}

export async function fetchProfessionalApplication(): Promise<
  ApiResult<{
    status: string;
    application: ProfessionalApplication;
    documents: ApplicationDocument[];
  }>
> {
  return apiRequest({
    method: 'GET',
    path: '/professional/application',
    authRole: 'professional',
  });
}

export async function resubmitProfessionalApplication(
  input: {
    name?: string;
    phone?: string;
    specialization?: string;
    display_title?: string;
    expert_category_id?: string;
    consultation_service_id?: string;
    experience?: string;
    address?: string;
    education?: string;
    education2?: string;
    comments?: string;
    gst_number?: string;
    gst_address?: string;
    state_code?: string;
    state_name?: string;
    qualification_document?: PickedUpload | null;
    id_proof_document?: PickedUpload | null;
    profile_photo?: PickedUpload | null;
    gallery?: PickedUpload[];
    gst_certificate?: PickedUpload | null;
  },
  onProgress?: (ratio: number) => void,
): Promise<ApiResult<{ status: string; message: string; application_status: string }>> {
  const form = new FormData();
  const textFields: Array<keyof typeof input> = [
    'name',
    'phone',
    'specialization',
    'display_title',
    'expert_category_id',
    'consultation_service_id',
    'experience',
    'address',
    'education',
    'education2',
    'comments',
    'gst_number',
    'gst_address',
    'state_code',
    'state_name',
  ];
  for (const field of textFields) {
    const value = input[field];
    if (typeof value === 'string' && value.trim()) {
      form.append(field, value.trim());
    }
  }
  appendUpload(form, 'qualification_document', input.qualification_document);
  appendUpload(form, 'id_proof_document', input.id_proof_document);
  appendUpload(form, 'profile_photo', input.profile_photo);
  appendUpload(form, 'gst_certificate', input.gst_certificate);
  input.gallery?.forEach((file) => appendUpload(form, 'gallery[]', file));

  return apiMultipartRequest({
    path: '/professional/application/resubmit',
    form,
    authRole: 'professional',
    onProgress,
  });
}

export async function downloadProfessionalDocument(document: ApplicationDocument): Promise<void> {
  const token = await getProfessionalAuthToken();
  if (!token) {
    throw new Error('Sign in required to view this document.');
  }
  const path =
    document.kind === 'gallery'
      ? `/professional/documents/gallery/${document.index ?? 0}`
      : `/professional/documents/${document.kind}`;
  const dir = new Directory(Paths.cache, 'professional-documents');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const fileName = (document.file_name || `${document.kind}.bin`).replace(/[^\w.\-]+/g, '_');
  const destination = new File(dir, fileName);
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

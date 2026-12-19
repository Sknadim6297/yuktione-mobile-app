import { z } from 'zod';

import {
  CITY_OPTIONS,
  EXPERIENCE_OPTIONS,
  GST_STATE_OPTIONS,
} from '@/features/professional/constants';
import type { PickedUpload } from '@/features/professional/setup/uploads';

const experienceValueList = EXPERIENCE_OPTIONS.map((option) => option.value);
const cityValueList = [...CITY_OPTIONS];
const gstStateCodes = GST_STATE_OPTIONS.map((option) => option.code);

const uploadSchema = z.object({
  uri: z.string().min(1),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().optional(),
});

/** Mirrors ProfessionalRegistrationService website validation. */
export const basicDetailsSchema = z
  .object({
    first_name: z.string().trim().min(1, 'First name is required.').max(255),
    last_name: z.string().trim().min(1, 'Last name is required.').max(255),
    email: z.string().trim().email('Please enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .min(1, 'Phone is required.')
      .max(20, 'Phone cannot exceed 20 characters.'),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
    password_confirmation: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'Password confirmation does not match.',
    path: ['password_confirmation'],
  });

export const professionalDetailsSchema = z.object({
  expert_category_id: z.string().min(1, 'Select a category.'),
  consultation_service_id: z.string().min(1, 'Select a professional type.'),
  display_title: z.string().trim().max(255).optional().or(z.literal('')),
  experience: z
    .string()
    .min(1, 'Please select your professional experience.')
    .refine((value) => experienceValueList.includes(value as (typeof EXPERIENCE_OPTIONS)[number]['value']), {
      message: 'Please select your professional experience.',
    }),
  address: z
    .string()
    .min(1, 'Please select your city.')
    .refine((value) => cityValueList.includes(value as (typeof CITY_OPTIONS)[number]), {
      message: 'Please select your city.',
    }),
  education: z
    .string()
    .trim()
    .min(1, 'Education or qualification is required.')
    .max(255),
  education2: z.string().trim().max(255).optional().or(z.literal('')),
  comments: z.string().optional().or(z.literal('')),
});

export const documentsSchema = z
  .object({
    qualification_document: uploadSchema.nullable(),
    id_proof_document: uploadSchema.nullable(),
    profile_photo: uploadSchema.nullable(),
    gallery: z.array(uploadSchema),
    has_gst: z.boolean(),
    gst_number: z.string().trim().max(15),
    gst_address: z.string().trim().max(1000),
    state_code: z.string().trim(),
    state_name: z.string().trim(),
    gst_certificate: uploadSchema.nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.qualification_document) {
      ctx.addIssue({
        code: 'custom',
        path: ['qualification_document'],
        message: 'Qualification document is required.',
      });
    }
    if (!data.id_proof_document) {
      ctx.addIssue({
        code: 'custom',
        path: ['id_proof_document'],
        message: 'ID proof document (Aadhaar Card or PAN Card) is required.',
      });
    }
    if (!data.has_gst) return;
    if (!data.gst_number) {
      ctx.addIssue({ code: 'custom', path: ['gst_number'], message: 'GST number is required.' });
    }
    if (!data.gst_address) {
      ctx.addIssue({
        code: 'custom',
        path: ['gst_address'],
        message: 'GST registered address is required.',
      });
    }
    if (!data.state_code || !gstStateCodes.includes(data.state_code as (typeof gstStateCodes)[number])) {
      ctx.addIssue({ code: 'custom', path: ['state_code'], message: 'Select a GST state.' });
    }
    if (!data.state_name) {
      ctx.addIssue({ code: 'custom', path: ['state_name'], message: 'GST state name is required.' });
    }
    if (!data.gst_certificate) {
      ctx.addIssue({
        code: 'custom',
        path: ['gst_certificate'],
        message: 'GST certificate is required.',
      });
    }
  });

export const professionalSetupSchema = basicDetailsSchema
  .and(professionalDetailsSchema)
  .and(documentsSchema);

export type ProfessionalSetupDraft = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
  expert_category_id: string;
  consultation_service_id: string;
  consultation_service_name: string;
  display_title: string;
  experience: string;
  address: string;
  education: string;
  education2: string;
  comments: string;
  qualification_document: PickedUpload | null;
  id_proof_document: PickedUpload | null;
  profile_photo: PickedUpload | null;
  gallery: PickedUpload[];
  has_gst: boolean;
  gst_number: string;
  gst_address: string;
  state_code: string;
  state_name: string;
  gst_certificate: PickedUpload | null;
};

export const emptySetupValues: ProfessionalSetupDraft = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  password: '',
  password_confirmation: '',
  expert_category_id: '',
  consultation_service_id: '',
  consultation_service_name: '',
  display_title: '',
  experience: '',
  address: '',
  education: '',
  education2: '',
  comments: '',
  qualification_document: null,
  id_proof_document: null,
  profile_photo: null,
  gallery: [],
  has_gst: false,
  gst_number: '',
  gst_address: '',
  state_code: '',
  state_name: '',
  gst_certificate: null,
};

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const registerEmailSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export const otpSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
});

export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !result[key]) {
      result[key] = issue.message;
    }
  }
  return result;
}

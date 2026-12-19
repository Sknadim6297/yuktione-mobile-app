/**
 * Options mirrored from the Laravel professional registration views/controllers.
 */

export const EXPERIENCE_OPTIONS = [
  { label: '0–2 years', value: '0-2' },
  { label: '2–4 years', value: '2-4' },
  { label: '4–6 years', value: '4-6' },
  { label: '6–8 years', value: '6-8' },
  { label: '8–10 years', value: '8-10' },
  { label: '10+ years', value: '10+' },
] as const;

export const CITY_OPTIONS = [
  'Mumbai',
  'Kolkata',
  'Delhi',
  'Bangalore',
  'Chennai',
  'Hyderabad',
  'Pune',
  'Ahmedabad',
  'Surat',
  'Jaipur',
] as const;

export const GST_STATE_OPTIONS = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '25', name: 'Daman and Diu' },
  { code: '26', name: 'Dadra and Nagar Haveli' },
  { code: '27', name: 'Maharashtra' },
  { code: '28', name: 'Andhra Pradesh' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh (New)' },
  { code: '38', name: 'Ladakh' },
] as const;

export const SETUP_STEPS = [
  'Your details',
  'Professional details',
  'Documents',
  'Review & Submit',
] as const;

export const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/bmp',
  'image/gif',
  'image/tiff',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
] as const;

export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/bmp',
  'image/gif',
  'image/tiff',
  'image/webp',
] as const;

export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export const PROFESSIONAL_JOIN_BENEFITS = [
  {
    icon: 'people-outline' as const,
    title: 'Reach the right clients',
    description: 'Connect with people seeking trusted professional guidance on YuktiOne.',
  },
  {
    icon: 'calendar-outline' as const,
    title: 'Manage your schedule',
    description: 'Set availability, accept bookings, and keep sessions organized.',
  },
  {
    icon: 'wallet-outline' as const,
    title: 'Transparent earnings',
    description: 'Track sessions, invoices, and reports from one professional workspace.',
  },
] as const;

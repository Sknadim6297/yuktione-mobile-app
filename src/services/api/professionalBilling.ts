import { buildVersionedApiUrl, isApiConfigured } from '@/constants/config';
import { apiRequest } from '@/services/api/client';
import type { InvoicePdfResult } from '@/services/api/invoicePdf';
import { getProfessionalAuthToken } from '@/services/api/professionalTokenStorage';
import type { ApiResult } from '@/services/api/types';
import { Directory, File, Paths } from 'expo-file-system';

export type ConsultationInvoice = {
  id: number;
  invoice_type: 'consultation';
  professional_invoice_no: string;
  customer_invoice_no: string;
  customer_name?: string | null;
  service_name?: string | null;
  plan_type?: string | null;
  month?: string | null;
  amount: number;
  transaction_number?: string | null;
  paid_status?: string | null;
  payment_status?: string | null;
  captured: boolean;
  created_at?: string | null;
  created_label?: string | null;
  invoice_date?: string | null;
  customer_amount: number;
  base_amount_calc: number;
  customer_gst: number;
  platform_fee: number;
  platform_cgst: number;
  platform_sgst: number;
  total_platform_cut: number;
  professional_earning: number;
  margin_amount: number;
  net_amount: number;
};

export type ConsultationInvoiceDetails = ConsultationInvoice & {
  customer: {
    id?: number | null;
    name: string;
    email?: string | null;
    phone?: string | null;
  };
  booking_date?: string | null;
  time_slot?: string | null;
  session_type?: string | null;
  booking_status?: string | null;
  paid_date?: string | null;
  payment_id?: string | null;
  transaction_id?: string | null;
  payment_method?: string | null;
  base_amount_stored?: number | null;
  cgst_amount?: number | null;
  sgst_amount?: number | null;
  igst_amount?: number | null;
  can_download_professional_invoice: boolean;
  can_download_customer_invoice: boolean;
  can_change_payment: boolean;
  can_change_amounts: boolean;
};

export type AdditionalServiceInvoice = {
  id: number;
  invoice_type: 'additional_service';
  invoice_no: string;
  service_name?: string | null;
  booking_id: number;
  customer_name?: string | null;
  payment_status?: string | null;
  consulting_status?: string | null;
  invoice_available: boolean;
  base_price: number;
  cgst: number;
  sgst: number;
  igst: number;
  gst_total: number;
  total_price: number;
  earnings: {
    final_price: number | string | null;
    platform_commission: number;
    professional_final_amount: number;
    service_request_margin: number | string;
  };
  created_at?: string | null;
  created_label?: string | null;
};

export type SubscriptionPayment = {
  id: number;
  plan_name?: string | null;
  price: number;
  formatted_price: string;
  payment_status?: string | null;
  payment_id?: string | null;
  payment_method?: string | null;
  has_receipt: boolean;
  start_date?: string | null;
  end_date?: string | null;
  created_label?: string | null;
  invoice_available: boolean;
};

export type BillingFlags = {
  withdrawals_supported: boolean;
  payouts_supported: boolean;
  wallet_supported: boolean;
  settlement_supported: boolean;
  refer_and_earn_financial_settlement_enabled: boolean;
  professionals_can_change_payment_status: boolean;
  professionals_can_change_invoice_amounts: boolean;
};

export type ProfessionalEarningsResponse = {
  status: string;
  currency: string;
  dashboard: {
    amount: number;
    currency: string;
    current_month: number;
    previous_month: number;
    change_percent: number;
    has_previous_month: boolean;
  };
  margins: {
    main: number;
    service_request: number;
    negotiation_offset: number;
  };
  filters: { start_date?: string | null; end_date?: string | null };
  filtered: {
    captured_gross: number;
    dashboard_net: number;
    consultation: {
      count: number;
      gross: number;
      base: number;
      gst: number;
      platform_fee: number;
      platform_tax: number;
      deductions: number;
      net: number;
    };
    additional_services: {
      count: number;
      gross: number;
      gst: number;
      platform_commission: number;
      net: number;
    };
  };
  consultation_items: ConsultationInvoice[];
  additional_service_items: AdditionalServiceInvoice[];
  income_chart: { key: string; label: string; amount: number }[];
  flags: BillingFlags;
  supports_search: boolean;
  supports_pagination: boolean;
};

export type ProfessionalBillingResponse = {
  status: string;
  bookings: ConsultationInvoice[];
  additional_service_invoices: AdditionalServiceInvoice[];
  subscription_payments: SubscriptionPayment[];
  services: string[];
  margin_percentage: number | null;
  total_gross_amount: number;
  total_margin_deducted: number;
  total_net_amount: number;
  filters: {
    start_date?: string | null;
    end_date?: string | null;
    plan_type?: string | null;
    service?: string | null;
    payment_status?: string | null;
  };
  plan_types: string[];
  payment_statuses: string[];
  supports_search: boolean;
  supports_pagination: boolean;
  has_any_records: boolean;
  flags: BillingFlags;
};

const inFlight = new Map<string, Promise<InvoicePdfResult>>();

function queryString(query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
  });
  const suffix = params.toString();
  return suffix ? `?${suffix}` : '';
}

export function formatInr(amount: number | null | undefined): string {
  const value = Number(amount ?? 0);
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fetchProfessionalEarnings(query: { start_date?: string; end_date?: string } = {}) {
  return apiRequest<ProfessionalEarningsResponse>({
    method: 'GET',
    path: `/professional/earnings${queryString(query)}`,
    authRole: 'professional',
  });
}

export function fetchProfessionalBilling(
  query: {
    start_date?: string;
    end_date?: string;
    plan_type?: string;
    service?: string;
    payment_status?: string;
  } = {},
) {
  return apiRequest<ProfessionalBillingResponse>({
    method: 'GET',
    path: `/professional/billing${queryString(query)}`,
    authRole: 'professional',
  });
}

export function fetchProfessionalInvoice(id: number): Promise<ApiResult<{ status: string; invoice: ConsultationInvoiceDetails }>> {
  return apiRequest({
    method: 'GET',
    path: `/professional/billing/${id}`,
    authRole: 'professional',
  });
}

function invoiceDirectory(folder: string): Directory {
  const dir = new Directory(Paths.cache, folder);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

async function normalizeAndValidatePdf(file: File): Promise<void> {
  const bytes = await file.bytes();
  let start = 0;
  while (
    start < bytes.length &&
    (bytes[start] === 0x20 || bytes[start] === 0x09 || bytes[start] === 0x0d || bytes[start] === 0x0a)
  ) {
    start += 1;
  }
  const valid =
    start + 4 <= bytes.length &&
    bytes[start] === 0x25 &&
    bytes[start + 1] === 0x50 &&
    bytes[start + 2] === 0x44 &&
    bytes[start + 3] === 0x46;
  if (!valid) {
    try {
      file.delete();
    } catch {
      // ignore
    }
    throw new Error('The invoice file was empty or invalid.');
  }
  if (start > 0) {
    await file.write(bytes.subarray(start));
  }
}

async function downloadProfessionalPdf(path: string, fileName: string, folder: string): Promise<InvoicePdfResult> {
  const existing = inFlight.get(path);
  if (existing) return existing;

  const task = (async () => {
    if (!isApiConfigured()) {
      throw new Error('API base URL is not configured.');
    }
    const token = await getProfessionalAuthToken();
    if (!token) throw new Error('Sign in required to download this invoice.');

    const dir = invoiceDirectory(folder);
    const destination = new File(dir, fileName);
    let downloaded: File;
    try {
      downloaded = await File.downloadFileAsync(buildVersionedApiUrl(path), destination, {
        headers: {
          Accept: 'application/pdf',
          Authorization: `Bearer ${token}`,
        },
        idempotent: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not download invoice.';
      if (/401/.test(message)) throw new Error('Sign in required to download this invoice.');
      if (/403|404/.test(message)) throw new Error('Invoice not found on your account.');
      throw new Error(message || 'Could not download invoice.');
    }

    if (!downloaded.exists || (typeof downloaded.size === 'number' && downloaded.size < 64)) {
      try {
        downloaded.delete();
      } catch {
        // ignore
      }
      throw new Error('The invoice file was empty or incomplete.');
    }

    await normalizeAndValidatePdf(downloaded);
    return { uri: downloaded.uri, fileName, file: downloaded };
  })();

  inFlight.set(path, task);
  try {
    return await task;
  } finally {
    inFlight.delete(path);
  }
}

export function downloadProfessionalInvoicePdf(id: number, invoiceNo?: string | null) {
  const name = `${(invoiceNo ?? `TZPRO-${String(id).padStart(6, '0')}`).replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  return downloadProfessionalPdf(`/professional/billing/${id}/invoice`, name, 'professional-invoices');
}

export function downloadProfessionalCustomerInvoicePdf(id: number, invoiceNo?: string | null) {
  const name = `${(invoiceNo ?? `TZCUS-${String(id).padStart(6, '0')}`).replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  return downloadProfessionalPdf(`/professional/billing/${id}/customer-invoice`, name, 'professional-customer-invoices');
}

export function downloadProfessionalAdditionalServiceInvoicePdf(id: number, invoiceNo?: string | null) {
  const name = `${(invoiceNo ?? `INV-AS-${String(id).padStart(6, '0')}`).replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  return downloadProfessionalPdf(`/professional/additional-services/${id}/invoice/pdf`, name, 'professional-additional-service-invoices');
}

export async function saveInvoicePdf(file: InvoicePdfResult): Promise<string> {
  const dir = new Directory(Paths.document, 'yuktione-invoices');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const destination = new File(dir, file.fileName);
  const bytes = await file.file.bytes();
  await destination.write(bytes);
  return destination.uri;
}

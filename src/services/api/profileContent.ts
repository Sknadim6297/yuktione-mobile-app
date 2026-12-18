import { apiClient } from '@/services/api/client';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { ApiResult } from '@/services/api/types';

function messageFrom(result: ApiResult<unknown>): string {
  if (result.ok) return 'Unexpected response.';
  if (result.status === 0) return result.error.message ?? 'Network request failed.';
  return result.error.message ?? 'Request failed.';
}

export type BillingSummary = {
  total_paid: number;
  transaction_count: number;
  unique_services: number;
  professionals: number;
  currency: string;
};

export type BillingItem = {
  id: number;
  invoice_no: string;
  service_name: string | null;
  plan_type: string | null;
  session_type: string | null;
  amount: number | null;
  currency: string;
  payment_status: string | null;
  paid_status: string | null;
  status: string | null;
  created_at: string | null;
  created_label: string | null;
  professional: { id: number; name: string } | null;
  booking_date?: string | null;
  time_slot?: string | null;
  sub_service_name?: string | null;
};

export type BillingPage = {
  summary: BillingSummary;
  services: string[];
  items: BillingItem[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

export type SupportChatMessage = {
  id: number;
  body: string;
  from_customer: boolean;
  created_at: string | null;
  attachments: { id: number; name: string; type: string }[];
};

export type FaqItem = {
  id: number;
  category: string;
  question: string;
  answer: string;
};

export type LegalSection = {
  heading: string | null;
  paragraphs: string[];
};

export type LegalDocument = {
  slug: string;
  title: string;
  lead: string;
  sections: LegalSection[];
};

export async function fetchBilling(page = 1): Promise<BillingPage> {
  const result = await apiClient.get<BillingPage & { status: string }>(
    `/my/billing?page=${page}&per_page=20`,
  );
  if (!result.ok) throw new MySpaceRequestError(messageFrom(result), result.status);
  return {
    summary: result.data.summary,
    services: result.data.services ?? [],
    items: result.data.items ?? [],
    meta: result.data.meta,
  };
}

export async function fetchBillingItem(id: number): Promise<BillingItem> {
  const result = await apiClient.get<{ status: string; item: BillingItem }>(`/my/billing/${id}`);
  if (!result.ok) throw new MySpaceRequestError(messageFrom(result), result.status);
  return result.data.item;
}

export async function fetchSupportChat(): Promise<{ chat_id: number; messages: SupportChatMessage[] }> {
  const result = await apiClient.get<{
    status: string;
    chat_id: number;
    messages: SupportChatMessage[];
  }>('/my/support-chat');
  if (!result.ok) throw new MySpaceRequestError(messageFrom(result), result.status);
  return { chat_id: result.data.chat_id, messages: result.data.messages ?? [] };
}

export async function sendSupportChatMessage(message: string): Promise<SupportChatMessage> {
  const result = await apiClient.post<{ status: string; message: SupportChatMessage }>(
    '/my/support-chat',
    { message },
  );
  if (!result.ok) throw new MySpaceRequestError(messageFrom(result), result.status);
  return result.data.message;
}

export async function fetchFaq(params?: { search?: string; category?: string }): Promise<{
  items: FaqItem[];
  categories: string[];
}> {
  const query = new URLSearchParams();
  if (params?.search) query.set('search', params.search);
  if (params?.category) query.set('category', params.category);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const result = await apiClient.get<{ status: string; items: FaqItem[]; categories: string[] }>(
    `/content/faq${suffix}`,
    false,
  );
  if (!result.ok) throw new MySpaceRequestError(messageFrom(result), result.status);
  return { items: result.data.items ?? [], categories: result.data.categories ?? [] };
}

export async function fetchLegalDocument(kind: 'terms' | 'privacy'): Promise<LegalDocument> {
  const result = await apiClient.get<LegalDocument & { status: string }>(`/content/${kind}`, false);
  if (!result.ok) throw new MySpaceRequestError(messageFrom(result), result.status);
  return {
    slug: result.data.slug,
    title: result.data.title,
    lead: result.data.lead,
    sections: result.data.sections ?? [],
  };
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  verify: string;
}): Promise<string> {
  const result = await apiClient.post<{ status: string; message: string }>(
    '/content/contact',
    input,
    false,
  );
  if (!result.ok) throw new MySpaceRequestError(messageFrom(result), result.status);
  return result.data.message ?? 'Message sent.';
}

export function formatInr(amount: number | null | undefined, currency = 'INR'): string {
  if (amount == null || Number.isNaN(amount)) return '—';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(
      amount,
    );
  } catch {
    return `₹${amount.toFixed(2)}`;
  }
}

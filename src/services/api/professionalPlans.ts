import { apiMultipartRequest, apiRequest } from '@/services/api/client';
import { appendUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import type { ApiResult } from '@/services/api/types';

export type ProfessionalPlanCard = {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  formatted_price: string;
  lead_limit: number;
  features: string[];
  validity_days?: number | null;
  validity_label: string;
  order: number;
  action: 'upgrade' | 'renew' | 'choose';
  action_label: string;
};

export type ProfessionalPlanPurchase = {
  id: number;
  plan_id?: number | null;
  plan_name: string;
  price: number;
  formatted_price: string;
  features: string[];
  lead_limit: number;
  leads_used: number;
  remaining_leads: number;
  payment_status: string;
  status: string;
  status_label: string;
  payment_method?: string | null;
  payment_id?: string | null;
  has_receipt: boolean;
  start_date?: string | null;
  end_date?: string | null;
  validity_days?: number | null;
  created_label?: string | null;
  admin_notes?: string | null;
  is_active: boolean;
  is_expired: boolean;
};

export type PlanPaymentMethod = {
  id: 'razorpay' | 'manual';
  label: string;
  hint: string;
};

export type ProfessionalPlansResponse = {
  status: string;
  plans: ProfessionalPlanCard[];
  current_plan: ProfessionalPlanPurchase | null;
  has_expired_plan: boolean;
  pending_requests: ProfessionalPlanPurchase[];
  subscription_history: ProfessionalPlanPurchase[];
  payment_methods: PlanPaymentMethod[];
  tax: { gst_applied: boolean; note: string };
};

export type ProfessionalCurrentPlanResponse = {
  status: string;
  current_plan: ProfessionalPlanPurchase | null;
  pending_requests: ProfessionalPlanPurchase[];
  subscription_history: ProfessionalPlanPurchase[];
};

export type ProfessionalPlanDetailsResponse = {
  status: string;
  plan: ProfessionalPlanCard;
  payable: { amount: number; paise: number; currency: string; gst: number; formatted: string };
  payment_methods: PlanPaymentMethod[];
  current_plan: ProfessionalPlanPurchase | null;
};

export type ProfessionalPlanOrderResponse = {
  status: string;
  purchase: ProfessionalPlanPurchase;
  payable: { amount: number; paise: number; currency: string; gst: number; formatted: string };
  order: {
    id: string;
    amount: number;
    currency: string;
    key: string;
    name: string;
    description: string;
    prefill: { name: string; email: string; contact: string };
  };
};

export function fetchProfessionalPlans() {
  return apiRequest<ProfessionalPlansResponse>({
    method: 'GET',
    path: '/professional/plans',
    authRole: 'professional',
  });
}

export function fetchProfessionalCurrentPlan() {
  return apiRequest<ProfessionalCurrentPlanResponse>({
    method: 'GET',
    path: '/professional/plans/current',
    authRole: 'professional',
  });
}

export function fetchProfessionalPlan(id: number) {
  return apiRequest<ProfessionalPlanDetailsResponse>({
    method: 'GET',
    path: `/professional/plans/${id}`,
    authRole: 'professional',
  });
}

export function createProfessionalPlanOrder(id: number) {
  return apiRequest<ProfessionalPlanOrderResponse>({
    method: 'POST',
    path: `/professional/plans/${id}/orders`,
    authRole: 'professional',
  });
}

export function submitProfessionalManualPlan(id: number, screenshot?: PickedUpload | null) {
  const form = new FormData();
  if (screenshot) appendUpload(form, 'payment_screenshot', screenshot);
  return apiMultipartRequest<{ status: string; message?: string; purchase?: ProfessionalPlanPurchase }>({
    path: `/professional/plans/${id}/manual`,
    form,
    authRole: 'professional',
  });
}

export function verifyProfessionalPlanPayment(payload: {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
  purchase_id: number;
}) {
  return apiRequest<{
    status: string;
    message?: string;
    already_confirmed?: boolean;
    purchase?: ProfessionalPlanPurchase;
    current_plan?: ProfessionalPlanPurchase | null;
  }>({
    method: 'POST',
    path: '/professional/plans/verify',
    body: payload,
    authRole: 'professional',
  });
}

export function fetchProfessionalPlanPurchase(id: number): Promise<ApiResult<{ status: string; purchase: ProfessionalPlanPurchase }>> {
  return apiRequest({
    method: 'GET',
    path: `/professional/plans/purchases/${id}`,
    authRole: 'professional',
  });
}

export function markProfessionalPlanPurchaseFailed(id: number) {
  return apiRequest<{ status: string; purchase: ProfessionalPlanPurchase }>({
    method: 'POST',
    path: `/professional/plans/purchases/${id}/failed`,
    authRole: 'professional',
  });
}

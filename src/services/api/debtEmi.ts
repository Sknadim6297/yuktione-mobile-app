import { apiClient } from '@/services/api/client';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { ApiResult } from '@/services/api/types';

export type DebtEmiOptions = {
  open: boolean;
  login_required_to_save: boolean;
  tool_key: string;
  name: string;
  description: string;
  content_version: string;
  currency: string;
  currency_symbol: string;
  limits: {
    principal_min: number;
    rate_min: number;
    rate_max: number;
    tenure_years_min: number;
    tenure_years_max: number;
    extra_payment_min: number;
  };
  disclaimer: string;
};

export type DebtEmiInputs = {
  principal: number;
  annual_rate_percent: number;
  tenure_years: number;
  extra_payment: number;
};

export type DebtEmiResult = {
  tool_key: string;
  content_version: string;
  summary: string;
  emi: number;
  standard_interest: number;
  standard_total: number;
  standard_months: number;
  accelerated_interest: number;
  accelerated_months: number;
  accelerated_total: number;
  interest_saved: number;
  months_saved: number;
  breakdown: {
    principal: number;
    interest: number;
    principal_percent: number;
    interest_percent: number;
  };
};

export type DebtEmiHistoryItem = {
  id: number;
  title: string;
  is_draft: boolean;
  emi: number;
  principal: number;
  annual_rate_percent: number;
  tenure_years: number;
  interest_saved: number;
  months_saved: number;
  summary: string;
  updated_at: string | null;
};

function fail(result: ApiResult<unknown>): never {
  if (result.ok) throw new MySpaceRequestError('Unexpected response.', 0);
  const firstField = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : undefined;
  throw new MySpaceRequestError(firstField ?? result.error.message ?? 'Request failed.', result.status);
}

export async function fetchDebtEmiOptions(): Promise<DebtEmiOptions> {
  const result = await apiClient.get<DebtEmiOptions & { status: string }>('/pfm/debt-emi/options', false);
  if (!result.ok) fail(result);
  return result.data;
}

export async function calculateDebtEmi(input: DebtEmiInputs & { completion_key?: string }): Promise<{
  completion_key: string;
  inputs: DebtEmiInputs;
  result: DebtEmiResult;
}> {
  const result = await apiClient.post<{
    status: string;
    completion_key: string;
    inputs: DebtEmiInputs;
    result: DebtEmiResult;
  }>('/pfm/debt-emi/calculate', input, false);
  if (!result.ok) fail(result);
  return {
    completion_key: result.data.completion_key,
    inputs: result.data.inputs,
    result: result.data.result,
  };
}

export async function saveDebtEmi(input: DebtEmiInputs & { completion_key: string; as_draft?: boolean }): Promise<{
  created: boolean;
  id: number;
}> {
  const result = await apiClient.post<{
    status: string;
    created: boolean;
    calculation: { id: number };
  }>('/my/pfm/debt-emi/save', input);
  if (!result.ok) fail(result);
  return { created: result.data.created, id: result.data.calculation.id };
}

export async function fetchDebtEmiHistory(page = 1): Promise<{
  calculations: DebtEmiHistoryItem[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}> {
  const result = await apiClient.get<{
    status: string;
    calculations: DebtEmiHistoryItem[];
    meta: { current_page: number; last_page: number; per_page: number; total: number };
  }>(`/my/pfm/debt-emi/history?page=${page}`);
  if (!result.ok) fail(result);
  return { calculations: result.data.calculations, meta: result.data.meta };
}

export async function deleteDebtEmiCalculation(id: number): Promise<void> {
  const result = await apiClient.delete(`/my/pfm/debt-emi/calculations/${id}`);
  if (!result.ok) fail(result);
}

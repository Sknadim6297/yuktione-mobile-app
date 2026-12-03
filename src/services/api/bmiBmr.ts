import { apiClient } from '@/services/api/client';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { ApiResult } from '@/services/api/types';

export type BmiSexOption = { key: string; label: string };
export type BmiActivityOption = {
  key: string;
  label: string;
  description: string;
  factor: number;
};

export type BmiConnectTab = {
  key: string;
  label: string;
  cta: string;
  category: string | null;
  url: string;
};

export type BmiOptions = {
  open: boolean;
  formula_version: string;
  timezone: string;
  sex_options: BmiSexOption[];
  activities: BmiActivityOption[];
  height_units: string[];
  weight_units: string[];
  blurbs: { bmi: string; bmr: string; tdee: string };
  categories: { key: string; label: string }[];
  disclaimer: string;
  connect?: { tabs: BmiConnectTab[] };
};

export type BmiApiResult = {
  formula_version: string;
  inputs: {
    age: number;
    height_cm: number;
    weight_kg: number;
    sex: string;
    activity: string;
    activity_label: string | null;
    activity_factor: number | null;
    excluded_population: boolean;
    height_unit: string;
    weight_unit: string;
    display_inputs: Record<string, unknown>;
  };
  bmi: {
    display: number;
    exact?: number;
    is_adult?: boolean;
    category: { key: string; label: string } | null;
  };
  bmr: { eligible?: boolean; display: number | null };
  tdee: { eligible?: boolean; display: number | null };
  flags?: Record<string, boolean>;
  guidance?: Record<string, unknown>;
  blurbs?: { bmi: string; bmr: string; tdee: string };
};

export type BmiCalculationSummary = {
  id: number;
  completion_key: string;
  formula_version: string;
  age: number;
  height_cm: number;
  weight_kg: number;
  sex: string;
  activity: string;
  bmi_display: number;
  bmi_category_key: string | null;
  bmi_category_label: string | null;
  bmr_kcal: number | null;
  tdee_kcal: number | null;
  excluded_population: boolean;
  calculated_at: string | null;
};

export type BmiCalculationDetail = BmiCalculationSummary & {
  activity_factor: number;
  bmi_exact: number;
  display_inputs: Record<string, unknown>;
  result: Record<string, unknown>;
};

export type BmiSaveInput = {
  completion_key: string;
  age: number | string;
  height_unit: 'cm' | 'ft_in';
  weight_unit: 'kg' | 'lb';
  sex: string;
  activity: string;
  excluded_population?: boolean;
  height_cm?: string | number;
  height_ft?: string | number;
  height_in?: string | number;
  weight_kg?: string | number;
  weight_lb?: string | number;
  edit_calculation_id?: number;
};

function fail(result: ApiResult<unknown>): never {
  if (result.ok) throw new MySpaceRequestError('Unexpected response.', 0);
  const firstField = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : undefined;
  throw new MySpaceRequestError(firstField ?? result.error.message ?? 'Request failed.', result.status);
}

export async function fetchBmiOptions(): Promise<BmiOptions> {
  const result = await apiClient.get<BmiOptions & { status: string }>('/bmi-bmr/options', false);
  if (!result.ok) fail(result);
  return result.data;
}

export async function previewBmiCalculation(
  input: Omit<BmiSaveInput, 'completion_key'>,
): Promise<BmiApiResult> {
  const result = await apiClient.post<{ status: string; saved: boolean; result: BmiApiResult }>(
    '/bmi-bmr/preview',
    input,
    false,
  );
  if (!result.ok) fail(result);
  return result.data.result;
}

export async function saveBmiCalculation(input: BmiSaveInput): Promise<{
  created: boolean;
  calculation: BmiCalculationDetail;
}> {
  const result = await apiClient.post<{
    status: string;
    created: boolean;
    calculation: BmiCalculationDetail;
  }>('/my/bmi-bmr/save', input);
  if (!result.ok) fail(result);
  return { created: result.data.created, calculation: result.data.calculation };
}

export async function fetchBmiHistory(page = 1): Promise<{
  calculations: BmiCalculationSummary[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
  timezone: string;
}> {
  const result = await apiClient.get<{
    status: string;
    calculations: BmiCalculationSummary[];
    meta: { current_page: number; last_page: number; per_page: number; total: number };
    timezone: string;
  }>(`/my/bmi-bmr/history?page=${page}`);
  if (!result.ok) fail(result);
  return {
    calculations: result.data.calculations,
    meta: result.data.meta,
    timezone: result.data.timezone,
  };
}

export async function fetchBmiCalculation(id: number): Promise<BmiCalculationDetail> {
  const result = await apiClient.get<{ status: string; calculation: BmiCalculationDetail }>(
    `/my/bmi-bmr/calculations/${id}`,
  );
  if (!result.ok) fail(result);
  return result.data.calculation;
}

export async function deleteBmiCalculation(id: number): Promise<void> {
  const result = await apiClient.delete<{ status: string }>(`/my/bmi-bmr/calculations/${id}`);
  if (!result.ok) fail(result);
}

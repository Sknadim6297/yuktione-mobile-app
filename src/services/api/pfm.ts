import { apiClient } from '@/services/api/client';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { ApiResult } from '@/services/api/types';

export const WEBSITE_SLUGS = [
  'monthly-money-planner',
  'net-worth-calculator',
  'emergency-fund-calculator',
  'financial-goal-calculator',
  'debt-emi-calculator',
  'retirement-calculator',
  'inflation-calculator',
  'savings-investment-calculator',
] as const;

export const ROUTE_SLUGS = [
  'money-planner',
  'net-worth',
  'emergency-fund',
  'financial-goal',
  'debt-emi',
  'retirement',
  'inflation',
  'savings-investment',
] as const;

export type PfmWebsiteSlug = (typeof WEBSITE_SLUGS)[number];
export type PfmRouteSlug = (typeof ROUTE_SLUGS)[number];

const WEBSITE_TO_ROUTE: Record<PfmWebsiteSlug, PfmRouteSlug> = {
  'monthly-money-planner': 'money-planner',
  'net-worth-calculator': 'net-worth',
  'emergency-fund-calculator': 'emergency-fund',
  'financial-goal-calculator': 'financial-goal',
  'debt-emi-calculator': 'debt-emi',
  'retirement-calculator': 'retirement',
  'inflation-calculator': 'inflation',
  'savings-investment-calculator': 'savings-investment',
};

const ROUTE_TO_WEBSITE = Object.fromEntries(
  Object.entries(WEBSITE_TO_ROUTE).map(([website, route]) => [route, website]),
) as Record<PfmRouteSlug, PfmWebsiteSlug>;

/** Short route-style aliases used in deep links. */
const ID_ALIASES: Record<string, PfmWebsiteSlug> = {
  'money-planner': 'monthly-money-planner',
  'net-worth': 'net-worth-calculator',
  'emergency-fund': 'emergency-fund-calculator',
  'financial-goal': 'financial-goal-calculator',
  'debt-emi': 'debt-emi-calculator',
  retirement: 'retirement-calculator',
  inflation: 'inflation-calculator',
  'savings-investment': 'savings-investment-calculator',
};

export function websiteSlugToRouteSlug(websiteSlug: string): PfmRouteSlug | null {
  if ((WEBSITE_SLUGS as readonly string[]).includes(websiteSlug)) {
    return WEBSITE_TO_ROUTE[websiteSlug as PfmWebsiteSlug];
  }
  if ((ROUTE_SLUGS as readonly string[]).includes(websiteSlug)) {
    return websiteSlug as PfmRouteSlug;
  }
  const viaAlias = ID_ALIASES[websiteSlug];
  return viaAlias ? WEBSITE_TO_ROUTE[viaAlias] : null;
}

export function resolvePfmWebsiteSlug(id: string): PfmWebsiteSlug | null {
  if ((WEBSITE_SLUGS as readonly string[]).includes(id)) {
    return id as PfmWebsiteSlug;
  }
  if (id in ID_ALIASES) {
    return ID_ALIASES[id]!;
  }
  const route = websiteSlugToRouteSlug(id);
  if (route) {
    return ROUTE_TO_WEBSITE[route];
  }
  return null;
}

export function isPfmWebsiteSlug(id: string): boolean {
  return resolvePfmWebsiteSlug(id) !== null;
}

export type PfmOptions = {
  open: boolean;
  login_required_to_save: boolean;
  tool_key: string;
  route_slug?: string;
  name: string;
  description: string;
  content_version: string;
  currency: string;
  currency_symbol: string;
  disclaimer: string;
  fields?: Record<string, string>;
  goal_types?: Record<string, string>;
  investment_frequencies?: Record<string, string>;
  coverage_months_min?: number;
  coverage_months_max?: number;
  limits?: Record<string, number>;
};

export type PfmCalculateResponse = {
  completion_key: string;
  tool_key: string;
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
};

export type PfmHistoryItem = {
  id: number;
  tool_key?: string;
  title: string | null;
  is_draft: boolean;
  summary: string;
  updated_at: string | null;
  emi?: number;
  principal?: number;
  annual_rate_percent?: number;
  tenure_years?: number;
  interest_saved?: number;
  months_saved?: number;
};

export type PfmCalculationDetail = {
  id: number;
  tool_key?: string;
  completion_key: string;
  title: string | null;
  is_draft: boolean;
  summary?: string;
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string | null;
  updated_at: string | null;
};

export type PfmSaveInput = Record<string, unknown> & {
  completion_key: string;
  as_draft?: boolean;
};

function fail(result: ApiResult<unknown>): never {
  if (result.ok) throw new MySpaceRequestError('Unexpected response.', 0);
  const firstField = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : undefined;
  throw new MySpaceRequestError(firstField ?? result.error.message ?? 'Request failed.', result.status);
}

function publicBase(routeSlug: PfmRouteSlug): string {
  return routeSlug === 'debt-emi' ? '/pfm/debt-emi' : `/pfm/${routeSlug}`;
}

function myBase(routeSlug: PfmRouteSlug): string {
  return routeSlug === 'debt-emi' ? '/my/pfm/debt-emi' : `/my/pfm/${routeSlug}`;
}

export async function fetchPfmOptions(routeSlug: PfmRouteSlug): Promise<PfmOptions> {
  const result = await apiClient.get<PfmOptions & { status: string }>(
    `${publicBase(routeSlug)}/options`,
    false,
  );
  if (!result.ok) fail(result);
  return result.data;
}

export async function calculatePfm(
  routeSlug: PfmRouteSlug,
  body: Record<string, unknown>,
): Promise<PfmCalculateResponse> {
  const result = await apiClient.post<PfmCalculateResponse & { status: string }>(
    `${publicBase(routeSlug)}/calculate`,
    body,
    false,
  );
  if (!result.ok) fail(result);
  return result.data;
}

export async function savePfm(
  routeSlug: PfmRouteSlug,
  body: PfmSaveInput,
): Promise<{ created: boolean; calculation: PfmCalculationDetail }> {
  const result = await apiClient.post<{
    status: string;
    created: boolean;
    calculation: PfmCalculationDetail;
  }>(`${myBase(routeSlug)}/save`, body);
  if (!result.ok) fail(result);
  return { created: result.data.created, calculation: result.data.calculation };
}

export async function fetchPfmHistory(
  routeSlug: PfmRouteSlug,
  page = 1,
): Promise<{
  calculations: PfmHistoryItem[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
  tool_key?: string;
}> {
  const result = await apiClient.get<{
    status: string;
    calculations: PfmHistoryItem[];
    meta: { current_page: number; last_page: number; per_page: number; total: number };
    tool_key?: string;
  }>(`${myBase(routeSlug)}/history?page=${page}`);
  if (!result.ok) fail(result);
  return {
    calculations: result.data.calculations,
    meta: result.data.meta,
    tool_key: result.data.tool_key,
  };
}

export async function fetchPfmCalculation(
  routeSlug: PfmRouteSlug,
  id: number,
): Promise<PfmCalculationDetail> {
  const result = await apiClient.get<{ status: string; calculation: PfmCalculationDetail }>(
    `${myBase(routeSlug)}/calculations/${id}`,
  );
  if (!result.ok) fail(result);
  return result.data.calculation;
}

export async function deletePfmCalculation(routeSlug: PfmRouteSlug, id: number): Promise<void> {
  const result = await apiClient.delete<{ status: string }>(`${myBase(routeSlug)}/calculations/${id}`);
  if (!result.ok) fail(result);
}
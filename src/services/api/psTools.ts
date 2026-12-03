import { apiClient } from '@/services/api/client';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { ApiResult } from '@/services/api/types';

export const WEBSITE_SLUGS = [
  'parenting-stress-check',
  'child-routine-planner',
  'parent-child-conversation-guide',
  'daily-mindfulness-calm',
  'purpose-values-finder',
] as const;

export const ROUTE_SLUGS = [
  'stress-check',
  'routine-planner',
  'conversation-guide',
  'mindfulness',
  'values-finder',
] as const;

export type PsWebsiteSlug = (typeof WEBSITE_SLUGS)[number];
export type PsRouteSlug = (typeof ROUTE_SLUGS)[number];

const WEBSITE_TO_ROUTE: Record<PsWebsiteSlug, PsRouteSlug> = {
  'parenting-stress-check': 'stress-check',
  'child-routine-planner': 'routine-planner',
  'parent-child-conversation-guide': 'conversation-guide',
  'daily-mindfulness-calm': 'mindfulness',
  'purpose-values-finder': 'values-finder',
};

const ROUTE_TO_WEBSITE = Object.fromEntries(
  Object.entries(WEBSITE_TO_ROUTE).map(([website, route]) => [route, website]),
) as Record<PsRouteSlug, PsWebsiteSlug>;

const ID_ALIASES: Record<string, PsWebsiteSlug> = {
  'stress-check': 'parenting-stress-check',
  'routine-planner': 'child-routine-planner',
  'conversation-guide': 'parent-child-conversation-guide',
  mindfulness: 'daily-mindfulness-calm',
  'values-finder': 'purpose-values-finder',
};

export function websiteSlugToRouteSlug(websiteSlug: string): PsRouteSlug | null {
  if ((WEBSITE_SLUGS as readonly string[]).includes(websiteSlug)) {
    return WEBSITE_TO_ROUTE[websiteSlug as PsWebsiteSlug];
  }
  if ((ROUTE_SLUGS as readonly string[]).includes(websiteSlug)) {
    return websiteSlug as PsRouteSlug;
  }
  const viaAlias = ID_ALIASES[websiteSlug];
  return viaAlias ? WEBSITE_TO_ROUTE[viaAlias] : null;
}

export function resolvePsWebsiteSlug(id: string): PsWebsiteSlug | null {
  if ((WEBSITE_SLUGS as readonly string[]).includes(id)) {
    return id as PsWebsiteSlug;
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

export function isPsWebsiteSlug(id: string): boolean {
  return resolvePsWebsiteSlug(id) !== null;
}

export type PsStressQuestion = {
  id: number;
  question: string;
  area: string;
  reverse: boolean;
  scale: string;
};

export type PsOptionChoice = { value: string; label: string };

export type PsMindfulnessMedia = {
  type: 'video' | 'audio';
  path?: string;
  url: string;
};

export type PsMindfulnessPractice = {
  id: string;
  name: string;
  description: string;
  category: string;
  category_label?: string;
  icon?: string;
  durations: number[];
  purpose: string;
  steps: string[];
  media?: PsMindfulnessMedia | null;
  legacy_state?: string | null;
  legacy_practice?: string;
  is_new?: boolean;
};

export type PsValuePair = {
  q: number;
  a: string;
  b: string;
  prompt: string;
};

export type PsRoutineAgePreset = {
  label: string;
  min: number;
  max: number;
  study: number;
  play: number;
  screen: number;
  family: number;
  wake: string;
  bed: string;
  school_start: string;
  school_end: string;
};

export type PsOptionsBase = {
  open: boolean;
  login_required_to_save: boolean;
  tool_key: string;
  route_slug?: string;
  name: string;
  description: string;
  content_version: string;
  disclaimer: string;
};

export type PsStressOptions = PsOptionsBase & {
  stress_questions: PsStressQuestion[];
  scale: { min: number; max: number };
};

export type PsRoutineOptions = PsOptionsBase & {
  routine_age_presets: Record<string, PsRoutineAgePreset>;
  activity_suggestions: string[];
  planner_modes: string[];
  day_types: string[];
};

export type PsConversationOptions = PsOptionsBase & {
  situations: PsOptionChoice[];
  age_bands: PsOptionChoice[];
  goals: PsOptionChoice[];
};

export type PsMindfulnessOptions = PsOptionsBase & {
  mindfulness_catalogue: PsMindfulnessPractice[];
  mindfulness_categories: Record<string, string>;
  duration_labels: Record<string, string>;
};

export type PsValuesOptions = PsOptionsBase & {
  value_pairs: PsValuePair[];
};

export type PsOptions =
  | PsStressOptions
  | PsRoutineOptions
  | PsConversationOptions
  | PsMindfulnessOptions
  | PsValuesOptions;

export type PsCalculateResponse = {
  completion_key: string;
  tool_key: string;
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
};

export type PsHistoryItem = {
  id: number;
  tool_key?: string;
  title: string | null;
  is_draft: boolean;
  summary: string;
  updated_at: string | null;
  practice_id?: string;
  practice_name?: string;
  duration?: number;
  completion_status?: string;
  completed_seconds?: number;
  target_seconds?: number;
  /** Parenting Stress Check history sync fields */
  level?: string;
  score?: number | null;
  care_areas?: string[];
  pressure_areas?: Record<string, unknown>[];
  attention_areas?: Record<string, unknown>[];
};

export type PsSavedResult = {
  id: number;
  tool_key: string;
  completion_key: string;
  title: string | null;
  is_draft: boolean;
  summary: string;
  inputs: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string | null;
  updated_at: string | null;
};

export type PsSaveInput = Record<string, unknown> & {
  completion_key: string;
  as_draft?: boolean;
};

export type PsPlanAction = 'add' | 'update' | 'delete' | 'complete' | 'reopen';

export type PsUserPlan = {
  id: string;
  text: string;
  related_value: string;
  target_date: string | null;
  completed: boolean;
  completed_at: string | null;
};

function fail(result: ApiResult<unknown>): never {
  if (result.ok) throw new MySpaceRequestError('Unexpected response.', 0);
  const firstField = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : undefined;
  throw new MySpaceRequestError(firstField ?? result.error.message ?? 'Request failed.', result.status);
}

function publicBase(routeSlug: PsRouteSlug): string {
  return `/ps/${routeSlug}`;
}

function myBase(routeSlug: PsRouteSlug): string {
  return `/my/ps/${routeSlug}`;
}

export async function fetchPsOptions(routeSlug: PsRouteSlug): Promise<PsOptions> {
  const result = await apiClient.get<PsOptions & { status: string }>(`${publicBase(routeSlug)}/options`, false);
  if (!result.ok) fail(result);
  return result.data;
}

export async function calculatePs(
  routeSlug: PsRouteSlug,
  body: Record<string, unknown>,
): Promise<PsCalculateResponse> {
  const result = await apiClient.post<PsCalculateResponse & { status: string }>(
    `${publicBase(routeSlug)}/calculate`,
    body,
    false,
  );
  if (!result.ok) fail(result);
  return result.data;
}

export async function savePs(
  routeSlug: PsRouteSlug,
  body: PsSaveInput,
): Promise<{ created: boolean; saved_result: PsSavedResult }> {
  const result = await apiClient.post<{
    status: string;
    created: boolean;
    saved_result: PsSavedResult;
  }>(`${myBase(routeSlug)}/save`, body);
  if (!result.ok) fail(result);
  return { created: result.data.created, saved_result: result.data.saved_result };
}

export async function fetchPsHistory(
  routeSlug: PsRouteSlug,
  page = 1,
): Promise<{
  results: PsHistoryItem[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
  tool_key?: string;
}> {
  const result = await apiClient.get<{
    status: string;
    results: PsHistoryItem[];
    meta: { current_page: number; last_page: number; per_page: number; total: number };
    tool_key?: string;
  }>(`${myBase(routeSlug)}/history?page=${page}`);
  if (!result.ok) fail(result);
  return {
    results: result.data.results,
    meta: result.data.meta,
    tool_key: result.data.tool_key,
  };
}

export async function fetchPsResult(routeSlug: PsRouteSlug, id: number): Promise<PsSavedResult> {
  const result = await apiClient.get<{ status: string; saved_result: PsSavedResult }>(
    `${myBase(routeSlug)}/results/${id}`,
  );
  if (!result.ok) fail(result);
  return result.data.saved_result;
}

export async function deletePsResult(routeSlug: PsRouteSlug, id: number): Promise<void> {
  const result = await apiClient.delete<{ status: string }>(`${myBase(routeSlug)}/results/${id}`);
  if (!result.ok) fail(result);
}

export async function postMindfulnessSessionProgress(
  body: Record<string, unknown>,
): Promise<PsCalculateResponse> {
  const result = await apiClient.post<PsCalculateResponse & { status: string }>(
    '/my/ps/mindfulness/session-progress',
    body,
  );
  if (!result.ok) fail(result);
  return result.data;
}

export async function updateValuesFinderPlans(body: {
  result_id: number;
  plan_action?: PsPlanAction;
  plan_id?: string;
  plan_text?: string;
  related_value?: string;
  target_date?: string;
}): Promise<PsSavedResult> {
  const result = await apiClient.post<{ status: string; saved_result: PsSavedResult }>(
    '/my/ps/values-finder/plans',
    body,
  );
  if (!result.ok) fail(result);
  return result.data.saved_result;
}

/** Website updateSchedule parity — recalculates with edited blocks (guest OK). */
export async function updateRoutineSchedule(body: {
  completion_key?: string;
  inputs: Record<string, unknown>;
  blocks: unknown[];
}): Promise<PsCalculateResponse> {
  const result = await apiClient.post<PsCalculateResponse & { status: string }>(
    '/ps/routine-planner/update-schedule',
    body,
    false,
  );
  if (!result.ok) fail(result);
  return result.data;
}
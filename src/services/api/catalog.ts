import { apiClient } from '@/services/api/client';
import type { ApiResult } from '@/services/api/types';

export type ApiToolCategory = {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string | null;
  display_order: number;
};

export type ApiTool = {
  id: number;
  slug: string;
  name: string;
  description: string;
  icon?: string | null;
  /** Website tool illustration (absolute URL), null when the website has none. */
  image_url?: string | null;
  access_type: 'free' | 'paid' | string;
  status: string;
  status_label?: string;
  display_order: number;
  module_key?: string;
  is_implemented: boolean;
  can_launch_web: boolean;
  mobile_ready: boolean;
  mobile_message?: string | null;
  category?: { id: number; name: string; slug: string } | null;
  route_name?: string;
  /** False when the website /tools catalogue hides this tool (e.g. private routes). */
  in_website_catalogue?: boolean;
  /** Absolute website URL of the tool (may use the server's APP_URL host). */
  web_url?: string | null;
  /** Copy the website tool card shows. */
  card_description?: string;
  /** Description the website catalogue searches (name + this + category label). */
  catalogue_description?: string | null;
  /** Website /tools category key (mental-wellness, investments, …). */
  explore_category?: { slug: string; label: string } | null;
  /** All Categories / Explore hub key used by /categories/{slug}. */
  hub_category?: { slug: string; label?: string | null } | null;
  availability?: string;
  availability_state?: 'available' | 'pending' | string;
};

/** Category chip on the website /tools page (CategoryCatalog tools map). */
export type ApiExploreCategory = {
  slug: string;
  label: string;
  icon?: string | null;
};

/** Homepage "Explore by Need" card (services.show_on_homepage). */
export type ApiHomepageCategory = {
  slug: string;
  label: string;
  image_url?: string | null;
  blurb?: string | null;
};

export type ApiExpert = {
  id: number;
  name: string;
  specialization?: string | null;
  experience?: string | null;
  experience_key?: string | null;
  education?: string | null;
  bio?: string | null;
  starting_price?: number | null;
  currency?: string;
  rating?: number | null;
  review_count: number;
  photo_url?: string | null;
  services: string[];
  verified: boolean;
  status: string;
  active: boolean;
  session_rates?: ApiSessionRate[];
  /** Profile-only fields (GET /experts/{id}), as on the website profile page. */
  quote?: string | null;
  chips?: string[];
  qualifications?: { title: string; place: string }[];
  service_description?: string | null;
  lowest_session_price?: number | null;
  reviews?: ApiExpertReview[];
};

/** Bookable service-level plan (website "Select session plan"). */
export type ApiSessionRate = {
  id: number;
  session_type: string;
  num_sessions: number;
  rate_per_session: number;
  final_rate: number;
  duration: string;
  features?: string[];
};

export type ApiExpertReview = {
  id: number;
  rating: number;
  text: string | null;
  created_at: string | null;
};

export type ApiProgrammeEvent = {
  id: number;
  heading: string;
  mini_heading: string;
  short_description: string;
  date: string;
  time?: string | null;
  starting_fees?: number | null;
  currency: string;
  show_on_homepage: boolean;
  card_image?: string | null;
  card_image_url?: string | null;
  kind: 'website_event';
  enrolment_supported: boolean;
  progress_supported: boolean;
  mobile_note: string;
  professional?: { id: number; name: string } | null;
};

function messageFrom(result: ApiResult<unknown>): string {
  if (result.ok) return 'Unexpected response.';
  if (result.status === 0) {
    return result.error.message ?? 'Network request failed.';
  }
  return result.error.message ?? 'Request failed.';
}

export async function fetchToolCategories(): Promise<
  | { ok: true; categories: ApiToolCategory[] }
  | { ok: false; message: string }
> {
  const result = await apiClient.get<{ status: string; categories: ApiToolCategory[] }>(
    '/tool-categories',
    false,
    'v1',
  );
  if (!result.ok) return { ok: false, message: messageFrom(result) };
  return { ok: true, categories: result.data.categories ?? [] };
}

export async function fetchTools(params?: {
  q?: string;
  category?: string;
}): Promise<
  | { ok: true; tools: ApiTool[]; exploreCategories: ApiExploreCategory[] }
  | { ok: false; message: string; status: number }
> {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.category) search.set('category', params.category);
  const qs = search.toString();
  const result = await apiClient.get<{
    status: string;
    tools: ApiTool[];
    explore_categories?: ApiExploreCategory[];
  }>(`/tools${qs ? `?${qs}` : ''}`, false, 'v1');
  if (!result.ok) return { ok: false, message: messageFrom(result), status: result.status };
  return {
    ok: true,
    tools: result.data.tools ?? [],
    exploreCategories: result.data.explore_categories ?? [],
  };
}

export async function fetchTool(
  identifier: string | number,
): Promise<{ ok: true; tool: ApiTool } | { ok: false; message: string; status: number }> {
  const result = await apiClient.get<{ status: string; tool: ApiTool }>(
    `/tools/${identifier}`,
    false,
    'v1',
  );
  if (!result.ok) {
    return { ok: false, message: messageFrom(result), status: result.status };
  }
  return { ok: true, tool: result.data.tool };
}

/** Website "Explore by Need" category (ExploreCatalog::CATEGORIES). */
export type ApiExpertCategory = {
  slug: string;
  label: string;
  image_url?: string | null;
};

export type ApiExpertSpecializationCategory = {
  slug: string;
  label: string;
  count: number;
};

export type ApiExpertsMeta = {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export async function fetchExperts(params?: {
  q?: string;
  specialty?: string;
  /** ApiExpertCategory slug, filtered with the website's category rules. */
  category?: string;
  /** Exact profile-specialization slug from the website's live expert filters. */
  specialization?: string;
  featured?: boolean;
  limit?: number;
  page?: number;
}): Promise<
  | {
      ok: true;
      experts: ApiExpert[];
      categories: ApiExpertCategory[];
      homepageCategories: ApiHomepageCategory[];
      specializationCategories: ApiExpertSpecializationCategory[];
      /** Website experience filter buckets, key → label (e.g. "2-4" → "2–4 years"). */
      experienceBuckets: Record<string, string>;
      /** Filtered total and paging; null for `featured` requests. */
      meta: ApiExpertsMeta | null;
    }
  | { ok: false; message: string }
> {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.specialty) search.set('specialty', params.specialty);
  if (params?.category) search.set('category', params.category);
  if (params?.specialization) search.set('specialization', params.specialization);
  if (params?.featured) search.set('featured', '1');
  if (params?.limit) search.set('limit', String(params.limit));
  if (params?.page) search.set('page', String(params.page));
  const qs = search.toString();
  const result = await apiClient.get<{
    status: string;
    experts: ApiExpert[];
    categories?: ApiExpertCategory[];
    homepage_categories?: ApiHomepageCategory[];
    specialization_categories?: ApiExpertSpecializationCategory[];
    experience_buckets?: Record<string, string>;
    meta?: ApiExpertsMeta | null;
  }>(`/experts${qs ? `?${qs}` : ''}`, false, 'v1');
  if (!result.ok) return { ok: false, message: messageFrom(result) };
  return {
    ok: true,
    experts: result.data.experts ?? [],
    categories: result.data.categories ?? [],
    homepageCategories: result.data.homepage_categories ?? [],
    specializationCategories: result.data.specialization_categories ?? [],
    experienceBuckets: result.data.experience_buckets ?? {},
    meta: result.data.meta ?? null,
  };
}

export async function fetchExpert(
  id: number | string,
): Promise<{ ok: true; expert: ApiExpert } | { ok: false; message: string; status: number }> {
  const result = await apiClient.get<{ status: string; expert: ApiExpert }>(
    `/experts/${id}`,
    false,
    'v1',
  );
  if (!result.ok) {
    return { ok: false, message: messageFrom(result), status: result.status };
  }
  return { ok: true, expert: result.data.expert };
}

export async function fetchProgrammeEvents(params?: {
  homepage?: boolean;
  /** ApiExpertCategory slug, matched with the website's programme keywords. */
  category?: string;
}): Promise<
  | {
      ok: true;
      events: ApiProgrammeEvent[];
      dayBasedProgrammesAvailable: boolean;
    }
  | { ok: false; message: string }
> {
  const search = new URLSearchParams();
  if (params?.homepage) search.set('homepage', '1');
  if (params?.category) search.set('category', params.category);
  const qs = search.toString() ? `?${search.toString()}` : '';
  const result = await apiClient.get<{
    status: string;
    events: ApiProgrammeEvent[];
    day_based_programmes_available: boolean;
  }>(`/programme-events${qs}`, false, 'v1');
  if (!result.ok) return { ok: false, message: messageFrom(result) };
  return {
    ok: true,
    events: result.data.events ?? [],
    dayBasedProgrammesAvailable: Boolean(result.data.day_based_programmes_available),
  };
}

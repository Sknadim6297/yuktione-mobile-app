import { apiRequest } from '@/services/api/client';
import type { ApiResult } from '@/services/api/types';

export type ProfessionalReviewItem = {
  id: number;
  rating: number;
  review_text?: string | null;
  is_approved: boolean;
  visibility_label: string;
  created_at?: string | null;
  created_label?: string | null;
  customer: {
    id?: number | null;
    name: string;
    initial: string;
    profile_image_url?: string | null;
  };
  booking: null;
  service: null;
  actions: {
    can_reply: boolean;
    can_report: boolean;
    can_edit: boolean;
    can_delete: boolean;
    can_moderate: boolean;
  };
};

export type ReviewDistribution = {
  rating: number;
  count: number;
  percentage: number;
};

export type ProfessionalReviewsResponse = {
  status: string;
  reviews: ProfessionalReviewItem[];
  summary: {
    average_rating: number;
    average_rating_label: string;
    total_reviews: number;
    distribution: ReviewDistribution[];
  };
  public_summary: {
    average_rating: number | null;
    review_count: number;
  };
  has_any_reviews: boolean;
  supports_search: boolean;
  supports_sorting: boolean;
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

function queryString(query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
  });
  const suffix = params.toString();
  return suffix ? `?${suffix}` : '';
}

export function fetchProfessionalReviews(query: { rating?: string; start_date?: string; end_date?: string; page?: number } = {}) {
  return apiRequest<ProfessionalReviewsResponse>({
    method: 'GET',
    path: `/professional/reviews${queryString(query)}`,
    authRole: 'professional',
  });
}

export function fetchProfessionalReview(id: number): Promise<ApiResult<{ status: string; review: ProfessionalReviewItem }>> {
  return apiRequest({
    method: 'GET',
    path: `/professional/reviews/${id}`,
    authRole: 'professional',
  });
}

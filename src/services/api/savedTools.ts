import { apiClient } from '@/services/api/client';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { ApiResult } from '@/services/api/types';

export type SavedToolsTab = 'recent' | 'saved' | 'drafts';

export type SavedToolSource = 'pfm' | 'ps' | 'cit';

export type SavedToolItem = {
  id: number;
  source: SavedToolSource;
  tool_key: string;
  title: string;
  summary: string;
  category: string;
  is_draft: boolean;
  native_slug: string;
  native_supported: boolean;
  image_url?: string | null;
  updated_at?: string | null;
};

export type SavedToolsPage = {
  tab: SavedToolsTab;
  counts: Record<SavedToolsTab, number>;
  items: SavedToolItem[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

function messageFrom(result: ApiResult<unknown>): string {
  if (result.ok) return 'Unexpected response.';
  if (result.status === 0) {
    return result.error.message ?? 'Network request failed.';
  }
  return result.error.message ?? 'Request failed.';
}

export async function fetchSavedTools(params: {
  tab: SavedToolsTab;
  page?: number;
}): Promise<SavedToolsPage> {
  const page = params.page ?? 1;
  const result = await apiClient.get<{
    status: string;
    tab: SavedToolsTab;
    counts: Record<SavedToolsTab, number>;
    items: SavedToolItem[];
    meta: SavedToolsPage['meta'];
  }>(`/my/saved-tools?tab=${encodeURIComponent(params.tab)}&page=${page}`);

  if (!result.ok) {
    throw new MySpaceRequestError(messageFrom(result), result.status);
  }

  return {
    tab: result.data.tab,
    counts: result.data.counts,
    items: result.data.items ?? [],
    meta: result.data.meta,
  };
}

export async function deleteSavedTool(
  source: SavedToolSource,
  id: number,
): Promise<void> {
  const result = await apiClient.delete<{ status: string; deleted?: boolean }>(
    `/my/saved-tools/${source}/${id}`,
  );
  if (!result.ok) {
    throw new MySpaceRequestError(messageFrom(result), result.status);
  }
}

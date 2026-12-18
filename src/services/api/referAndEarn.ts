import { apiClient } from '@/services/api/client';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { ApiResult } from '@/services/api/types';

export type ReferFeature = {
  enabled: boolean;
  preview_enabled: boolean;
  before_launch: boolean;
  credit_redemption_enabled: boolean;
  financial_settlement_enabled: boolean;
  terms_accepted: boolean;
  disabled_reason?: string | null;
};

export type ReferCampaign = {
  version: number;
  friend_discount_paise: number;
  friend_discount_label: string;
  inviter_reward_paise: number;
  inviter_reward_label: string;
  reward_trigger: string;
  max_credit_per_payment_paise: number;
  monthly_reward_limit: number;
  credit_validity_months: number;
};

export type ReferInvite = {
  code: string;
  url: string | null;
  share_title: string;
  share_text: string;
  whatsapp_url: string | null;
  friend_discount_label: string;
};

export type ReferBalances = {
  available_paise: number;
  available_label: string;
  pending_paise: number;
  pending_label: string;
  earned_paise: number;
  used_paise: number;
  expired_paise: number;
};

export type ReferFriend = {
  id: number;
  name: string;
  initial: string;
  joined_at?: string | null;
  joined_label?: string | null;
  category?: string | null;
  progress: string[];
  reward_status?: string | null;
  status_label?: string | null;
  earned_paise?: number | null;
  earned_label?: string | null;
  pending_paise?: number;
  pending_label?: string | null;
};

export type ReferCreditItem = {
  id: number;
  kind: string;
  label: string;
  amount_paise: number;
  amount_label: string;
  is_credit: boolean;
  created_at?: string | null;
  created_label?: string | null;
};

export type ReferAndEarnPayload = {
  feature: ReferFeature;
  campaign: ReferCampaign | null;
  invite: ReferInvite | null;
  balances: ReferBalances | null;
  friends: ReferFriend[];
  credit_history: {
    items: ReferCreditItem[];
    meta: { has_more: boolean; next_page: number | null };
  };
};

export type ReferralPreview = {
  code: string;
  inviter: string;
  discount_label: string | null;
  campaign: {
    friend_discount_label: string;
    inviter_reward_label: string;
    before_launch: boolean;
  } | null;
  message?: string | null;
};

function messageFrom(result: ApiResult<unknown>): string {
  if (result.ok) return 'Unexpected response.';
  if (result.status === 0) return result.error.message ?? 'Network request failed.';
  return result.error.message ?? 'Request failed.';
}

export async function fetchReferAndEarn(): Promise<ReferAndEarnPayload> {
  const result = await apiClient.get<{
    status: string;
    feature: ReferFeature;
    campaign: ReferCampaign | null;
    invite: ReferInvite | null;
    balances: ReferBalances | null;
    friends: ReferFriend[];
    credit_history: ReferAndEarnPayload['credit_history'];
  }>('/my/refer-and-earn');

  if (!result.ok) {
    throw new MySpaceRequestError(messageFrom(result), result.status);
  }

  return {
    feature: result.data.feature,
    campaign: result.data.campaign,
    invite: result.data.invite,
    balances: result.data.balances,
    friends: result.data.friends ?? [],
    credit_history: result.data.credit_history ?? {
      items: [],
      meta: { has_more: false, next_page: null },
    },
  };
}

export async function fetchReferCreditHistory(page = 1): Promise<{
  items: ReferCreditItem[];
  meta: { has_more: boolean; next_page: number | null };
}> {
  const result = await apiClient.get<{
    status: string;
    items: ReferCreditItem[];
    meta: { has_more: boolean; next_page: number | null };
  }>(`/my/refer-and-earn/credit-history?credit_page=${page}`);

  if (!result.ok) {
    throw new MySpaceRequestError(messageFrom(result), result.status);
  }

  return {
    items: result.data.items ?? [],
    meta: result.data.meta ?? { has_more: false, next_page: null },
  };
}

export async function previewReferralCode(code: string): Promise<ReferralPreview> {
  const result = await apiClient.post<{
    status: string;
    code: string;
    inviter: string;
    discount_label: string | null;
    campaign: ReferralPreview['campaign'];
    message?: string | null;
  }>(
    '/referrals/preview',
    { code: code.trim().toUpperCase() },
    false,
    'v1',
  );

  if (!result.ok) {
    throw new MySpaceRequestError(messageFrom(result), result.status);
  }

  return {
    code: result.data.code,
    inviter: result.data.inviter,
    discount_label: result.data.discount_label,
    campaign: result.data.campaign,
    message: result.data.message,
  };
}

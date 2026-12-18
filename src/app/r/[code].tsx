import { useLocalSearchParams } from 'expo-router';

import { ReferralInviteScreen } from '@/features/referrals/ReferralInviteScreen';

export default function ReferralDeepLinkRoute() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === 'string' ? params.code : undefined;
  return <ReferralInviteScreen initialCode={code} />;
}

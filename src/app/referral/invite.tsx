import { useLocalSearchParams } from 'expo-router';

import { ReferralInviteScreen } from '@/features/referrals/ReferralInviteScreen';

export default function ReferralInviteRoute() {
  const params = useLocalSearchParams<{ code?: string }>();
  const code = typeof params.code === 'string' ? params.code : undefined;
  return <ReferralInviteScreen initialCode={code} />;
}

import { useLocalSearchParams } from 'expo-router';

import { AdditionalServiceDetailScreen } from '@/features/customer/phase23/AdditionalServicesScreen';

export default function AdditionalServiceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AdditionalServiceDetailScreen id={Number(id)} />;
}

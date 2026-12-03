import { useLocalSearchParams } from 'expo-router';

import { BookingDetailScreen } from '@/features/customer/phase23/BookingDetailScreen';

export default function BookingDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BookingDetailScreen id={Number(id)} />;
}

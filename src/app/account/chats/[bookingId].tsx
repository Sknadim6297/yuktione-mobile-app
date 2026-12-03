import { useLocalSearchParams } from 'expo-router';

import { BookingChatThreadScreen } from '@/features/customer/phase23/BookingChatScreen';

export default function BookingChatRoute() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  return <BookingChatThreadScreen bookingId={Number(bookingId)} />;
}

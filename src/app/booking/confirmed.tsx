import { Redirect } from 'expo-router';

/** Legacy local confirmation — retired. Live confirmation is part of /experts/book/[id]. */
export default function LegacyBookingConfirmedRedirect() {
  return <Redirect href="/(tabs)/bookings" />;
}
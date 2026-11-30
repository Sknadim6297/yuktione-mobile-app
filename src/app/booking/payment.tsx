import { Redirect } from 'expo-router';

/** Legacy local payment screen — retired. Live checkout lives in /experts/book/[id]. */
export default function LegacyBookingPaymentRedirect() {
  return <Redirect href="/(tabs)/experts" />;
}

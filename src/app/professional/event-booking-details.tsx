import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { fetchProfessionalEventBooking, type EventBookingItem } from '@/services/api/professionalEvents';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalEventBookingDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const bookingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<EventBookingItem | null>(null);

  const load = useCallback(async () => {
    if (!bookingId) {
      setError('Event booking not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchProfessionalEventBooking(bookingId);
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load this booking.');
        return;
      }
      setBooking(result.data.booking);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Booking details" subtitle="Participant and payment information" onBack={() => goBackProfessional('/professional/event-bookings')} />
        {loading && !booking ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !booking ? (
          <EmptyState title="Could not load booking" description={error} actionLabel="Try again" onAction={() => void load()} tone="alert" />
        ) : null}
        {booking ? (
          <View style={styles.card}>
            <Text style={styles.title}>{booking.event_name || 'Event booking'}</Text>
            <Text style={styles.badge}>{booking.booking_status}</Text>
            <Text style={styles.meta}>Attendee: {booking.customer.name || '—'}</Text>
            <Text style={styles.meta}>Email: {booking.customer.email || '—'}</Text>
            <Text style={styles.meta}>Phone: {booking.phone || booking.customer.phone || '—'}</Text>
            <Text style={styles.meta}>Event date: {booking.event_date || '—'}</Text>
            <Text style={styles.meta}>Type: {booking.event_type || '—'}</Text>
            <Text style={styles.meta}>Location: {booking.location || '—'}</Text>
            <Text style={styles.meta}>Attendees: {booking.persons ?? '—'}</Text>
            <Text style={styles.meta}>Booked: {booking.booked_at || '—'}</Text>
            <Text style={styles.meta}>Payment: {booking.payment_status || '—'}</Text>
            <Text style={styles.body}>Amount ₹{(booking.total_price ?? booking.price ?? 0).toFixed(2)}</Text>
            {booking.price != null && booking.total_price != null && booking.price !== booking.total_price ? (
              <Text style={styles.meta}>Base fee ₹{booking.price.toFixed(2)}</Text>
            ) : null}
            {booking.payment_failure_reason ? <Text style={styles.meta}>{booking.payment_failure_reason}</Text> : null}
            {booking.action_block_reason ? <Text style={styles.meta}>{booking.action_block_reason}</Text> : null}
            {booking.customer.email ? (
              <PrimaryButton label="Contact attendee" onPress={() => void Linking.openURL(`mailto:${booking.customer.email}`)} />
            ) : null}
            {booking.phone || booking.customer.phone ? (
              <PrimaryButton label="Call attendee" onPress={() => void Linking.openURL(`tel:${booking.phone || booking.customer.phone}`)} />
            ) : null}
            {booking.meet_link ? <PrimaryButton label="Open meeting" onPress={() => void Linking.openURL(booking.meet_link as string)} /> : null}
            {booking.event_id ? (
              <PrimaryButton
                label="View event"
                onPress={() => router.push({ pathname: '/professional/event-details', params: { id: String(booking.event_id) } })}
              />
            ) : null}
          </View>
        ) : null}
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 12, paddingBottom: 96 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  title: { fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

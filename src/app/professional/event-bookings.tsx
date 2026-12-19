import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  fetchProfessionalEventBookings,
  type EventBookingItem,
  type EventBookingsResponse,
} from '@/services/api/professionalEvents';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalEventBookingsScreen() {
  const params = useLocalSearchParams<{ eventId?: string }>();
  const eventId = params.eventId && /^\d+$/.test(params.eventId) ? Number(params.eventId) : undefined;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<EventBookingsResponse | null>(null);
  const [items, setItems] = useState<EventBookingItem[]>([]);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [eventType, setEventType] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'more' = 'initial', nextPage = 1) => {
      if (mode === 'refresh') setRefreshing(true);
      else if (mode === 'more') setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const session = await requireAcceptedProfessionalSession();
        if (!session.ok) {
          if (!session.redirected) setError(session.message);
          return;
        }
        const result = await fetchProfessionalEventBookings({
          search: search.trim(),
          search_date_from: fromDate.trim(),
          search_date_to: toDate.trim(),
          payment_status: paymentStatus,
          event_type: eventType,
          event_id: eventId,
          page: nextPage,
        });
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          setError(result.error.message ?? 'Could not load event bookings.');
          return;
        }
        setPayload(result.data);
        setPage(result.data.meta.current_page);
        setItems((current) => (mode === 'more' ? [...current, ...result.data.bookings] : result.data.bookings));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [eventId, eventType, fromDate, paymentStatus, search, toDate],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial', 1);
    }, [load]),
  );

  const paymentOptions = [
    { label: 'All payments', value: '' },
    ...((payload?.payment_statuses ?? []).map((status) => ({ label: status, value: status }))),
  ];
  const typeOptions = [
    { label: 'All types', value: '' },
    ...((payload?.event_types ?? []).map((type) => ({ label: type, value: type }))),
  ];

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh', 1)} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Event bookings" subtitle="Attendees, payment and reservations" onBack={() => goBackProfessional()} />
        <FormInput label="Search" value={search} onChangeText={setSearch} placeholder="Customer or event" />
        <FormInput label="Event date from" value={fromDate} onChangeText={setFromDate} placeholder="YYYY-MM-DD" />
        <FormInput label="Event date to" value={toDate} onChangeText={setToDate} placeholder="YYYY-MM-DD" />
        <OptionChips label="Payment" options={paymentOptions} value={paymentStatus} onChange={setPaymentStatus} />
        <OptionChips label="Event type" options={typeOptions} value={eventType} onChange={setEventType} />
        <PrimaryButton label="Apply filters" onPress={() => void load('initial', 1)} />

        {loading && items.length === 0 ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && items.length === 0 ? (
          <EmptyState title="Could not load bookings" description={error} actionLabel="Try again" onAction={() => void load('initial', 1)} tone="alert" />
        ) : null}
        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title={payload?.has_any_bookings ? 'No matching bookings' : 'No event bookings yet'}
            description={payload?.has_any_bookings ? 'Try adjusting your filters.' : 'Reservations for your events will appear here.'}
          />
        ) : null}

        {items.map((booking) => (
          <Pressable
            key={booking.id}
            style={styles.card}
            onPress={() => {
              void hapticSelection();
              router.push({ pathname: '/professional/event-booking-details', params: { id: String(booking.id) } });
            }}
          >
            <View style={styles.row}>
              <Text style={styles.title}>{booking.event_name || 'Event booking'}</Text>
              <Text style={styles.badge}>{booking.payment_status || 'pending'}</Text>
            </View>
            <Text style={styles.meta}>{booking.customer.name || 'Customer'}</Text>
            <Text style={styles.meta}>
              {booking.event_date || 'No date'} · {booking.persons ?? 0} attendee(s)
            </Text>
            <Text style={styles.body}>₹{(booking.total_price ?? 0).toFixed(2)}</Text>
          </Pressable>
        ))}

        {payload && page < payload.meta.last_page ? (
          <PrimaryButton label={loadingMore ? 'Loading…' : 'Load more'} onPress={() => void load('more', page + 1)} />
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
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

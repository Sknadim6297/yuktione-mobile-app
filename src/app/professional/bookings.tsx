import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  fetchProfessionalBookings,
  type ProfessionalBookingListItem,
  type ProfessionalBookingsResponse,
} from '@/services/api/professionalBookings';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

function formatPlan(value?: string | null) {
  return (value || 'Plan not specified').replace(/_/g, ' ');
}

export default function ProfessionalBookingsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalBookingsResponse | null>(null);
  const [items, setItems] = useState<ProfessionalBookingListItem[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [planType, setPlanType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<ProfessionalToastState>(null);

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
        const result = await fetchProfessionalBookings({
          search_name: search.trim(),
          status,
          plan_type: planType,
          search_date_from: fromDate.trim(),
          search_date_to: toDate.trim(),
          page: nextPage,
        });
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          setError(result.error.message ?? 'Could not load bookings.');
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
    [fromDate, planType, search, status, toDate],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial', 1);
    }, [load]),
  );

  const planOptions = [
    { label: 'All plans', value: '' },
    ...((payload?.plan_types ?? []).map((type) => ({ label: formatPlan(type), value: type }))),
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
        <AppHeader title="All Bookings" subtitle="Professional" showBack={false} />

        <FormInput label="Search bookings" value={search} onChangeText={setSearch} placeholder="Customer, service or remarks" />
        <OptionChips
          label="Status"
          options={[
            { label: 'All', value: '' },
            { label: 'Pending', value: 'pending' },
            { label: 'Completed', value: 'completed' },
          ]}
          value={status}
          onChange={setStatus}
        />
        <OptionChips label="Plan type" options={planOptions} value={planType} onChange={setPlanType} />
        <FormInput label="From date" value={fromDate} onChangeText={setFromDate} placeholder="YYYY-MM-DD" />
        <FormInput label="To date" value={toDate} onChangeText={setToDate} placeholder="YYYY-MM-DD" />
        <PrimaryButton label="Search" onPress={() => void load('initial', 1)} />

        {loading && items.length === 0 ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && items.length === 0 ? (
          <EmptyState title="Could not load bookings" description={error} actionLabel="Try again" onAction={() => void load('initial', 1)} tone="alert" />
        ) : null}

        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title={payload?.has_any_bookings ? 'No bookings found' : 'No bookings yet'}
            description={payload?.has_any_bookings ? 'Try adjusting your filters to find the bookings you are looking for.' : 'Your customer bookings will appear here.'}
          />
        ) : null}

        {items.map((booking) => (
          <Pressable
            key={booking.id}
            style={styles.card}
            onPress={() => {
              void hapticSelection();
              router.push({ pathname: '/professional/booking-details', params: { id: String(booking.id) } });
            }}
          >
            <View style={styles.row}>
              <Text style={styles.title}>{booking.customer_name || 'Customer'}</Text>
              <Text style={styles.badge}>{booking.status_label}</Text>
            </View>
            <Text style={styles.meta}>Booking #{booking.id}</Text>
            <Text style={styles.body}>{booking.service_name || 'Service not specified'}</Text>
            {booking.sub_service_name ? <Text style={styles.meta}>{booking.sub_service_name}</Text> : null}
            <Text style={styles.body}>{formatPlan(booking.plan_type)}</Text>
            <Text style={styles.meta}>
              {booking.next_session_date || booking.booking_date || 'Date not scheduled'}
              {booking.next_session_slot || booking.time_slot ? ` · ${booking.next_session_slot || booking.time_slot}` : ''}
            </Text>
            {booking.amount != null ? <Text style={styles.body}>₹{booking.amount.toFixed(2)}</Text> : null}
          </Pressable>
        ))}

        {payload && page < payload.meta.last_page ? (
          <PrimaryButton label={loadingMore ? 'Loading…' : 'Load more'} loading={loadingMore} onPress={() => void load('more', page + 1)} />
        ) : null}
      </Screen>
      <BottomNav />
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 12, paddingBottom: 96 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 16,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  body: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.ink },
});

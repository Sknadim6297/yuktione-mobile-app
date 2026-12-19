import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { resolveProfessionalMediaUrl } from '@/features/professional/dashboard/media';
import {
  fetchProfessionalEvents,
  type ProfessionalEventListItem,
  type ProfessionalEventsResponse,
} from '@/services/api/professionalEvents';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalEventsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalEventsResponse | null>(null);
  const [items, setItems] = useState<ProfessionalEventListItem[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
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
        const result = await fetchProfessionalEvents({
          search: search.trim(),
          status,
          from_date: fromDate.trim(),
          to_date: toDate.trim(),
          page: nextPage,
        });
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          setError(result.error.message ?? 'Could not load events.');
          return;
        }
        setPayload(result.data);
        setPage(result.data.meta.current_page);
        setItems((current) => (mode === 'more' ? [...current, ...result.data.events] : result.data.events));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [fromDate, search, status, toDate],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial', 1);
    }, [load]),
  );

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh', 1)} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="My Events" subtitle="Create, organize and manage your events" onBack={() => goBackProfessional()} />
        <PrimaryButton
          label="Create event"
          onPress={() => {
            void hapticSelection();
            router.push('/professional/event-form');
          }}
        />
        <PrimaryButton
          label="Event bookings"
          onPress={() => {
            void hapticSelection();
            router.push('/professional/event-bookings');
          }}
        />
        {payload ? (
          <View style={styles.stats}>
            <Text style={styles.meta}>All {payload.statistics.total}</Text>
            <Text style={styles.meta}>Pending {payload.statistics.pending}</Text>
            <Text style={styles.meta}>Approved {payload.statistics.approved}</Text>
            <Text style={styles.meta}>Rejected {payload.statistics.rejected}</Text>
          </View>
        ) : null}
        <FormInput label="Search" value={search} onChangeText={setSearch} placeholder="Name, type or description" />
        <OptionChips
          label="Status"
          options={[
            { label: 'All statuses', value: '' },
            { label: 'Pending', value: 'pending' },
            { label: 'Approved', value: 'approved' },
            { label: 'Rejected', value: 'rejected' },
          ]}
          value={status}
          onChange={setStatus}
        />
        <FormInput label="From date" value={fromDate} onChangeText={setFromDate} placeholder="YYYY-MM-DD" />
        <FormInput label="To date" value={toDate} onChangeText={setToDate} placeholder="YYYY-MM-DD" />
        <PrimaryButton label="Apply filters" onPress={() => void load('initial', 1)} />

        {loading && items.length === 0 ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && items.length === 0 ? (
          <EmptyState title="Could not load events" description={error} actionLabel="Try again" onAction={() => void load('initial', 1)} tone="alert" />
        ) : null}
        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title={payload?.has_any_events ? 'No events found' : 'No events yet'}
            description={payload?.has_any_events ? 'Try adjusting your filters.' : 'Create an event and add its details for admin review.'}
          />
        ) : null}

        {items.map((event) => {
          const image = resolveProfessionalMediaUrl(event.card_image_url);
          return (
            <Pressable
              key={event.id}
              style={styles.card}
              onPress={() => {
                void hapticSelection();
                router.push({ pathname: '/professional/event-details', params: { id: String(event.id) } });
              }}
            >
              {image ? <Image source={{ uri: image }} style={styles.image} contentFit="cover" /> : <View style={styles.image} />}
              <View style={styles.row}>
                <Text style={styles.title}>{event.heading}</Text>
                <Text style={styles.badge}>{event.status_label}</Text>
              </View>
              <Text style={styles.meta}>{event.mini_heading || 'Event'}</Text>
              <Text style={styles.body} numberOfLines={2}>
                {event.short_description}
              </Text>
              <Text style={styles.meta}>
                {event.date || 'No date'}
                {event.time ? ` · ${event.time}` : ''} · ₹{(event.starting_fees ?? 0).toFixed(2)}
              </Text>
              <Text style={styles.meta}>Bookings: {event.booking_count}</Text>
            </Pressable>
          );
        })}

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
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  image: { width: '100%', height: 140, borderRadius: 12, backgroundColor: brand.plumSoft },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

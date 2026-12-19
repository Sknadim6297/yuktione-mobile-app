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
import {
  fetchProfessionalReviews,
  type ProfessionalReviewItem,
  type ProfessionalReviewsResponse,
} from '@/services/api/professionalReviews';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

function Stars({ rating }: { rating: number }) {
  return (
    <Text style={styles.stars} accessibilityLabel={`${rating} out of 5 stars`}>
      {'★'.repeat(Math.max(0, Math.min(5, Math.round(rating))))}
      {'☆'.repeat(Math.max(0, 5 - Math.round(rating)))}
    </Text>
  );
}

export default function ProfessionalReviewsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalReviewsResponse | null>(null);
  const [items, setItems] = useState<ProfessionalReviewItem[]>([]);
  const [rating, setRating] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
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
        const result = await fetchProfessionalReviews({
          rating,
          start_date: startDate.trim(),
          end_date: endDate.trim(),
          page: nextPage,
        });
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          setError(result.error.message ?? 'Could not load reviews.');
          return;
        }
        setPayload(result.data);
        setPage(result.data.meta.current_page);
        setItems((current) => (mode === 'more' ? [...current, ...result.data.reviews] : result.data.reviews));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [endDate, rating, startDate],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial', 1);
    }, [load]),
  );

  const summary = payload?.summary;

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh', 1)} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Reviews and ratings" subtitle="Customer feedback for your consultations" onBack={() => goBackProfessional()} />
        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load reviews" description={error} actionLabel="Try again" onAction={() => void load('initial', 1)} tone="alert" />
        ) : null}
        {summary ? (
          <View style={styles.card}>
            <Text style={styles.meta}>Overall rating</Text>
            <Text style={styles.score}>{summary.average_rating_label}</Text>
            <Stars rating={summary.total_reviews > 0 ? summary.average_rating : 0} />
            <Text style={styles.meta}>
              {summary.total_reviews > 0 ? `Based on ${summary.total_reviews} review${summary.total_reviews === 1 ? '' : 's'}` : 'No ratings yet'}
            </Text>
            {payload?.public_summary ? (
              <Text style={styles.meta}>
                Customer profile:{' '}
                {payload.public_summary.average_rating != null
                  ? `${payload.public_summary.average_rating.toFixed(1)} from ${payload.public_summary.review_count} approved review${payload.public_summary.review_count === 1 ? '' : 's'}`
                  : 'No approved reviews yet'}
              </Text>
            ) : null}
            {summary.distribution.map((row) => (
              <View key={row.rating} style={styles.barRow}>
                <Text style={styles.barLabel}>{row.rating} star</Text>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${row.percentage}%` }]} />
                </View>
                <Text style={styles.barCount}>{row.count}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <OptionChips
          label="Rating"
          options={[
            { label: 'All ratings', value: '' },
            { label: '5 stars', value: '5' },
            { label: '4 stars', value: '4' },
            { label: '3 stars', value: '3' },
            { label: '2 stars', value: '2' },
            { label: '1 star', value: '1' },
          ]}
          value={rating}
          onChange={setRating}
        />
        <FormInput label="Date from" value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
        <FormInput label="Date to" value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" />
        <PrimaryButton label="Apply filters" onPress={() => void load('initial', 1)} />

        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title={payload?.has_any_reviews ? 'No matching reviews' : 'No reviews yet'}
            description={payload?.has_any_reviews ? 'Try adjusting your filters.' : 'Customer reviews will appear here once they are submitted.'}
          />
        ) : null}

        {items.map((review) => (
          <Pressable
            key={review.id}
            style={styles.card}
            onPress={() => {
              void hapticSelection();
              router.push({ pathname: '/professional/review-details', params: { id: String(review.id) } });
            }}
          >
            <View style={styles.row}>
              <View style={styles.avatar}>
                <Text style={styles.initial}>{review.customer.initial}</Text>
              </View>
              <View style={styles.copy}>
                <Text style={styles.title}>{review.customer.name}</Text>
                <Text style={styles.meta}>{review.created_label || ''}</Text>
              </View>
              <Text style={styles.badge}>{review.rating}.0</Text>
            </View>
            <Stars rating={review.rating} />
            {review.review_text ? <Text style={styles.body}>{review.review_text}</Text> : null}
            <Text style={styles.meta}>{review.visibility_label}</Text>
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
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: brand.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  copy: { flex: 1 },
  title: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  score: { fontFamily: customerFonts.semibold, fontSize: 36, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  stars: { fontFamily: customerFonts.regular, fontSize: 16, color: brand.plum, letterSpacing: 1 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 48, fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
  barTrack: { flex: 1, height: 6, borderRadius: 99, backgroundColor: brand.plumSoft, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 99, backgroundColor: brand.plum },
  barCount: { width: 24, textAlign: 'right', fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
});

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { fetchProfessionalReview, type ProfessionalReviewItem } from '@/services/api/professionalReviews';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalReviewDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const reviewId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<ProfessionalReviewItem | null>(null);

  const load = useCallback(async () => {
    if (!reviewId) {
      setError('Review not found.');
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
      const result = await fetchProfessionalReview(reviewId);
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load this review.');
        return;
      }
      setReview(result.data.review);
    } finally {
      setLoading(false);
    }
  }, [reviewId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Review details" subtitle="Read-only customer feedback" onBack={() => goBackProfessional('/professional/reviews')} />
        {loading && !review ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !review ? (
          <EmptyState title="Could not load review" description={error} actionLabel="Try again" onAction={() => void load()} tone="alert" />
        ) : null}
        {review ? (
          <View style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.initial}>{review.customer.initial}</Text>
            </View>
            <Text style={styles.title}>{review.customer.name}</Text>
            <Text style={styles.meta}>{review.created_label || review.created_at || ''}</Text>
            <Text style={styles.body}>{review.rating}.0 out of 5</Text>
            {review.review_text ? <Text style={styles.body}>{review.review_text}</Text> : null}
            <Text style={styles.meta}>{review.visibility_label}</Text>
            <Text style={styles.meta}>Customer profile images are not stored on website review records.</Text>
            <Text style={styles.meta}>Booking and service details are not linked to website reviews.</Text>
            <Text style={styles.meta}>Professionals cannot reply to, edit, delete or moderate customer reviews.</Text>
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
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: brand.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.plum },
  title: { fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

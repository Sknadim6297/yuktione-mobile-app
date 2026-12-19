import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { ExpertProfileDetailScreen } from '@/features/experts/ExpertProfileDetailScreen';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  fetchProfessionalProfilePreview,
  type ProfessionalProfilePreview,
} from '@/services/api/professionalProfile';
import { brand } from '@/theme';

export default function ProfessionalPublicProfileScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ProfessionalProfilePreview | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchProfessionalProfilePreview();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load your public profile preview.');
        return;
      }
      setPreview(result.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (preview?.expert) {
    return (
      <ExpertProfileDetailScreen
        id={String(preview.expert.id)}
        previewExpert={preview.expert}
        previewBanner={preview.preview_banner}
        bookingDisabled={!preview.booking_enabled}
        bookingDisabledReason={preview.booking_block_reason}
        hideShare={!preview.publicly_visible}
        onBack={() => goBackProfessional()}
      />
    );
  }

  return (
    <View style={styles.root}>
      <Screen padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Public profile preview" subtitle="Professional" showBack onBack={() => goBackProfessional()} />
        {loading ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error ? (
          <EmptyState
            title="Could not load public profile preview"
            description={error}
            actionLabel="Try again"
            onAction={() => void load()}
            tone="alert"
          />
        ) : null}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 12 },
});

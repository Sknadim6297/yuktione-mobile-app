import { router, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  deleteProfessionalRate,
  fetchProfessionalRates,
  type ProfessionalRate,
  type ProfessionalRatesResponse,
} from '@/services/api/professionalRates';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalRatesScreen() {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalRatesResponse | null>(null);
  const [filter, setFilter] = useState('all');
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'refresh') setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchProfessionalRates();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load your rates.');
        return;
      }
      setPayload(result.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const onDelete = (rate: ProfessionalRate) => {
    Alert.alert('Delete rate?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const result = await deleteProfessionalRate(rate.id);
            if (!result.ok) {
              setToast({ tone: 'error', message: result.error.message ?? 'Could not delete this rate.' });
              return;
            }
            void queryClient.invalidateQueries({ queryKey: ['v1', 'experts'] });
            setToast({ tone: 'success', message: result.data.message ?? 'Rate has been deleted successfully.' });
            await load('refresh');
          })();
        },
      },
    ]);
  };

  const sessionTypes = payload?.session_types ?? [];
  const rates = (payload?.rates ?? []).filter((rate) => filter === 'all' || rate.session_type === filter);

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Rates" subtitle="Professional" showBack onBack={() => goBackProfessional()} />

        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load rates" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {payload ? (
          <>
            {payload.eligibility.mapping_review ? (
              <InfoBanner tone="warning" title="Under review" message="Your consultation mapping is under review. Public booking stays unavailable until that review is complete." />
            ) : null}
            {!payload.eligibility.booking_eligible ? (
              <InfoBanner
                tone="warning"
                title="Booking eligibility"
                message={payload.eligibility.booking_block_reason ?? 'This profile cannot accept bookings until setup is complete.'}
              />
            ) : null}

            {payload.can_create ? (
              <PrimaryButton
                label="Add rates"
                onPress={() => {
                  void hapticSelection();
                  router.push('/professional/rate-form');
                }}
              />
            ) : (
              <InfoBanner tone="info" title="Service required" message="Create a service first before setting up rate packages." />
            )}

            <OptionChips
              label="Session type"
              options={[{ label: 'All', value: 'all' }, ...sessionTypes.map((type) => ({ label: type, value: type }))]}
              value={filter}
              onChange={setFilter}
            />

            {rates.length === 0 ? (
              <EmptyState
                title="No rates added yet"
                description="Add session plans so clients can see your pricing."
                actionLabel={payload.can_create ? 'Add rates' : undefined}
                onAction={payload.can_create ? () => router.push('/professional/rate-form') : undefined}
              />
            ) : (
              rates.map((rate) => (
                <View key={rate.id} style={styles.card}>
                  <Text style={styles.title}>{rate.session_type}</Text>
                  <Text style={styles.meta}>
                    {rate.sub_service_name ?? rate.service_name ?? 'Service'}
                    {rate.legacy_unlinked ? ' · Existing plan' : ''}
                  </Text>
                  <Text style={styles.body}>
                    {rate.num_sessions} session{rate.num_sessions === 1 ? '' : 's'} · ₹{rate.rate_per_session.toFixed(2)} each
                  </Text>
                  <Text style={styles.body}>Final rate: ₹{rate.final_rate.toFixed(2)}</Text>
                  {rate.features.length ? <Text style={styles.body}>{rate.features.join(', ')}</Text> : null}
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => {
                        void hapticSelection();
                        router.push({ pathname: '/professional/rate-form', params: { id: String(rate.id) } });
                      }}
                    >
                      <Text style={styles.link}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => onDelete(rate)}>
                      <Text style={styles.delete}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </>
        ) : null}
      </Screen>
      <BottomNav />
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 16, paddingBottom: 96 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  title: { fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  body: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.ink },
  actions: { flexDirection: 'row', gap: 18, marginTop: 4 },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  delete: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
});

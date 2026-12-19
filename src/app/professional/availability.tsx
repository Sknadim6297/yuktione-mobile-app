import { router, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  deleteProfessionalAvailability,
  fetchProfessionalManagedAvailability,
  type ProfessionalAvailability,
  type ProfessionalAvailabilityResponse,
} from '@/services/api/professionalRates';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

const DAY_LABELS: Record<string, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export default function ProfessionalAvailabilityScreen() {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalAvailabilityResponse | null>(null);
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
      const result = await fetchProfessionalManagedAvailability();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load your availability.');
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

  const onDelete = (row: ProfessionalAvailability) => {
    Alert.alert('Delete availability?', `Are you sure you want to delete availability for ${row.month_label}? This action cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const result = await deleteProfessionalAvailability(row.id);
            if (!result.ok) {
              setToast({ tone: 'error', message: result.error.message ?? 'Could not delete this availability.' });
              return;
            }
            void queryClient.invalidateQueries({ queryKey: ['v1', 'experts'] });
            void queryClient.invalidateQueries({ queryKey: ['availability'] });
            setToast({ tone: 'success', message: result.data.message ?? 'Availability deleted successfully' });
            await load('refresh');
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Availability" subtitle="Professional" showBack onBack={() => goBackProfessional()} />

        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load availability" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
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
            <InfoBanner
              tone="info"
              title="Booking calendar"
              message={`Slots are published in ${payload.timezone}. Session length and booked times stay in sync with the customer calendar.`}
            />
            <PrimaryButton
              label="Add availability"
              onPress={() => {
                void hapticSelection();
                router.push('/professional/availability-form');
              }}
            />

            {payload.availability.length === 0 ? (
              <EmptyState
                title="No availability added yet"
                description="Choose months, session duration and weekly time slots clients can book."
                actionLabel="Add availability"
                onAction={() => router.push('/professional/availability-form')}
              />
            ) : (
              payload.availability.map((row) => (
                <View key={row.id} style={styles.card}>
                  <Text style={styles.title}>{row.month_label}</Text>
                  <Text style={styles.meta}>{row.session_duration} minute sessions</Text>
                  {row.slots.length === 0 ? <Text style={styles.body}>No weekly slots saved.</Text> : null}
                  {row.slots.map((slot, index) => (
                    <Text key={`${row.id}-${slot.weekday}-${index}`} style={styles.body}>
                      {DAY_LABELS[slot.weekday] ?? slot.weekday}: {slot.start_time} – {slot.end_time}
                    </Text>
                  ))}
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => {
                        void hapticSelection();
                        router.push({ pathname: '/professional/availability-form', params: { id: String(row.id) } });
                      }}
                    >
                      <Text style={styles.link}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => onDelete(row)}>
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

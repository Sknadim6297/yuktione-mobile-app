import { router, useFocusEffect } from 'expo-router';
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
  deleteProfessionalService,
  fetchProfessionalServices,
  type OwnedProfessionalService,
  type ProfessionalServicesResponse,
} from '@/services/api/professionalServices';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalServicesScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalServicesResponse | null>(null);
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
      const result = await fetchProfessionalServices();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load your services.');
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

  const onDelete = (service: OwnedProfessionalService) => {
    Alert.alert('Delete service?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const result = await deleteProfessionalService(service.id);
            if (!result.ok) {
              setToast({ tone: 'error', message: result.error.message ?? 'Could not delete this service.' });
              return;
            }
            setToast({ tone: 'success', message: result.data.message ?? 'Service has been deleted successfully.' });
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
        <AppHeader title="Services" subtitle="Professional" showBack onBack={() => goBackProfessional()} />

        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load services" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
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
                label="Add service"
                onPress={() => {
                  void hapticSelection();
                  router.push('/professional/service-form');
                }}
              />
            ) : (
              <InfoBanner tone="info" title="One service limit" message="You can only add one service. Edit your existing service instead." />
            )}

            {payload.services.length === 0 ? (
              <EmptyState
                title="No services added yet"
                description="Add the consultation offering clients will see when booking with you."
                actionLabel="Add service"
                onAction={() => router.push('/professional/service-form')}
              />
            ) : (
              payload.services.map((service) => (
                <View key={service.id} style={styles.card}>
                  <Text style={styles.title}>{service.service_name ?? 'Service'}</Text>
                  <Text style={styles.meta}>Online session · {service.duration ?? 60} min</Text>
                  <Text style={styles.body}>
                    {service.sub_services.length
                      ? service.sub_services.map((item) => item.name).join(', ')
                      : 'No specific sub-services'}
                  </Text>
                  <Text style={styles.body}>Tags: {service.tags || '—'}</Text>
                  <Text style={styles.body}>Requirements: {service.requirements || '—'}</Text>
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => {
                        void hapticSelection();
                        router.push({ pathname: '/professional/service-form', params: { id: String(service.id) } });
                      }}
                    >
                      <Text style={styles.link}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => onDelete(service)}>
                      <Text style={styles.delete}>Delete</Text>
                    </Pressable>
                  </View>
                  {!service.can_delete ? (
                    <Text style={styles.help}>Rates or availability are linked, so this service cannot be deleted yet.</Text>
                  ) : null}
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
  help: { fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
});

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  deleteOtherInformation,
  fetchOtherInformation,
  type OtherInformationRecord,
  type OtherInformationResponse,
} from '@/services/api/professionalServices';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalOtherInformationScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<OtherInformationResponse | null>(null);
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
      const result = await fetchOtherInformation();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load other information.');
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

  const onDelete = (record: OtherInformationRecord) => {
    Alert.alert('Delete other information?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const result = await deleteOtherInformation(record.id);
            if (!result.ok) {
              setToast({ tone: 'error', message: result.error.message ?? 'Could not delete this record.' });
              return;
            }
            setToast({ tone: 'success', message: result.data.message ?? 'Other Information deleted successfully.' });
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
        <AppHeader title="Other information" subtitle="Professional" showBack onBack={() => goBackProfessional()} />
        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load other information" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {payload ? (
          <>
            {payload.can_create ? (
              <PrimaryButton
                label="Add information"
                onPress={() => {
                  void hapticSelection();
                  router.push('/professional/other-information-form');
                }}
              />
            ) : null}

            {payload.records.length === 0 ? (
              <EmptyState
                title="No other information yet"
                description="Add the services details, requested services and education customers can review."
                actionLabel="Add information"
                onAction={() => router.push('/professional/other-information-form')}
              />
            ) : (
              payload.records.map((record) => (
                <View key={record.id} style={styles.card}>
                  <Text style={styles.title}>{record.sub_heading}</Text>
                  {record.requested_service.map((item, index) => (
                    <Text key={`${record.id}-service-${index}`} style={styles.body}>
                      {item} · ₹{Number(record.price[index] ?? 0).toFixed(2)}
                    </Text>
                  ))}
                  {record.education_statement ? <Text style={styles.body}>{record.education_statement}</Text> : null}
                  {record.college_name.map((college, index) => (
                    <Text key={`${record.id}-edu-${index}`} style={styles.meta}>
                      {college || '—'} · {record.degree[index] || '—'}
                    </Text>
                  ))}
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => {
                        void hapticSelection();
                        router.push({ pathname: '/professional/other-information-form', params: { id: String(record.id) } });
                      }}
                    >
                      <Text style={styles.link}>Edit</Text>
                    </Pressable>
                    <Pressable onPress={() => onDelete(record)}>
                      <Text style={styles.link}>Delete</Text>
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
  body: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  actions: { flexDirection: 'row', gap: 18, marginTop: 4 },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
});

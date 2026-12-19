import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  fetchProfessionalCurrentPlan,
  type ProfessionalCurrentPlanResponse,
} from '@/services/api/professionalPlans';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalMyPlanScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalCurrentPlanResponse | null>(null);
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
      const result = await fetchProfessionalCurrentPlan();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load your plan.');
        return;
      }
      setPayload(result.data);
      if (mode === 'refresh') setToast({ tone: 'success', message: 'Plan status updated.' });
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

  const current = payload?.current_plan;

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="My Plan" subtitle="Current subscription and payment history" onBack={() => goBackProfessional()} />
        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load plan" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {payload && !current ? (
          <EmptyState
            title="No active subscription"
            description="Choose a plan to access the available professional features."
            actionLabel="View available plans"
            onAction={() => router.push('/professional/plans')}
          />
        ) : null}

        {current ? (
          <>
            <View style={styles.card}>
              <Text style={styles.meta}>Current subscription</Text>
              <Text style={styles.title}>{current.plan_name}</Text>
              <Text style={styles.badge}>{current.status_label}</Text>
              <Text style={styles.body}>{current.formatted_price}</Text>
              <Text style={styles.meta}>Activated on {current.start_date || current.created_label || '—'}</Text>
              <Text style={styles.meta}>Valid until {current.end_date || 'No expiry specified'}</Text>
              {current.lead_limit > 0 ? (
                <Text style={styles.meta}>
                  {current.leads_used} of {current.lead_limit} leads used · {current.remaining_leads} remaining
                </Text>
              ) : null}
            </View>
            {current.features.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.section}>Plan information</Text>
                {current.features.map((feature) => (
                  <Text key={feature} style={styles.body}>
                    {feature}
                  </Text>
                ))}
              </View>
            ) : null}
            {current.admin_notes ? (
              <View style={styles.card}>
                <Text style={styles.section}>Account note</Text>
                <Text style={styles.meta}>{current.admin_notes}</Text>
              </View>
            ) : null}
          </>
        ) : null}

        {payload?.pending_requests.length ? (
          <View style={styles.card}>
            <Text style={styles.section}>Pending subscription requests</Text>
            {payload.pending_requests.map((row) => (
              <View key={row.id} style={styles.history}>
                <Text style={styles.body}>{row.plan_name}</Text>
                <Text style={styles.meta}>
                  {row.created_label} · {row.formatted_price} · {row.status_label}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {payload?.subscription_history.length ? (
          <View style={styles.card}>
            <Text style={styles.section}>Payment history</Text>
            {payload.subscription_history.map((row) => (
              <View key={row.id} style={styles.history}>
                <Text style={styles.body}>{row.plan_name}</Text>
                <Text style={styles.meta}>
                  {row.created_label} · {row.formatted_price} · {row.status_label}
                </Text>
                {row.payment_id ? <Text style={styles.meta}>Payment ID {row.payment_id}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {payload ? (
          <PrimaryButton
            label="View available plans"
            onPress={() => {
              void hapticSelection();
              router.push('/professional/plans');
            }}
          />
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
    padding: 14,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  title: { fontFamily: customerFonts.semibold, fontSize: 20, color: brand.ink },
  section: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  body: { fontFamily: customerFonts.medium, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  history: { gap: 2, paddingTop: 6 },
});

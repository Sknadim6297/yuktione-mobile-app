import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { fetchProfessionalPlans, type ProfessionalPlansResponse } from '@/services/api/professionalPlans';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalAvailablePlansScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalPlansResponse | null>(null);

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
      const result = await fetchProfessionalPlans();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load plans.');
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

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Available plans" subtitle="Choose a subscription plan" onBack={() => goBackProfessional('/professional/plan')} />
        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load plans" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {payload?.current_plan ? (
          <View style={styles.card}>
            <Text style={styles.meta}>Your current plan</Text>
            <Text style={styles.title}>{payload.current_plan.plan_name}</Text>
            <Text style={styles.badge}>Active</Text>
          </View>
        ) : payload?.has_expired_plan ? (
          <View style={styles.card}>
            <Text style={styles.badge}>Plan expired</Text>
            <Text style={styles.body}>Choose a plan to continue.</Text>
          </View>
        ) : payload ? (
          <View style={styles.card}>
            <Text style={styles.title}>No active subscription</Text>
            <Text style={styles.meta}>Choose a plan below to access the professional features available with a subscription.</Text>
          </View>
        ) : null}

        {payload && payload.plans.length === 0 ? (
          <EmptyState
            title={payload.current_plan ? 'You’re on the highest available plan' : 'No plans are available right now'}
            description={payload.current_plan ? 'Your current subscription includes the highest plan currently available to you.' : 'Please check again later.'}
          />
        ) : null}

        {payload?.plans.map((plan) => (
          <Pressable
            key={plan.id}
            style={styles.card}
            onPress={() => {
              void hapticSelection();
              router.push({ pathname: '/professional/plan-checkout', params: { id: String(plan.id) } });
            }}
          >
            <Text style={styles.title}>{plan.name}</Text>
            {plan.description ? <Text style={styles.meta}>{plan.description}</Text> : null}
            <Text style={styles.price}>{plan.formatted_price}</Text>
            <Text style={styles.meta}>{plan.validity_label}</Text>
            <Text style={styles.meta}>{plan.lead_limit} leads</Text>
            {plan.features.map((feature) => (
              <Text key={feature} style={styles.body}>
                {feature}
              </Text>
            ))}
            <Text style={styles.badge}>{plan.action_label}</Text>
          </Pressable>
        ))}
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
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  title: { fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  price: { fontFamily: customerFonts.semibold, fontSize: 22, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  badge: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
});

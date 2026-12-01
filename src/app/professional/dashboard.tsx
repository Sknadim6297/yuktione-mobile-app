import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { DashboardTile } from '@/features/professional/dashboard/DashboardTile';
import {
  fetchApplicationStatus,
  fetchProfessionalDashboardSummary,
  fetchProfessionalMe,
  logoutProfessional,
  type ApiProfessional,
} from '@/services/api/professionalAuth';
import { SignaturePhrase } from '@/components/brand';
import { brand, customerFonts } from '@/theme';

type SummaryCounts = Record<string, number>;

export default function ProfessionalDashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [professional, setProfessional] = useState<ApiProfessional | null>(null);
  const [counts, setCounts] = useState<SummaryCounts | null>(null);
  const [setup, setSetup] = useState<Record<string, boolean> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const me = await fetchProfessionalMe();
      if (!me.ok) {
        setError(me.error.message ?? 'Could not load professional session.');
        return;
      }
      setProfessional(me.data.professional);

      const status = await fetchApplicationStatus();
      if (status.ok && status.data.application_status !== 'accepted') {
        if (status.data.application_status === 'rejected') {
          router.replace('/professional/status/rejected');
        } else {
          router.replace('/professional/status/pending');
        }
        return;
      }

      const summary = await fetchProfessionalDashboardSummary();
      if (!summary.ok) {
        setError(summary.error.message ?? 'Could not load dashboard.');
        return;
      }
      setCounts(summary.data.counts);
      setSetup(summary.data.setup);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onLogout = async () => {
    await logoutProfessional();
    router.replace('/professional/join');
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader
          title="Professional dashboard"
          subtitle={professional?.name ?? 'YuktiOne'}
          showBack={false}
          rightSlot={
            <Pressable onPress={() => void onLogout()} accessibilityRole="button">
              <Text style={styles.logout}>Sign out</Text>
            </Pressable>
          }
        />

        {loading ? <ActivityIndicator color={brand.plum} style={{ marginTop: 24 }} /> : null}

        {error ? (
          <>
            <InfoBanner tone="error" title="Could not load dashboard" message={error} />
            <Pressable onPress={() => void load()} accessibilityRole="button">
              <Text style={styles.logout}>Retry</Text>
            </Pressable>
          </>
        ) : null}

        {!loading && !error && counts ? (
          <>
            <SignaturePhrase style={styles.greeting}>
              {`Hello, ${professional?.name?.split(' ')[0] ?? 'Professional'}`}
            </SignaturePhrase>
            <Text style={styles.subcopy}>Live counts from your YuktiOne booking records.</Text>

            <View style={styles.grid}>
              <DashboardTile
                icon="calendar-outline"
                title="Total bookings"
                subtitle={String(counts.total_bookings ?? 0)}
                disabled
              />
              <DashboardTile
                icon="flash-outline"
                title="New (24h)"
                subtitle={String(counts.new_bookings_24h ?? 0)}
                disabled
              />
              <DashboardTile
                icon="people-outline"
                title="Active clients"
                subtitle={String(counts.active_clients ?? 0)}
                disabled
              />
              <DashboardTile
                icon="time-outline"
                title="Pending sessions"
                subtitle={String(counts.pending_sessions ?? 0)}
                disabled
              />
            </View>

            {setup ? (
              <InfoBanner
                tone="info"
                title="Practice setup"
                message={`Services ${setup.has_services ? 'ready' : 'needed'} · Rates ${
                  setup.has_rates ? 'ready' : 'needed'
                } · Availability ${setup.has_availability ? 'ready' : 'needed'}`}
              />
            ) : null}
          </>
        ) : null}
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 16, paddingBottom: 96 },
  logout: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  greeting: { fontSize: 26, lineHeight: 32 },
  subcopy: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: brand.grey,
    marginTop: -8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
});

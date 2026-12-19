import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import {
  fetchProfessionalEarnings,
  formatInr,
  type ProfessionalEarningsResponse,
} from '@/services/api/professionalBilling';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalEarningsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalEarningsResponse | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const session = await requireAcceptedProfessionalSession();
        if (!session.ok) {
          if (!session.redirected) setError(session.message);
          return;
        }
        const result = await fetchProfessionalEarnings({
          start_date: startDate.trim(),
          end_date: endDate.trim(),
        });
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          setError(result.error.message ?? 'Could not load earnings.');
          return;
        }
        setPayload(result.data);
        if (mode === 'refresh') setToast({ tone: 'success', message: 'Earnings updated.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [endDate, startDate],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const chartMax = Math.max(...(payload?.income_chart.map((row) => row.amount) ?? [0]), 1);

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Earnings" subtitle="Captured consultation income, separate from billing totals" showBack={false} />
        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load earnings" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {payload ? (
          <>
            <View style={styles.card}>
              <Text style={styles.meta}>Captured consultation earnings</Text>
              <Text style={styles.score}>{formatInr(payload.dashboard.amount)}</Text>
              <Text style={styles.meta}>Same captured consultation net shown on your dashboard. Additional-service earnings are listed separately below.</Text>
            </View>
            <View style={styles.rowCards}>
              <View style={[styles.card, styles.half]}>
                <Text style={styles.meta}>This month</Text>
                <Text style={styles.value}>{formatInr(payload.dashboard.current_month)}</Text>
              </View>
              <View style={[styles.card, styles.half]}>
                <Text style={styles.meta}>Previous month</Text>
                <Text style={styles.value}>{formatInr(payload.dashboard.previous_month)}</Text>
              </View>
            </View>
            <View style={styles.card}>
              <Text style={styles.section}>Monthly income</Text>
              {payload.income_chart.map((row) => (
                <View key={row.key} style={styles.barRow}>
                  <Text style={styles.barLabel}>{row.label}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${Math.max(4, (row.amount / chartMax) * 100)}%` }]} />
                  </View>
                  <Text style={styles.barAmount}>{formatInr(row.amount)}</Text>
                </View>
              ))}
              <Text style={styles.meta}>
                {payload.dashboard.has_previous_month
                  ? `Change ${payload.dashboard.change_percent.toFixed(1)}%`
                  : 'No captured earnings last month'}
              </Text>
            </View>

            <FormInput label="Date from" value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
            <FormInput label="Date to" value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" />
            <PrimaryButton label="Apply date filters" onPress={() => void load('initial')} />

            <View style={styles.card}>
              <Text style={styles.section}>Captured consultation breakdown</Text>
              <Text style={styles.meta}>Unpaid, failed and uncaptured bookings stay out of these totals.</Text>
              <Text style={styles.body}>Gross {formatInr(payload.filtered.consultation.gross)}</Text>
              <Text style={styles.meta}>GST collected {formatInr(payload.filtered.consultation.gst)}</Text>
              <Text style={styles.meta}>Platform fee {formatInr(payload.filtered.consultation.platform_fee)}</Text>
              <Text style={styles.meta}>Fee taxes {formatInr(payload.filtered.consultation.platform_tax)}</Text>
              <Text style={styles.meta}>Deductions {formatInr(payload.filtered.consultation.deductions)}</Text>
              <Text style={styles.body}>Invoice-style net {formatInr(payload.filtered.consultation.net)}</Text>
              <Text style={styles.meta}>Dashboard net for this range {formatInr(payload.filtered.dashboard_net)}</Text>
              <Text style={styles.meta}>Main margin {payload.margins.main.toFixed(2)}%</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.section}>Additional service earnings</Text>
              <Text style={styles.meta}>Paid additional services only. Dashboard totals do not include these.</Text>
              <Text style={styles.body}>Gross {formatInr(payload.filtered.additional_services.gross)}</Text>
              <Text style={styles.meta}>GST {formatInr(payload.filtered.additional_services.gst)}</Text>
              <Text style={styles.meta}>Platform commission {formatInr(payload.filtered.additional_services.platform_commission)}</Text>
              <Text style={styles.body}>Your earnings {formatInr(payload.filtered.additional_services.net)}</Text>
              <Text style={styles.meta}>Service request margin {payload.margins.service_request.toFixed(2)}%</Text>
            </View>

            {payload.consultation_items.length === 0 && payload.additional_service_items.length === 0 ? (
              <EmptyState title="No captured income" description="Paid consultations and paid additional services will appear here." />
            ) : null}

            {payload.consultation_items.map((item) => (
              <Pressable
                key={`booking-${item.id}`}
                style={styles.card}
                onPress={() => {
                  void hapticSelection();
                  router.push({ pathname: '/professional/invoice-details', params: { id: String(item.id), kind: 'booking' } });
                }}
              >
                <Text style={styles.title}>{item.service_name || 'Consultation'}</Text>
                <Text style={styles.meta}>
                  {item.customer_name || 'Customer'} · {item.created_label || ''}
                </Text>
                <Text style={styles.body}>Your earnings {formatInr(item.professional_earning)}</Text>
                <Text style={styles.meta}>{item.professional_invoice_no}</Text>
              </Pressable>
            ))}

            {payload.additional_service_items.map((item) => (
              <Pressable
                key={`service-${item.id}`}
                style={styles.card}
                onPress={() => {
                  void hapticSelection();
                  router.push({ pathname: '/professional/invoice-details', params: { id: String(item.id), kind: 'additional' } });
                }}
              >
                <Text style={styles.title}>{item.service_name || 'Additional service'}</Text>
                <Text style={styles.meta}>
                  {item.customer_name || 'Customer'} · {item.created_label || ''}
                </Text>
                <Text style={styles.body}>Your earnings {formatInr(item.earnings.professional_final_amount)}</Text>
                <Text style={styles.meta}>{item.invoice_available ? item.invoice_no : 'Invoice after completion and payment'}</Text>
              </Pressable>
            ))}

            <PrimaryButton
              label="Open billing history"
              onPress={() => {
                void hapticSelection();
                router.push('/professional/billing');
              }}
            />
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
  content: { gap: 12, paddingBottom: 96 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  rowCards: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  title: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  section: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  score: { fontFamily: customerFonts.semibold, fontSize: 32, color: brand.ink },
  value: { fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  body: { fontFamily: customerFonts.medium, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 92, fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
  barTrack: { flex: 1, height: 8, borderRadius: 99, backgroundColor: brand.plumSoft, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 99, backgroundColor: brand.plum },
  barAmount: { width: 84, textAlign: 'right', fontFamily: customerFonts.regular, fontSize: 11, color: brand.grey },
});

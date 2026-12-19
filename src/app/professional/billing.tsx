import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  fetchProfessionalBilling,
  formatInr,
  type ProfessionalBillingResponse,
} from '@/services/api/professionalBilling';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

const PLAN_OPTIONS = [
  { label: 'All types', value: '' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Quarterly', value: 'quarterly' },
  { label: 'Free hand', value: 'free_hand' },
  { label: 'One time', value: 'one_time' },
];

const PAYMENT_OPTIONS = [
  { label: 'All statuses', value: '' },
  { label: 'Paid', value: 'paid' },
  { label: 'Unpaid', value: 'unpaid' },
];

export default function ProfessionalBillingScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalBillingResponse | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [planType, setPlanType] = useState('');
  const [service, setService] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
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
        const result = await fetchProfessionalBilling({
          start_date: startDate.trim(),
          end_date: endDate.trim(),
          plan_type: planType,
          service,
          payment_status: paymentStatus,
        });
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          setError(result.error.message ?? 'Could not load billing.');
          return;
        }
        setPayload(result.data);
        if (mode === 'refresh') setToast({ tone: 'success', message: 'Billing updated.' });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [endDate, paymentStatus, planType, service, startDate],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const serviceOptions = [
    { label: 'All services', value: '' },
    ...(payload?.services ?? []).map((name) => ({ label: name, value: name })),
  ];

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Billing" subtitle="Invoice totals, not captured earnings" onBack={() => goBackProfessional()} />
        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load billing" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {payload ? (
          <>
            <View style={styles.card}>
              <Text style={styles.meta}>Billing gross</Text>
              <Text style={styles.score}>{formatInr(payload.total_gross_amount)}</Text>
              <Text style={styles.meta}>Website billing totals for listed bookings, including unpaid rows. These are not captured earnings.</Text>
            </View>
            <View style={styles.rowCards}>
              <View style={[styles.card, styles.half]}>
                <Text style={styles.meta}>Platform deductions</Text>
                <Text style={styles.value}>{formatInr(payload.total_margin_deducted)}</Text>
              </View>
              <View style={[styles.card, styles.half]}>
                <Text style={styles.meta}>Billing net</Text>
                <Text style={styles.value}>{formatInr(payload.total_net_amount)}</Text>
              </View>
            </View>
            <Text style={styles.meta}>Open Earnings for captured consultation income and paid additional-service earnings.</Text>

            <FormInput label="Date from" value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD" />
            <FormInput label="Date to" value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" />
            <OptionChips label="Session type" options={PLAN_OPTIONS} value={planType} onChange={setPlanType} />
            <OptionChips label="Service" options={serviceOptions} value={service} onChange={setService} />
            <OptionChips label="Payment status" options={PAYMENT_OPTIONS} value={paymentStatus} onChange={setPaymentStatus} />
            <PrimaryButton label="Apply filters" onPress={() => void load('initial')} />
            <Text style={styles.meta}>Website billing has no search or pagination. All matching records are listed.</Text>

            {!payload.has_any_records ? (
              <EmptyState title="No billing history yet" description="Booking invoices will appear here when records are available." />
            ) : null}

            {payload.bookings.length === 0 && payload.has_any_records ? (
              <EmptyState title="No matching bookings" description="Try adjusting your filters." />
            ) : null}

            {payload.bookings.map((item) => (
              <Pressable
                key={item.id}
                style={styles.card}
                onPress={() => {
                  void hapticSelection();
                  router.push({ pathname: '/professional/invoice-details', params: { id: String(item.id), kind: 'booking' } });
                }}
              >
                <View style={styles.row}>
                  <Text style={styles.title}>{item.service_name || 'Booking'}</Text>
                  <Text style={styles.badge}>{item.paid_status || 'unpaid'}</Text>
                </View>
                <Text style={styles.meta}>
                  {item.customer_name || 'Customer'} · {item.created_label || ''}
                </Text>
                {item.plan_type ? <Text style={styles.meta}>{item.plan_type.replace(/_/g, ' ')}</Text> : null}
                {item.transaction_number ? <Text style={styles.meta}>Transaction {item.transaction_number}</Text> : null}
                <Text style={styles.meta}>Customer amount {formatInr(item.customer_amount)}</Text>
                <Text style={styles.meta}>Platform fee {formatInr(item.platform_fee)}</Text>
                <Text style={styles.meta}>Fee taxes {formatInr(item.platform_cgst + item.platform_sgst)}</Text>
                <Text style={styles.body}>Your earnings {formatInr(item.professional_earning)}</Text>
                <Text style={styles.meta}>{item.captured ? 'Counted in captured earnings' : 'Not counted in captured earnings'}</Text>
              </Pressable>
            ))}

            {payload.additional_service_invoices.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.section}>Additional service invoices</Text>
                <Text style={styles.meta}>Available after the service is completed and paid.</Text>
              </View>
            ) : null}
            {payload.additional_service_invoices.map((item) => (
              <Pressable
                key={`as-${item.id}`}
                style={styles.card}
                onPress={() => {
                  void hapticSelection();
                  router.push({ pathname: '/professional/invoice-details', params: { id: String(item.id), kind: 'additional' } });
                }}
              >
                <Text style={styles.title}>{item.service_name || 'Additional service'}</Text>
                <Text style={styles.meta}>
                  {item.customer_name || 'Customer'} · Booking #{item.booking_id}
                </Text>
                <Text style={styles.body}>{item.invoice_no}</Text>
                <Text style={styles.meta}>Your earnings {formatInr(item.earnings.professional_final_amount)}</Text>
              </Pressable>
            ))}

            {payload.subscription_payments.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.section}>Subscription payments</Text>
                {payload.subscription_payments.map((purchase) => (
                  <View key={purchase.id} style={styles.purchase}>
                    <Text style={styles.title}>{purchase.plan_name || 'Plan'}</Text>
                    <Text style={styles.meta}>
                      {purchase.created_label || ''} · {purchase.payment_status || 'unknown'}
                    </Text>
                    <Text style={styles.body}>{purchase.formatted_price}</Text>
                  </View>
                ))}
              </View>
            ) : null}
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
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink, flex: 1 },
  section: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  score: { fontFamily: customerFonts.semibold, fontSize: 28, color: brand.ink },
  value: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  body: { fontFamily: customerFonts.medium, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  purchase: { gap: 4, paddingTop: 8 },
});

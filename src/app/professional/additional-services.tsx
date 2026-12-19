import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import {
  fetchProfessionalAdditionalServices,
  type AdditionalServiceListItem,
  type AdditionalServicesResponse,
} from '@/services/api/professionalAdditionalServices';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

const STATUS_OPTIONS = [
  { label: 'All statuses', value: '' },
  { label: 'Completed', value: 'completed' },
  { label: 'In progress', value: 'in_progress' },
  { label: 'Ready to start', value: 'ready_to_start' },
  { label: 'Awaiting delivery', value: 'awaiting_delivery_date' },
  { label: 'Awaiting payment', value: 'awaiting_payment' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Negotiation', value: 'under_negotiation' },
  { label: 'Price updated', value: 'price_updated' },
  { label: 'Pending review', value: 'pending_review' },
  { label: 'Awaiting admin', value: 'awaiting_admin' },
  { label: 'Pending', value: 'pending' },
];

export default function ProfessionalAdditionalServicesScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<AdditionalServicesResponse | null>(null);
  const [items, setItems] = useState<AdditionalServiceListItem[]>([]);
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [serviceStatus, setServiceStatus] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'more' = 'initial', nextPage = 1) => {
      if (mode === 'refresh') setRefreshing(true);
      else if (mode === 'more') setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const session = await requireAcceptedProfessionalSession();
        if (!session.ok) {
          if (!session.redirected) setError(session.message);
          return;
        }
        const result = await fetchProfessionalAdditionalServices({
          search: search.trim(),
          customer_id: customerId,
          payment_status: paymentStatus,
          service_status: serviceStatus,
          date_range: dateRange,
          from_date: fromDate.trim(),
          to_date: toDate.trim(),
          page: nextPage,
        });
        if (!result.ok) {
          if (result.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          setError(result.error.message ?? 'Could not load additional services.');
          return;
        }
        setPayload(result.data);
        setPage(result.data.meta.current_page);
        setItems((current) => (mode === 'more' ? [...current, ...result.data.services] : result.data.services));
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [customerId, dateRange, fromDate, paymentStatus, search, serviceStatus, toDate],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial', 1);
    }, [load]),
  );

  const customerOptions = [
    { label: 'All customers', value: '' },
    ...((payload?.customers ?? []).map((customer) => ({ label: customer.name, value: String(customer.id) }))),
  ];

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh', 1)} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Additional Services" subtitle="Requests, negotiation and delivery" onBack={() => goBackProfessional()} />
        <PrimaryButton
          label="Create service"
          onPress={() => {
            void hapticSelection();
            router.push('/professional/additional-service-form');
          }}
        />
        <FormInput label="Search" value={search} onChangeText={setSearch} placeholder="Service, customer or booking" />
        <OptionChips label="Customer" options={customerOptions} value={customerId} onChange={setCustomerId} />
        <OptionChips
          label="Payment"
          options={[
            { label: 'All payments', value: '' },
            { label: 'Pending', value: 'pending' },
            { label: 'Paid', value: 'paid' },
            { label: 'Failed', value: 'failed' },
          ]}
          value={paymentStatus}
          onChange={setPaymentStatus}
        />
        <OptionChips label="Service status" options={STATUS_OPTIONS} value={serviceStatus} onChange={setServiceStatus} />
        <OptionChips
          label="Created"
          options={[
            { label: 'All time', value: '' },
            { label: 'Today', value: 'today' },
            { label: 'Last 7 days', value: 'week' },
            { label: 'Last month', value: 'month' },
            { label: 'Custom', value: 'custom' },
          ]}
          value={dateRange}
          onChange={setDateRange}
        />
        {dateRange === 'custom' ? (
          <>
            <FormInput label="From date" value={fromDate} onChangeText={setFromDate} placeholder="YYYY-MM-DD" />
            <FormInput label="To date" value={toDate} onChangeText={setToDate} placeholder="YYYY-MM-DD" />
          </>
        ) : null}
        <PrimaryButton label="Apply filters" onPress={() => void load('initial', 1)} />

        {loading && items.length === 0 ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && items.length === 0 ? (
          <EmptyState title="Could not load services" description={error} actionLabel="Try again" onAction={() => void load('initial', 1)} tone="alert" />
        ) : null}
        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title={payload?.has_any_services ? 'No services found' : 'No additional services yet'}
            description={payload?.has_any_services ? 'Try adjusting your filters.' : 'Create a request for an eligible booking.'}
          />
        ) : null}

        {items.map((service) => (
          <Pressable
            key={service.id}
            style={styles.card}
            onPress={() => {
              void hapticSelection();
              router.push({ pathname: '/professional/additional-service-details', params: { id: String(service.id) } });
            }}
          >
            <View style={styles.row}>
              <Text style={styles.title}>{service.service_name}</Text>
              <Text style={styles.badge}>{service.status_label}</Text>
            </View>
            <Text style={styles.meta}>
              {service.customer_name || 'Customer'} · Booking #{service.booking_id}
            </Text>
            <Text style={styles.body}>₹{service.final_price.toFixed(2)}</Text>
            <Text style={styles.meta}>Payment: {service.payment_status || '—'}</Text>
            {service.status_hint ? <Text style={styles.meta}>{service.status_hint}</Text> : null}
          </Pressable>
        ))}

        {payload && page < payload.meta.last_page ? (
          <PrimaryButton label={loadingMore ? 'Loading…' : 'Load more'} onPress={() => void load('more', page + 1)} />
        ) : null}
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
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

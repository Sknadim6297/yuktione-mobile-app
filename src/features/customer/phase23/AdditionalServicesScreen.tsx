import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { RazorpayCheckout } from '@/features/booking/RazorpayCheckout';
import type { CheckoutFailure } from '@/features/booking/razorpay';
import { formatInr } from '@/features/customer/content';
import { Card, EmptyNote, myspace } from '@/features/customer/myspace/parts';
import { useCustomerState } from '@/features/customer/store';
import { ChipRow, CustomerPage, TealButton } from '@/features/customer/ui';
import { openOriginPath } from '@/services/website/openWebsite';
import {
  confirmAdditionalService,
  createAdditionalServiceOrder,
  fetchAdditionalService,
  fetchAdditionalServices,
  negotiateAdditionalService,
  reportAdditionalServicePaymentFailure,
  verifyAdditionalServicePayment,
  type AdditionalPaymentOrder,
  type AdditionalServiceItem,
  type AdditionalServiceStatus,
} from '@/services/api/phase23';
import { customer, customerFonts } from '@/theme';

const FILTERS: { id: AdditionalServiceStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Unpaid' },
  { id: 'paid', label: 'Paid' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
];

function label(value: string | null | undefined): string {
  if (!value) return 'Not set';
  return value.replace(/[_-]+/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase());
}

export function AdditionalServicesScreen() {
  const signedIn = useCustomerState().session?.source === 'api';
  const [status, setStatus] = useState<AdditionalServiceStatus>('all');
  const query = useInfiniteQuery({
    queryKey: ['v1', 'additional-services', status],
    queryFn: ({ pageParam }) => fetchAdditionalServices({ status, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined,
    enabled: signedIn,
  });
  const services = query.data?.pages.flatMap((page) => page.services) ?? [];

  return (
    <CustomerPage
      onBack={() => router.back()}
      nav="space"
      active="my-space"
      refreshing={query.isRefetching}
      onRefresh={signedIn ? () => void query.refetch() : undefined}
    >
      <Text style={myspace.pageTitle}>Additional services</Text>
      <Text style={myspace.pageIntro}>
        Requests created with your expert, including negotiation, approved price, and payment status.
      </Text>
      {!signedIn ? (
        <EmptyNote
          icon="lock-closed-outline"
          title="Sign in required"
          body="Sign in with the same YuktiOne account you use on the website."
          actionLabel="Sign in"
          onAction={() => router.push('/auth')}
        />
      ) : (
        <>
          <ChipRow options={FILTERS.map((item) => ({ id: item.id, label: item.label }))} value={status} onChange={setStatus} />
          {query.isLoading ? (
            <ActivityIndicator color={customer.teal} />
          ) : query.isError ? (
            <EmptyNote
              icon="cloud-offline-outline"
              title="Could not load services"
              body={query.error instanceof Error ? query.error.message : 'Check your connection and try again.'}
              actionLabel="Try again"
              onAction={() => void query.refetch()}
            />
          ) : services.length === 0 ? (
            <EmptyNote
              icon="add-circle-outline"
              title="No additional services"
              body="When an expert adds a service to one of your bookings, it will show up here and on the website."
            />
          ) : (
            services.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: '/account/additional-services/[id]', params: { id: String(item.id) } })
                }
                style={styles.row}
              >
                <View style={styles.rowText}>
                  <Text style={myspace.strong}>{item.service_name ?? 'Additional service'}</Text>
                  <Text style={myspace.meta}>
                    {item.professional?.name ?? 'YuktiOne professional'} · {label(item.payment_status)} · {formatInr(item.final_price)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={customer.muted} />
              </Pressable>
            ))
          )}
          {query.hasNextPage ? (
            <Pressable accessibilityRole="button" onPress={() => void query.fetchNextPage()} style={styles.more}>
              <Text style={styles.moreText}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</Text>
            </Pressable>
          ) : null}
        </>
      )}
    </CustomerPage>
  );
}

export function AdditionalServiceDetailScreen({ id }: { id: number }) {
  const session = useCustomerState().session;
  const signedIn = session?.source === 'api';
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['v1', 'additional-services', 'detail', id],
    queryFn: () => fetchAdditionalService(id),
    enabled: signedIn && Number.isFinite(id),
  });
  const [price, setPrice] = useState('');
  const [reason, setReason] = useState('');
  const [order, setOrder] = useState<AdditionalPaymentOrder | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = () => {
    void query.refetch();
    void client.invalidateQueries({ queryKey: ['v1', 'additional-services'] });
  };

  const negotiate = useMutation({
    mutationFn: () => negotiateAdditionalService(id, Number(price), reason.trim()),
    onSuccess: (message) => {
      setNotice(message);
      setPrice('');
      setReason('');
      refresh();
    },
  });
  const confirm = useMutation({
    mutationFn: () => confirmAdditionalService(id),
    onSuccess: (message) => {
      setNotice(message);
      refresh();
    },
  });
  const pay = useMutation({
    mutationFn: () =>
      createAdditionalServiceOrder(id, {
        name: session?.name ?? '',
        email: session?.email ?? '',
        contact: session?.phone ?? '',
      }),
    onSuccess: setOrder,
  });

  const item = query.data;

  return (
    <CustomerPage onBack={() => router.back()} nav="space" active="my-space">
      <Text style={myspace.pageTitle}>Service request</Text>
      {!signedIn ? (
        <EmptyNote icon="lock-closed-outline" title="Sign in required" body="Sign in to see this request." actionLabel="Sign in" onAction={() => router.push('/auth')} />
      ) : query.isLoading ? (
        <ActivityIndicator color={customer.teal} />
      ) : query.isError || !item ? (
        <EmptyNote
          icon="cloud-offline-outline"
          title="Could not open this request"
          body={query.error instanceof Error ? query.error.message : 'It may belong to another account.'}
          actionLabel="Try again"
          onAction={() => void query.refetch()}
        />
      ) : (
        <ServiceBody
          item={item}
          notice={notice}
          price={price}
          reason={reason}
          onPrice={setPrice}
          onReason={setReason}
          negotiating={negotiate.isPending}
          negotiateError={negotiate.error instanceof Error ? negotiate.error.message : null}
          onNegotiate={() => negotiate.mutate()}
          confirming={confirm.isPending}
          confirmError={confirm.error instanceof Error ? confirm.error.message : null}
          onConfirm={() => confirm.mutate()}
          paying={pay.isPending}
          payError={pay.error instanceof Error ? pay.error.message : null}
          onPay={() => pay.mutate()}
        />
      )}
      <RazorpayCheckout
        order={order}
        onSuccess={(payment) => {
          setOrder(null);
          void verifyAdditionalServicePayment(id, payment)
            .then((message) => {
              setNotice(message);
              refresh();
            })
            .catch((error: unknown) => {
              setNotice(error instanceof Error ? error.message : 'Payment could not be confirmed.');
            });
        }}
        onFailure={(failure: CheckoutFailure) => {
          setNotice(failure.error_description ?? 'Payment was not completed.');
          void reportAdditionalServicePaymentFailure(id, {
            razorpay_order_id: order?.id,
            razorpay_payment_id: failure.razorpay_payment_id,
            error_description: failure.error_description,
          });
        }}
        onClose={() => setOrder(null)}
      />
    </CustomerPage>
  );
}

function ServiceBody({
  item,
  notice,
  price,
  reason,
  onPrice,
  onReason,
  negotiating,
  negotiateError,
  onNegotiate,
  confirming,
  confirmError,
  onConfirm,
  paying,
  payError,
  onPay,
}: {
  item: AdditionalServiceItem;
  notice: string | null;
  price: string;
  reason: string;
  onPrice: (value: string) => void;
  onReason: (value: string) => void;
  negotiating: boolean;
  negotiateError: string | null;
  onNegotiate: () => void;
  confirming: boolean;
  confirmError: string | null;
  onConfirm: () => void;
  paying: boolean;
  payError: string | null;
  onPay: () => void;
}) {
  const offerReady = Number(price) >= item.min_negotiated_price && reason.trim().length > 0;
  const paymentLocked = item.payment_status === 'pending' && item.negotiation_status === 'user_negotiated';

  return (
    <View style={styles.stack}>
      <Card title={item.service_name ?? 'Additional service'}>
        <Text style={myspace.body}>{item.professional?.name ?? 'YuktiOne professional'}</Text>
        {item.reason ? <Text style={myspace.body}>{item.reason}</Text> : null}
        <Text style={myspace.meta}>Payment: {label(item.payment_status)}</Text>
        <Text style={myspace.meta}>Consultation: {label(item.consulting_status)}</Text>
        <Text style={myspace.meta}>Request: {label(item.negotiation_status)}</Text>
        <Text style={styles.price}>Approved total {formatInr(item.final_price)}</Text>
        {item.base_price !== null ? <Text style={myspace.meta}>Base price {formatInr(item.base_price)}</Text> : null}
        {item.delivery_date ? <Text style={myspace.meta}>Delivery {item.delivery_date}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </Card>

      {item.negotiation_status === 'user_negotiated' ? (
        <Card title="Your offer">
          <Text style={myspace.body}>
            {item.user_negotiated_price !== null ? formatInr(item.user_negotiated_price) : 'Submitted'} — waiting for a response.
          </Text>
          {item.user_negotiation_reason ? <Text style={myspace.meta}>{item.user_negotiation_reason}</Text> : null}
        </Card>
      ) : null}

      {item.negotiation_status === 'admin_responded' ? (
        <Card title="Approved price">
          <Text style={myspace.body}>
            {item.admin_final_negotiated_price !== null ? formatInr(item.admin_final_negotiated_price) : formatInr(item.effective_base_price)} before GST
          </Text>
          {item.admin_negotiation_response ? <Text style={myspace.meta}>{item.admin_negotiation_response}</Text> : null}
        </Card>
      ) : null}

      {item.can_negotiate ? (
        <Card title="Negotiate price">
          <Text style={myspace.meta}>
            Lowest base price is {formatInr(item.min_negotiated_price)} ({item.max_discount_percent}% off). GST is calculated on the server.
          </Text>
          <TextInput
            value={price}
            onChangeText={onPrice}
            keyboardType="decimal-pad"
            placeholder="Base price"
            placeholderTextColor={customer.muted}
            style={styles.input}
          />
          <TextInput
            value={reason}
            onChangeText={onReason}
            placeholder="Reason"
            placeholderTextColor={customer.muted}
            maxLength={1000}
            multiline
            style={[styles.input, styles.area]}
          />
          {negotiateError ? <Text style={styles.error}>{negotiateError}</Text> : null}
          <TealButton label={negotiating ? 'Sending…' : 'Submit offer'} onPress={onNegotiate} disabled={!offerReady || negotiating} />
        </Card>
      ) : null}

      {item.payment_status === 'pending' && !paymentLocked ? (
        <Card title="Payment">
          <Text style={myspace.body}>Pay {formatInr(item.final_price)} through Razorpay. The amount comes from the server.</Text>
          {payError ? <Text style={styles.error}>{payError}</Text> : null}
          <TealButton label={paying ? 'Starting…' : 'Pay now'} onPress={onPay} disabled={paying} />
        </Card>
      ) : null}
      {paymentLocked ? (
        <Card title="Payment">
          <Text style={myspace.body}>Payment unlocks after the negotiation response.</Text>
        </Card>
      ) : null}

      {item.can_confirm ? (
        <Card title="Confirm completion">
          {confirmError ? <Text style={styles.error}>{confirmError}</Text> : null}
          <TealButton label={confirming ? 'Confirming…' : 'Confirm completion'} onPress={onConfirm} disabled={confirming} />
        </Card>
      ) : null}

      {item.consulting_status === 'done' && item.payment_status === 'paid' ? (
        <TealButton
          label="Open invoice on the website"
          onPress={() => void openOriginPath(`/user/additional-services/${item.id}`)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: customer.border,
  },
  rowText: { flex: 1, gap: 4 },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: customerFonts.semibold, fontSize: 14, color: customer.teal },
  stack: { gap: 14 },
  price: { fontFamily: customerFonts.bold, fontSize: 18, color: customer.navy, marginTop: 8 },
  notice: { fontFamily: customerFonts.semibold, fontSize: 14, color: customer.tealDark, marginTop: 8 },
  error: { fontFamily: customerFonts.regular, fontSize: 13, color: customer.danger },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: customer.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: customer.white,
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: customer.navy,
  },
  area: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
});

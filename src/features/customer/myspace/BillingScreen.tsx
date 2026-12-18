import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Eyebrow } from '@/components/brand';
import { useAccountScope } from '@/features/customer/myspace/accountData';
import { RowSkeletons, SpaceEmpty } from '@/features/customer/myspace/SpaceParts';
import { useCustomerState } from '@/features/customer/store';
import { CustomerPage } from '@/features/customer/ui';
import {
  downloadInvoicePdf,
  shareInvoicePdf,
  viewInvoicePdf,
  type InvoicePdfResult,
} from '@/services/api/invoicePdf';
import {
  fetchBilling,
  fetchBillingItem,
  formatInr,
  type BillingItem,
} from '@/services/api/profileContent';
import { brand, customerFonts } from '@/theme';

export function BillingScreen() {
  const state = useCustomerState();
  const { enabled, userId } = useAccountScope();

  const query = useInfiniteQuery({
    queryKey: ['v1', 'my', userId, 'billing'],
    queryFn: ({ pageParam }) => fetchBilling(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined,
    enabled,
  });

  if (state.ready && !state.session) {
    return (
      <CustomerPage onBack={() => router.back()}>
        <SpaceEmpty
          icon="lock-closed-outline"
          title="Sign in required"
          body="Sign in to see your consultation payments and invoices."
          actionLabel="Sign in"
          onAction={() => router.push('/auth')}
        />
      </CustomerPage>
    );
  }

  const pages = query.data?.pages ?? [];
  const summary = pages[0]?.summary;
  const items = pages.flatMap((page) => page.items);

  return (
    <CustomerPage
      onBack={() => router.back()}
      refreshing={query.isRefetching && !query.isFetchingNextPage}
      onRefresh={enabled ? () => void query.refetch() : undefined}
    >
      <View style={styles.intro}>
        <Eyebrow label="Your account" />
        <Text style={styles.title} accessibilityRole="header">
          Billing &amp; invoices
        </Text>
        <Text style={styles.lead}>
          Track consultation payments and open invoice details from your YuktiOne account.
        </Text>
      </View>

      {!enabled ? (
        <SpaceEmpty
          icon="cloud-offline-outline"
          title="Not connected"
          body="Billing loads from your account once the app is connected to the server."
        />
      ) : query.isLoading ? (
        <RowSkeletons count={4} />
      ) : query.isError ? (
        <SpaceEmpty
          icon="cloud-offline-outline"
          title="Could not load billing"
          body={query.error.message}
          actionLabel="Try again"
          onAction={() => void query.refetch()}
        />
      ) : (
        <View style={styles.stack}>
          <View style={styles.summaryRow}>
            <SummaryChip label="Total paid" value={formatInr(summary?.total_paid)} />
            <SummaryChip label="Transactions" value={String(summary?.transaction_count ?? 0)} />
            <SummaryChip label="Services" value={String(summary?.unique_services ?? 0)} />
          </View>

          {items.length === 0 ? (
            <SpaceEmpty
              icon="receipt-outline"
              title="No transactions yet"
              body="Paid consultations will appear here with invoice details."
              actionLabel="Browse experts"
              onAction={() => router.push('/(tabs)/experts')}
            />
          ) : (
            items.map((item) => <BillingRow key={item.id} item={item} />)
          )}

          {query.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
              style={styles.more}
            >
              {query.isFetchingNextPage ? (
                <ActivityIndicator color={brand.plum} />
              ) : (
                <Text style={styles.moreText}>Load more</Text>
              )}
            </Pressable>
          ) : null}
        </View>
      )}
    </CustomerPage>
  );
}

export function BillingDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(params.id);
  const { enabled } = useAccountScope();
  const query = useQuery({
    queryKey: ['v1', 'my', 'billing', id],
    queryFn: () => fetchBillingItem(id),
    enabled: enabled && Number.isFinite(id) && id > 0,
  });
  const [pdfBusy, setPdfBusy] = useState<'view' | 'share' | null>(null);
  const [pdfBanner, setPdfBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const cachedPdf = useRef<InvoicePdfResult | null>(null);
  const inFlight = useRef(false);

  const ensurePdf = async (): Promise<InvoicePdfResult> => {
    if (cachedPdf.current?.fileName && cachedPdf.current.file.exists) {
      return cachedPdf.current;
    }
    const file = await downloadInvoicePdf(id, query.data?.invoice_no);
    cachedPdf.current = file;
    return file;
  };

  const runPdfAction = async (action: 'view' | 'share') => {
    if (inFlight.current || !query.data) return;
    inFlight.current = true;
    setPdfBusy(action);
    setPdfBanner(null);
    try {
      const file = await ensurePdf();
      if (action === 'view') {
        const mode = await viewInvoicePdf(file);
        setPdfBanner({
          tone: 'success',
          text: mode === 'preview' ? 'Invoice opened.' : 'Use the share sheet to open or save the PDF.',
        });
      } else {
        await shareInvoicePdf(file);
        setPdfBanner({ tone: 'success', text: 'Invoice ready to share or save.' });
      }
    } catch (error) {
      cachedPdf.current = null;
      setPdfBanner({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not download the invoice PDF.',
      });
    } finally {
      inFlight.current = false;
      setPdfBusy(null);
    }
  };

  return (
    <CustomerPage onBack={() => router.back()} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <View style={styles.intro}>
        <Eyebrow label="Invoice" />
        <Text style={styles.title} accessibilityRole="header">
          {query.data?.invoice_no ?? 'Invoice'}
        </Text>
        <Text style={styles.lead}>Same billing record as your YuktiOne website account.</Text>
      </View>
      {pdfBanner ? (
        <View
          style={[styles.banner, pdfBanner.tone === 'success' ? styles.bannerOk : styles.bannerBad]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Text style={[styles.bannerText, { color: pdfBanner.tone === 'success' ? '#23744D' : '#B22742' }]}>
            {pdfBanner.text}
          </Text>
        </View>
      ) : null}
      {query.isLoading ? (
        <RowSkeletons count={3} />
      ) : query.isError || !query.data ? (
        <SpaceEmpty
          icon="receipt-outline"
          title="Invoice not found"
          body={query.error?.message ?? 'This invoice is not available on your account.'}
          actionLabel="Back to billing"
          onAction={() => router.replace('/account/billing')}
        />
      ) : (
        <View style={styles.card}>
          <Line label="Amount" value={formatInr(query.data.amount)} strong />
          <Line label="Service" value={query.data.service_name ?? '—'} />
          <Line label="Professional" value={query.data.professional?.name ?? '—'} />
          <Line label="Plan" value={query.data.plan_type ?? '—'} />
          <Line label="Session" value={query.data.session_type ?? '—'} />
          <Line label="Payment" value={query.data.payment_status ?? query.data.paid_status ?? '—'} />
          <Line label="Status" value={query.data.status ?? '—'} />
          <Line label="Date" value={query.data.created_label ?? '—'} />
          {query.data.booking_date ? <Line label="Booking date" value={query.data.booking_date} /> : null}

          <View style={styles.pdfActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View invoice PDF"
              disabled={pdfBusy !== null}
              onPress={() => void runPdfAction('view')}
              style={[styles.pdfBtn, styles.pdfPrimary, pdfBusy !== null && styles.pdfDisabled]}
            >
              {pdfBusy === 'view' ? (
                <ActivityIndicator color={brand.white} />
              ) : (
                <>
                  <Ionicons name="document-text-outline" size={16} color={brand.white} />
                  <Text style={styles.pdfPrimaryText}>View PDF</Text>
                </>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share or save invoice PDF"
              disabled={pdfBusy !== null}
              onPress={() => void runPdfAction('share')}
              style={[styles.pdfBtn, styles.pdfSecondary, pdfBusy !== null && styles.pdfDisabled]}
            >
              {pdfBusy === 'share' ? (
                <ActivityIndicator color={brand.plum} />
              ) : (
                <>
                  <Ionicons name="share-outline" size={16} color={brand.plum} />
                  <Text style={styles.pdfSecondaryText}>Share / save</Text>
                </>
              )}
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/account/booking/[id]', params: { id: String(query.data!.id) } })
            }
            style={styles.openBooking}
          >
            <Text style={styles.openBookingText}>Open booking</Text>
            <Ionicons name="chevron-forward" size={16} color={brand.plum} />
          </Pressable>
        </View>
      )}
    </CustomerPage>
  );
}

function BillingRow({ item }: { item: BillingItem }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/account/billing/[id]', params: { id: String(item.id) } })}
      style={styles.card}
    >
      <View style={styles.rowTop}>
        <Text style={styles.itemTitle}>{item.service_name || 'Consultation'}</Text>
        <Text style={styles.amount}>{formatInr(item.amount)}</Text>
      </View>
      <Text style={styles.meta}>
        {item.invoice_no}
        {item.professional?.name ? ` · ${item.professional.name}` : ''}
      </Text>
      <Text style={styles.meta}>
        {[item.created_label, item.payment_status || item.paid_status].filter(Boolean).join(' · ')}
      </Text>
    </Pressable>
  );
}

function SummaryChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipLabel}>{label}</Text>
      <Text style={styles.chipValue}>{value}</Text>
    </View>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.line}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={[styles.lineValue, strong && styles.amount]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: brand.ink,
  },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },
  stack: { gap: 12 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexGrow: 1,
    minWidth: '30%',
    backgroundColor: brand.white,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.silver,
    padding: 12,
    gap: 4,
  },
  chipLabel: { fontFamily: customerFonts.medium, fontSize: 11, color: brand.grey },
  chipValue: { fontFamily: customerFonts.bold, fontSize: 15, color: brand.ink },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.silver,
    padding: 14,
    gap: 6,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  itemTitle: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  amount: { fontFamily: customerFonts.bold, fontSize: 15, color: brand.plum },
  meta: { fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
  more: { alignItems: 'center', paddingVertical: 12 },
  moreText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  lineLabel: { fontFamily: customerFonts.medium, fontSize: 13, color: brand.grey },
  lineValue: { flex: 1, textAlign: 'right', fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  openBooking: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: brand.plumSoft,
  },
  openBookingText: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  pdfActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  pdfBtn: {
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pdfPrimary: { backgroundColor: brand.plum },
  pdfSecondary: {
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.plum,
  },
  pdfDisabled: { opacity: 0.55 },
  pdfPrimaryText: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.white },
  pdfSecondaryText: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  banner: {
    borderRadius: 12,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerOk: { backgroundColor: '#E7F5EE', borderColor: '#BFE3CF' },
  bannerBad: { backgroundColor: '#FDECEE', borderColor: '#F3C1C9' },
  bannerText: { fontFamily: customerFonts.medium, fontSize: 13, lineHeight: 18 },
});

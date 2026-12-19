import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { fetchProfessionalAdditionalService, type AdditionalServiceDetails } from '@/services/api/professionalAdditionalServices';
import {
  downloadProfessionalAdditionalServiceInvoicePdf,
  downloadProfessionalCustomerInvoicePdf,
  downloadProfessionalInvoicePdf,
  fetchProfessionalInvoice,
  formatInr,
  saveInvoicePdf,
  type ConsultationInvoiceDetails,
} from '@/services/api/professionalBilling';
import { shareInvoicePdf, viewInvoicePdf, type InvoicePdfResult } from '@/services/api/invoicePdf';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalInvoiceDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string; kind?: string }>();
  const invoiceId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const kind = params.kind === 'additional' ? 'additional' : 'booking';
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<ConsultationInvoiceDetails | null>(null);
  const [service, setService] = useState<AdditionalServiceDetails | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!invoiceId) {
        setError('Invoice not found.');
        setLoading(false);
        return;
      }
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const session = await requireAcceptedProfessionalSession();
        if (!session.ok) {
          if (!session.redirected) setError(session.message);
          return;
        }
        if (kind === 'additional') {
          const result = await fetchProfessionalAdditionalService(invoiceId);
          if (!result.ok) {
            if (result.status === 401) {
              router.replace('/auth?role=professional');
              return;
            }
            setError(result.error.message ?? 'Could not load this invoice.');
            return;
          }
          setService(result.data.service);
          setBooking(null);
        } else {
          const result = await fetchProfessionalInvoice(invoiceId);
          if (!result.ok) {
            if (result.status === 401) {
              router.replace('/auth?role=professional');
              return;
            }
            setError(result.error.message ?? 'Could not load this invoice.');
            return;
          }
          setBooking(result.data.invoice);
          setService(null);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [invoiceId, kind],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const runPdf = async (loader: () => Promise<InvoicePdfResult>, action: 'preview' | 'save' | 'share') => {
    if (busy) return;
    setBusy(true);
    try {
      const file = await loader();
      if (action === 'preview') {
        const mode = await viewInvoicePdf(file);
        setToast({ tone: 'success', message: mode === 'preview' ? 'Invoice opened.' : 'Invoice ready to share.' });
      } else if (action === 'save') {
        await saveInvoicePdf(file);
        setToast({ tone: 'success', message: 'Invoice saved on this device.' });
      } else {
        await shareInvoicePdf(file);
        setToast({ tone: 'success', message: 'Invoice ready to share.' });
      }
    } catch (caught) {
      setToast({ tone: 'error', message: caught instanceof Error ? caught.message : 'Could not open this invoice.' });
    } finally {
      setBusy(false);
    }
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
        <AppHeader title="Invoice details" subtitle="Read-only payment and tax breakdown" onBack={() => goBackProfessional('/professional/billing')} />
        {loading && !booking && !service ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !booking && !service ? (
          <EmptyState title="Could not load invoice" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
        ) : null}

        {booking ? (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>{booking.service_name || 'Consultation'}</Text>
              <Text style={styles.badge}>{booking.professional_invoice_no}</Text>
              <Text style={styles.meta}>Customer invoice {booking.customer_invoice_no}</Text>
              <Text style={styles.meta}>Booking #{booking.id}</Text>
              <Text style={styles.meta}>Invoice date {booking.invoice_date || booking.created_label || '—'}</Text>
              <Text style={styles.meta}>Payment status {booking.payment_status || '—'} · Paid status {booking.paid_status || 'unpaid'}</Text>
              <Text style={styles.meta}>{booking.captured ? 'Counted in captured earnings' : 'Not counted in captured earnings'}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.section}>Customer</Text>
              <Text style={styles.body}>{booking.customer.name}</Text>
              <Text style={styles.meta}>{booking.customer.email || '—'}</Text>
              <Text style={styles.meta}>{booking.customer.phone || '—'}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.section}>Financial breakdown</Text>
              <Text style={styles.meta}>Gross {formatInr(booking.customer_amount)}</Text>
              <Text style={styles.meta}>Base amount {formatInr(booking.base_amount_calc)}</Text>
              <Text style={styles.meta}>GST {formatInr(booking.customer_gst)}</Text>
              <Text style={styles.meta}>Platform fee {formatInr(booking.platform_fee)}</Text>
              <Text style={styles.meta}>Fee CGST {formatInr(booking.platform_cgst)}</Text>
              <Text style={styles.meta}>Fee SGST {formatInr(booking.platform_sgst)}</Text>
              <Text style={styles.meta}>Deductions {formatInr(booking.total_platform_cut)}</Text>
              <Text style={styles.body}>Your earnings {formatInr(booking.professional_earning)}</Text>
              {booking.transaction_number ? <Text style={styles.meta}>Transaction {booking.transaction_number}</Text> : null}
              {booking.paid_date ? <Text style={styles.meta}>Paid date {booking.paid_date}</Text> : null}
            </View>
            <PrimaryButton
              label={busy ? 'Preparing…' : 'Preview your invoice'}
              onPress={() => void runPdf(() => downloadProfessionalInvoicePdf(booking.id, booking.professional_invoice_no), 'preview')}
            />
            <PrimaryButton
              label="Save your invoice"
              onPress={() => void runPdf(() => downloadProfessionalInvoicePdf(booking.id, booking.professional_invoice_no), 'save')}
            />
            <PrimaryButton
              label="Share your invoice"
              onPress={() => void runPdf(() => downloadProfessionalInvoicePdf(booking.id, booking.professional_invoice_no), 'share')}
            />
            <PrimaryButton
              label="Preview customer invoice"
              onPress={() => void runPdf(() => downloadProfessionalCustomerInvoicePdf(booking.id, booking.customer_invoice_no), 'preview')}
            />
            <PrimaryButton
              label="Share customer invoice"
              onPress={() => void runPdf(() => downloadProfessionalCustomerInvoicePdf(booking.id, booking.customer_invoice_no), 'share')}
            />
          </>
        ) : null}

        {service ? (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>{service.service_name}</Text>
              <Text style={styles.badge}>{service.status_label}</Text>
              <Text style={styles.meta}>Booking #{service.booking_id}</Text>
              <Text style={styles.meta}>Payment {service.payment_status || '—'}</Text>
              <Text style={styles.meta}>Consultation {service.consulting_status || '—'}</Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.section}>Price and earnings</Text>
              <Text style={styles.meta}>Base {formatInr(service.effective_base_price)}</Text>
              <Text style={styles.meta}>GST {formatInr(service.gst_total)}</Text>
              <Text style={styles.meta}>Total {formatInr(service.effective_total_price)}</Text>
              <Text style={styles.meta}>Platform margin {service.earnings.service_request_margin.toFixed(2)}%</Text>
              <Text style={styles.meta}>Commission {formatInr(service.earnings.platform_commission)}</Text>
              <Text style={styles.body}>Your earnings {formatInr(service.earnings.professional_final_amount)}</Text>
            </View>
            {service.actions.invoice_available ? (
              <>
                <PrimaryButton
                  label={busy ? 'Preparing…' : 'Preview invoice'}
                  onPress={() => void runPdf(() => downloadProfessionalAdditionalServiceInvoicePdf(service.id), 'preview')}
                />
                <PrimaryButton
                  label="Save invoice"
                  onPress={() => void runPdf(() => downloadProfessionalAdditionalServiceInvoicePdf(service.id), 'save')}
                />
                <PrimaryButton
                  label="Share invoice"
                  onPress={() => void runPdf(() => downloadProfessionalAdditionalServiceInvoicePdf(service.id), 'share')}
                />
              </>
            ) : (
              <EmptyState title="Invoice not available" description="Additional service invoices are available after completion and payment." />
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
  content: { gap: 12, paddingBottom: 96 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  title: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  section: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  body: { fontFamily: customerFonts.medium, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
});

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { shareInvoicePdf, viewInvoicePdf } from '@/services/api/invoicePdf';
import {
  completeAdditionalServiceConsultation,
  startAdditionalServiceConsultation,
  downloadProfessionalAdditionalServiceInvoice,
  fetchProfessionalAdditionalService,
  markAdditionalServiceCompleted,
  respondAdditionalServiceNegotiation,
  setAdditionalServiceDeliveryDate,
  updateAdditionalServiceDeliveryDate,
  updateAdditionalServicePrice,
  type AdditionalServiceDetails,
} from '@/services/api/professionalAdditionalServices';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

function money(value?: number | null) {
  return value == null ? '—' : `₹${value.toFixed(2)}`;
}

export default function ProfessionalAdditionalServiceDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const serviceId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [service, setService] = useState<AdditionalServiceDetails | null>(null);
  const [finalPrice, setFinalPrice] = useState('');
  const [response, setResponse] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [priceReason, setPriceReason] = useState('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryReason, setDeliveryReason] = useState('');
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async () => {
    if (!serviceId) {
      setError('Additional service not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchProfessionalAdditionalService(serviceId);
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load this service.');
        return;
      }
      setService(result.data.service);
      setFinalPrice(result.data.service.user_negotiated_price != null ? String(result.data.service.user_negotiated_price) : '');
      setNewPrice(String(result.data.service.final_price));
      setDeliveryDate(result.data.service.delivery_date || '');
    } finally {
      setLoading(false);
    }
  }, [serviceId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const run = async (action: () => Promise<{ ok: boolean; error?: { message?: string }; data?: { message?: string; service?: AdditionalServiceDetails } }>) => {
    setSaving(true);
    const result = await action();
    setSaving(false);
    if (!result.ok) {
      setToast({ tone: 'error', message: result.error?.message ?? 'Could not update this service.' });
      return;
    }
    if (result.data?.service) setService(result.data.service);
    else await load();
    setToast({ tone: 'success', message: result.data?.message ?? 'Service updated.' });
  };

  const confirm = (title: string, message: string, onConfirm: () => void) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: onConfirm },
    ]);
  };

  const openInvoice = async (mode: 'preview' | 'share') => {
    if (!serviceId) return;
    try {
      const file = await downloadProfessionalAdditionalServiceInvoice(serviceId);
      if (mode === 'preview') await viewInvoicePdf(file);
      else await shareInvoicePdf(file);
    } catch (caught) {
      setToast({ tone: 'error', message: caught instanceof Error ? caught.message : 'Could not open this invoice.' });
    }
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded keyboardAware contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Service details" subtitle="Negotiation, payment and delivery" onBack={() => goBackProfessional('/professional/additional-services')} />
        {loading && !service ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !service ? (
          <EmptyState title="Could not load service" description={error} actionLabel="Try again" onAction={() => void load()} tone="alert" />
        ) : null}
        {service ? (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>{service.service_name}</Text>
              <Text style={styles.badge}>{service.status_label}</Text>
              <Text style={styles.body}>{service.reason}</Text>
              <Text style={styles.meta}>Booking #{service.booking_id}</Text>
              <Text style={styles.meta}>Payment: {service.payment_status || '—'}</Text>
              {service.delivery_date ? <Text style={styles.meta}>Delivery: {service.delivery_date}</Text> : null}
              {service.admin_reason ? <Text style={styles.body}>Rejection: {service.admin_reason}</Text> : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.section}>Price and earnings</Text>
              <Text style={styles.meta}>Base {money(service.effective_base_price)}</Text>
              <Text style={styles.meta}>GST {money(service.gst_total)} · CGST {money(service.cgst)} · SGST {money(service.sgst)}</Text>
              <Text style={styles.body}>Agreed amount {money(service.effective_total_price)}</Text>
              <Text style={styles.meta}>Platform margin {service.earnings.service_request_margin.toFixed(2)}%</Text>
              <Text style={styles.meta}>Commission {money(service.earnings.platform_commission)}</Text>
              <Text style={styles.body}>Your earnings {money(service.earnings.professional_final_amount)}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.section}>Negotiation history</Text>
              <Text style={styles.meta}>Status: {service.negotiation_status || 'none'}</Text>
              {service.user_negotiated_price != null ? (
                <Text style={styles.body}>Customer requested {money(service.user_negotiated_price)}</Text>
              ) : (
                <Text style={styles.meta}>No customer negotiation yet.</Text>
              )}
              {service.user_negotiation_reason ? <Text style={styles.meta}>{service.user_negotiation_reason}</Text> : null}
              {service.admin_final_negotiated_price != null ? (
                <Text style={styles.body}>Final negotiated {money(service.admin_final_negotiated_price)}</Text>
              ) : null}
              {service.admin_negotiation_response ? <Text style={styles.meta}>{service.admin_negotiation_response}</Text> : null}
              {service.price_history.map((entry, index) => (
                <Text key={index} style={styles.meta}>
                  {String(entry.source || 'price')} · {String(entry.new_base_price ?? '')}
                </Text>
              ))}
            </View>

            {service.customer ? (
              <View style={styles.card}>
                <Text style={styles.section}>Customer</Text>
                <Text style={styles.body}>{service.customer.name}</Text>
                <Text style={styles.meta}>{service.customer.email}</Text>
                <Text style={styles.meta}>{service.customer.phone || '—'}</Text>
              </View>
            ) : null}

            {service.actions.can_respond_negotiation ? (
              <View style={styles.card}>
                <Text style={styles.section}>Respond to negotiation</Text>
                <FormInput label="Your final price (₹)" value={finalPrice} onChangeText={setFinalPrice} keyboardType="decimal-pad" />
                <FormInput label="Your response" value={response} onChangeText={setResponse} multiline />
                <Text style={styles.meta}>Minimum {money(service.min_professional_price)}</Text>
                <PrimaryButton
                  label={saving ? 'Sending…' : 'Send response'}
                  onPress={() =>
                    confirm('Send negotiation response?', 'The customer will be notified of this price.', () => {
                      if (!serviceId) return;
                      void hapticSelection();
                      void run(() => respondAdditionalServiceNegotiation(serviceId, Number(finalPrice), response.trim()));
                    })
                  }
                />
              </View>
            ) : null}

            {service.actions.can_update_price ? (
              <View style={styles.card}>
                <Text style={styles.section}>Update service price</Text>
                <FormInput label="New price (₹)" value={newPrice} onChangeText={setNewPrice} keyboardType="decimal-pad" />
                <FormInput label="Reason" value={priceReason} onChangeText={setPriceReason} multiline />
                <PrimaryButton
                  label={saving ? 'Updating…' : 'Update price'}
                  onPress={() =>
                    confirm('Update this price?', 'The customer will be notified of the new amount.', () => {
                      if (!serviceId) return;
                      void run(() => updateAdditionalServicePrice(serviceId, Number(newPrice), priceReason.trim()));
                    })
                  }
                />
              </View>
            ) : null}

            {service.actions.can_set_delivery_date || service.actions.can_update_delivery_date ? (
              <View style={styles.card}>
                <Text style={styles.section}>{service.actions.can_set_delivery_date ? 'Set delivery date' : 'Update delivery date'}</Text>
                <FormInput label="Delivery date" value={deliveryDate} onChangeText={setDeliveryDate} placeholder="YYYY-MM-DD" />
                <FormInput label="Reason" value={deliveryReason} onChangeText={setDeliveryReason} multiline />
                <PrimaryButton
                  label={saving ? 'Saving…' : service.actions.can_set_delivery_date ? 'Set delivery date' : 'Update delivery date'}
                  onPress={() => {
                    if (!serviceId) return;
                    if (service.actions.can_set_delivery_date) {
                      void run(() => setAdditionalServiceDeliveryDate(serviceId, deliveryDate.trim(), deliveryReason.trim()));
                    } else {
                      void run(() => updateAdditionalServiceDeliveryDate(serviceId, deliveryDate.trim(), deliveryReason.trim()));
                    }
                  }}
                />
              </View>
            ) : null}

            {service.actions.can_start_consultation ? (
              <PrimaryButton
                label="Start consultation"
                onPress={() =>
                  confirm('Start consultation?', 'The customer and admin team will be notified.', () => {
                    if (serviceId) void run(() => startAdditionalServiceConsultation(serviceId));
                  })
                }
              />
            ) : null}

            {service.actions.can_mark_completed ? (
              <PrimaryButton
                label="Mark completed"
                onPress={() =>
                  confirm('Mark consultation completed?', 'The customer will be asked to confirm.', () => {
                    if (serviceId) void run(() => markAdditionalServiceCompleted(serviceId));
                  })
                }
              />
            ) : null}

            {service.actions.can_complete_consultation ? (
              <PrimaryButton
                label="Complete consultation"
                onPress={() =>
                  confirm('Complete consultation?', 'This is available after the delivery date has passed.', () => {
                    if (serviceId) void run(() => completeAdditionalServiceConsultation(serviceId));
                  })
                }
              />
            ) : null}

            {service.actions.invoice_available ? (
              <>
                <PrimaryButton label="Preview invoice" onPress={() => void openInvoice('preview')} />
                <PrimaryButton label="Share invoice" onPress={() => void openInvoice('share')} />
              </>
            ) : null}

            {service.booking_id ? (
              <PrimaryButton
                label="Open related booking"
                onPress={() => router.push({ pathname: '/professional/booking-details', params: { id: String(service.booking_id) } })}
              />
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
  title: { fontFamily: customerFonts.semibold, fontSize: 20, color: brand.ink },
  section: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

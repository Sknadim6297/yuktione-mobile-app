import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  createProfessionalAdditionalService,
  fetchAdditionalServiceCreateOptions,
  quoteAdditionalService,
  type EligibleBooking,
} from '@/services/api/professionalAdditionalServices';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalAdditionalServiceFormScreen() {
  const params = useLocalSearchParams<{ bookingId?: string }>();
  const presetBookingId = params.bookingId && /^\d+$/.test(params.bookingId) ? Number(params.bookingId) : undefined;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookings, setBookings] = useState<EligibleBooking[]>([]);
  const [bookingId, setBookingId] = useState<number | null>(presetBookingId ?? null);
  const [serviceName, setServiceName] = useState('');
  const [reason, setReason] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [quote, setQuote] = useState<{ cgst: number; sgst: number; total_price: number } | null>(null);
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchAdditionalServiceCreateOptions(presetBookingId);
      if (!result.ok) {
        setError(result.error.message ?? 'Could not load eligible bookings.');
        return;
      }
      setBookings(result.data.bookings);
      if (result.data.selected_booking) setBookingId(result.data.selected_booking.id);
    } finally {
      setLoading(false);
    }
  }, [presetBookingId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const amount = Number(basePrice);
    if (!Number.isFinite(amount) || amount < 0 || basePrice.trim() === '') {
      setQuote(null);
      return;
    }
    const timer = setTimeout(() => {
      void quoteAdditionalService(amount).then((result) => {
        if (result.ok) setQuote(result.data.quote);
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [basePrice]);

  const submit = async () => {
    if (!bookingId) {
      setToast({ tone: 'error', message: 'Choose an eligible booking.' });
      return;
    }
    setSaving(true);
    const result = await createProfessionalAdditionalService({
      booking_id: bookingId,
      service_name: serviceName.trim(),
      reason: reason.trim(),
      base_price: Number(basePrice),
    });
    setSaving(false);
    if (!result.ok) {
      setToast({ tone: 'error', message: result.error.message ?? 'Could not create this service.' });
      return;
    }
    setToast({ tone: 'success', message: result.data.message ?? 'Additional service created.' });
    const id = result.data.service?.id;
    if (id) router.replace({ pathname: '/professional/additional-service-details', params: { id: String(id) } });
    else router.replace('/professional/additional-services');
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded keyboardAware contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Create additional service" subtitle="Same request as the website" onBack={() => goBackProfessional('/professional/additional-services')} />
        {loading ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error ? <EmptyState title="Could not load form" description={error} actionLabel="Try again" onAction={() => void load()} tone="alert" /> : null}
        {!loading && !error ? (
          <>
            <Text style={styles.label}>Eligible booking</Text>
            {bookings.length === 0 ? (
              <EmptyState title="No eligible bookings" description="A non-cancelled booking is required." />
            ) : (
              bookings.map((booking) => (
                <Pressable
                  key={booking.id}
                  style={[styles.card, bookingId === booking.id && styles.cardActive]}
                  onPress={() => {
                    void hapticSelection();
                    setBookingId(booking.id);
                  }}
                >
                  <Text style={styles.title}>#{booking.id} · {booking.customer_name || 'Customer'}</Text>
                  <Text style={styles.meta}>{booking.service_name || 'Booking'} · {booking.booking_date || 'Date not set'}</Text>
                </Pressable>
              ))
            )}
            <FormInput label="Service name" value={serviceName} onChangeText={setServiceName} placeholder="Enter service name" />
            <FormInput label="Reason" value={reason} onChangeText={setReason} placeholder="Explain why this additional service is needed" multiline />
            <FormInput label="Base price (₹)" value={basePrice} onChangeText={setBasePrice} placeholder="0.00" keyboardType="decimal-pad" />
            {quote ? (
              <View style={styles.card}>
                <Text style={styles.meta}>CGST ₹{quote.cgst.toFixed(2)} · SGST ₹{quote.sgst.toFixed(2)}</Text>
                <Text style={styles.title}>Total ₹{quote.total_price.toFixed(2)}</Text>
              </View>
            ) : null}
            <PrimaryButton label={saving ? 'Creating…' : 'Create service'} onPress={() => void submit()} />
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
  label: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: brand.divider,
  },
  cardActive: { borderColor: brand.plum, backgroundColor: brand.plumSoft },
  title: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

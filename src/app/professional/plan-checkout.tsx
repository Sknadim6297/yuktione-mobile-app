import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { openNativePlanCheckout, planCheckoutLimitation } from '@/features/professional/plans/nativeCheckout';
import { pickImageUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import {
  createProfessionalPlanOrder,
  fetchProfessionalPlan,
  fetchProfessionalPlanPurchase,
  markProfessionalPlanPurchaseFailed,
  submitProfessionalManualPlan,
  verifyProfessionalPlanPayment,
  type ProfessionalPlanDetailsResponse,
} from '@/services/api/professionalPlans';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalPlanCheckoutScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const planId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<ProfessionalPlanDetailsResponse | null>(null);
  const [purchaseId, setPurchaseId] = useState<number | null>(null);
  const [screenshot, setScreenshot] = useState<PickedUpload | null>(null);
  const [phase, setPhase] = useState<'summary' | 'processing' | 'success' | 'failure'>('summary');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<ProfessionalToastState>(null);
  const limitation = planCheckoutLimitation();

  const load = useCallback(async () => {
    if (!planId) {
      setError('Plan not found.');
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
      const result = await fetchProfessionalPlan(planId);
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load this plan.');
        return;
      }
      setPayload(result.data);
    } finally {
      setLoading(false);
    }
  }, [planId]);

  const refreshPurchase = useCallback(async () => {
    if (!purchaseId) return;
    const result = await fetchProfessionalPlanPurchase(purchaseId);
    if (!result.ok) return;
    if (result.data.purchase.payment_status === 'success') {
      setPhase('success');
      setStatusMessage('Payment successful! Your plan is now active.');
    }
  }, [purchaseId]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void refreshPurchase();
      });
      return () => sub.remove();
    }, [load, refreshPurchase]),
  );

  const startRazorpay = async () => {
    if (!planId || busy || limitation) return;
    setBusy(true);
    setPhase('processing');
    setStatusMessage('Creating a secure payment order…');
    try {
      const order = await createProfessionalPlanOrder(planId);
      if (!order.ok) {
        setPhase('failure');
        setStatusMessage(order.error.message ?? 'Could not create a payment order.');
        return;
      }
      setPurchaseId(order.data.purchase.id);
      const checkout = await openNativePlanCheckout({
        key: order.data.order.key,
        amount: order.data.order.amount,
        currency: order.data.order.currency,
        name: order.data.order.name,
        description: order.data.order.description,
        order_id: order.data.order.id,
        prefill: order.data.order.prefill,
      });
      if (!checkout.ok) {
        setPhase(checkout.reason === 'cancelled' ? 'summary' : 'failure');
        setStatusMessage(checkout.message);
        if (checkout.reason === 'failed') {
          await markProfessionalPlanPurchaseFailed(order.data.purchase.id);
        }
        return;
      }
      const verified = await verifyProfessionalPlanPayment({
        razorpay_payment_id: checkout.razorpay_payment_id,
        razorpay_order_id: checkout.razorpay_order_id,
        razorpay_signature: checkout.razorpay_signature,
        purchase_id: order.data.purchase.id,
      });
      if (!verified.ok) {
        setPhase('failure');
        setStatusMessage(verified.error.message ?? 'Payment verification failed.');
        return;
      }
      setPhase('success');
      setStatusMessage(verified.data.message ?? 'Payment successful! Your plan is now active.');
    } finally {
      setBusy(false);
    }
  };

  const submitManual = async () => {
    if (!planId || busy) return;
    setBusy(true);
    setPhase('processing');
    try {
      const result = await submitProfessionalManualPlan(planId, screenshot);
      if (!result.ok) {
        setPhase('failure');
        setStatusMessage(result.error.message ?? 'Could not submit this request.');
        return;
      }
      setPurchaseId(result.data.purchase?.id ?? null);
      setPhase('success');
      setStatusMessage(result.data.message ?? 'Your purchase request has been submitted. Please wait for admin approval.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Secure payment" subtitle="Order summary from the server" onBack={() => goBackProfessional('/professional/plans')} />
        {loading && !payload ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error && !payload ? (
          <EmptyState title="Could not load plan" description={error} actionLabel="Try again" onAction={() => void load()} tone="alert" />
        ) : null}

        {payload ? (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>{payload.plan.name}</Text>
              <Text style={styles.price}>{payload.payable.formatted}</Text>
              <Text style={styles.meta}>{payload.plan.validity_label}</Text>
              <Text style={styles.meta}>Payable amount {payload.payable.formatted}</Text>
              <Text style={styles.meta}>GST {payload.payable.gst.toFixed(2)} · calculated on the server</Text>
              {payload.plan.features.map((feature) => (
                <Text key={feature} style={styles.body}>
                  {feature}
                </Text>
              ))}
            </View>

            {phase === 'processing' ? (
              <View style={styles.card}>
                <Text style={styles.section}>Processing</Text>
                <Text style={styles.meta}>{statusMessage || 'Please wait…'}</Text>
              </View>
            ) : null}
            {phase === 'success' ? (
              <View style={styles.card}>
                <Text style={styles.section}>Request recorded</Text>
                <Text style={styles.body}>{statusMessage}</Text>
                <PrimaryButton label="View my plan" onPress={() => router.replace('/professional/plan')} />
              </View>
            ) : null}
            {phase === 'failure' ? (
              <View style={styles.card}>
                <Text style={styles.section}>Payment not completed</Text>
                <Text style={styles.meta}>{statusMessage}</Text>
                <PrimaryButton label="Retry" onPress={() => setPhase('summary')} />
              </View>
            ) : null}

            {phase === 'summary' ? (
              <>
                {limitation ? (
                  <View style={styles.card}>
                    <Text style={styles.section}>Razorpay checkout unavailable</Text>
                    <Text style={styles.meta}>{limitation}</Text>
                    <Text style={styles.meta}>A plan is never activated from a mobile success callback alone.</Text>
                  </View>
                ) : null}
                {limitation ? (
                  <PrimaryButton label="Razorpay checkout unavailable" onPress={() => undefined} disabled />
                ) : (
                  <PrimaryButton label={busy ? 'Please wait…' : 'Pay with Razorpay'} onPress={() => void startRazorpay()} />
                )}
                <PrimaryButton
                  label={screenshot ? 'Receipt selected' : 'Add optional payment receipt'}
                  onPress={() => {
                    void pickImageUpload().then((file) => {
                      if (file) {
                        setScreenshot(file);
                        setToast({ tone: 'success', message: 'Receipt attached.' });
                      }
                    });
                  }}
                />
                <PrimaryButton label="Submit manual payment request" onPress={() => void submitManual()} />
              </>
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
  title: { fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  section: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  price: { fontFamily: customerFonts.semibold, fontSize: 22, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

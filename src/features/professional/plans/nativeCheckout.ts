import { Platform } from 'react-native';

export type NativePlanCheckoutResult =
  | {
      ok: true;
      razorpay_payment_id: string;
      razorpay_order_id: string;
      razorpay_signature: string;
    }
  | { ok: false; reason: 'unavailable' | 'cancelled' | 'failed' | 'policy'; message: string };

type RazorpayNativeModule = {
  open: (options: Record<string, unknown>) => Promise<{
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }>;
};

/**
 * Professional subscriptions are digital memberships.
 * Store builds must use platform billing. This Expo app also cannot load the
 * Razorpay native SDK in Expo Go, and Phase 14 forbids a WebView fallback.
 */
export function planCheckoutLimitation(): string | null {
  if (Platform.OS === 'ios') {
    return 'App Store policy requires Apple in-app purchase for digital professional subscriptions. Razorpay checkout is not opened on iOS.';
  }
  if (Platform.OS === 'android') {
    return 'Google Play policy requires Play Billing for digital professional subscriptions sold through the store. Razorpay checkout is not opened on Android store builds.';
  }
  return 'Native Razorpay checkout is unavailable in this Expo runtime. A custom development build with the Razorpay SDK is required, and store distribution still needs platform billing for digital plans.';
}

export async function openNativePlanCheckout(order: {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; contact: string };
}): Promise<NativePlanCheckoutResult> {
  const limitation = planCheckoutLimitation();
  if (limitation) {
    return { ok: false, reason: 'policy', message: limitation };
  }

  try {
    // Optional native module. It is not installed in this Expo Go project.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const RazorpayCheckout = require('react-native-razorpay').default as RazorpayNativeModule;
    const payment = await RazorpayCheckout.open({
      key: order.key,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: order.description,
      order_id: order.order_id,
      prefill: order.prefill,
    });
    if (!payment?.razorpay_payment_id || !payment.razorpay_signature) {
      return { ok: false, reason: 'failed', message: 'Payment confirmation was incomplete.' };
    }
    return { ok: true, ...payment };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Payment was cancelled or failed.';
    if (/cancel/i.test(message)) {
      return { ok: false, reason: 'cancelled', message: 'Payment was cancelled.' };
    }
    return { ok: false, reason: 'unavailable', message };
  }
}

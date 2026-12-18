import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect } from 'react';

import {
  extractReferralCodeFromUrl,
  setCapturedReferralCode,
} from '@/features/referrals/referralCaptureStore';

/**
 * Capture referral codes from yuktione://r/{code} and https …/r/{code} links,
 * then open the native invite screen. Does not grant rewards.
 */
export function useReferralDeepLinks(): void {
  useEffect(() => {
    const handle = async (url: string | null) => {
      if (!url) return;
      const code = extractReferralCodeFromUrl(url);
      if (!code) return;
      await setCapturedReferralCode(code);
      router.push({ pathname: '/r/[code]', params: { code } });
    };

    void Linking.getInitialURL().then((url) => void handle(url));
    const sub = Linking.addEventListener('url', (event) => {
      void handle(event.url);
    });
    return () => sub.remove();
  }, []);
}

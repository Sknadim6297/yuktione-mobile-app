import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'yuktione.referral.capture.code';
const memory = { code: null as string | null };

function canUseSecureStore(): boolean {
  return Platform.OS !== 'web';
}

export async function setCapturedReferralCode(code: string): Promise<void> {
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6,32}$/.test(normalized)) return;
  memory.code = normalized;
  if (canUseSecureStore()) {
    await SecureStore.setItemAsync(KEY, normalized);
  }
}

export async function getCapturedReferralCode(): Promise<string | null> {
  if (memory.code) return memory.code;
  if (!canUseSecureStore()) return null;
  const stored = await SecureStore.getItemAsync(KEY);
  if (!stored || !/^[A-Z0-9]{6,32}$/.test(stored)) return null;
  memory.code = stored;
  return stored;
}

export async function clearCapturedReferralCode(): Promise<void> {
  memory.code = null;
  if (canUseSecureStore()) {
    await SecureStore.deleteItemAsync(KEY);
  }
}

/** Aliases used by registration / password completion. */
export const setPendingReferralCode = setCapturedReferralCode;
export const getPendingReferralCode = getCapturedReferralCode;
export const clearPendingReferralCode = clearCapturedReferralCode;

/** Extract a referral code from yuktione:// or https://…/r/{code} URLs. */
export function extractReferralCodeFromUrl(url: string): string | null {
  try {
    const trimmed = url.trim();
    const match =
      trimmed.match(/[/:]r\/([A-Za-z0-9]{6,32})(?:[/?#]|$)/i) ??
      trimmed.match(/[?&](?:ref|referral_code|code)=([A-Za-z0-9]{6,32})(?:[&#]|$)/i);
    return match?.[1] ? match[1].toUpperCase() : null;
  } catch {
    return null;
  }
}

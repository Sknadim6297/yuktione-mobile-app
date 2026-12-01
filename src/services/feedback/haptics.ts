import * as Haptics from 'expo-haptics';
import { AccessibilityInfo, Platform } from 'react-native';

import { useReducedMotion } from '@/hooks/useReducedMotion';

let reduceMotionCached = false;

if (Platform.OS !== 'web') {
  void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
    reduceMotionCached = enabled;
  });
  AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
    reduceMotionCached = enabled;
  });
}

function canHaptic(): boolean {
  return Platform.OS !== 'web' && !reduceMotionCached;
}

/** Light confirmation for a primary action. No-op on web and when motion is reduced. */
export async function hapticSelection(): Promise<void> {
  if (!canHaptic()) return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Haptics are optional feedback.
  }
}

export async function hapticSuccess(): Promise<void> {
  if (!canHaptic()) return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Haptics are optional feedback.
  }
}

export async function hapticWarning(): Promise<void> {
  if (!canHaptic()) return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Haptics are optional feedback.
  }
}

/** Hook wrapper so callers can skip haptics when the user prefers reduced motion. */
export function useHapticPress() {
  const reduceMotion = useReducedMotion();
  return () => {
    if (reduceMotion) return;
    void hapticSelection();
  };
}

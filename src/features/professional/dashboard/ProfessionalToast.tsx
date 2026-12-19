import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { brand, customerFonts } from '@/theme';

export type ProfessionalToastState = {
  tone: 'success' | 'error';
  message: string;
} | null;

export function ProfessionalToast({
  toast,
  onHide,
}: {
  toast: ProfessionalToastState;
  onHide: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onHide, 2600);
    return () => clearTimeout(timer);
  }, [toast, onHide]);

  if (!toast) return null;

  return (
    <View
      pointerEvents="none"
      style={[styles.wrap, toast.tone === 'error' ? styles.error : styles.success]}
      accessibilityLiveRegion="polite"
    >
      <Text style={styles.text}>{toast.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 88,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  success: {
    backgroundColor: brand.plum,
  },
  error: {
    backgroundColor: brand.ink,
  },
  text: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.white,
    textAlign: 'center',
  },
});

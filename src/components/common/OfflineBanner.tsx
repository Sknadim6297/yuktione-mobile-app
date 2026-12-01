import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { brand, customerFonts } from '@/theme';

type Props = {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
};

/** Compact inline banner for network / server failures with optional retry. */
export function OfflineBanner({ message, onRetry, retryLabel = 'Try again' }: Props) {
  return (
    <View style={styles.wrap} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={18} color="#B22742" />
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={styles.retryText}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#F3C3CD',
    backgroundColor: '#FDECEF',
  },
  message: {
    flex: 1,
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: '#B22742',
  },
  retry: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  retryText: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.plum,
  },
});
import { type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { FadeInView } from '@/components/motion';
import { brand } from '@/theme';

export type AnimatedCardProps = {
  children: ReactNode;
  delayMs?: number;
  style?: StyleProp<ViewStyle>;
};

/** Soft surface card with optional entrance fade. */
export function AnimatedCard({ children, delayMs = 0, style }: AnimatedCardProps) {
  return (
    <FadeInView delayMs={delayMs} style={[styles.card, style]}>
      {children}
    </FadeInView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: brand.white,
    borderRadius: 14,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
});

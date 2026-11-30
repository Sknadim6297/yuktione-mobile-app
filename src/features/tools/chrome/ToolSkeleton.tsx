import { StyleSheet, View } from 'react-native';

import { FadeInView } from '@/components/motion';
import { brand, toolPalette } from '@/theme';

/** Quiet loading skeleton for tool screens — no pulsing animation. */
export function ToolSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <FadeInView delayMs={40} style={styles.wrap}>
      <View style={styles.hero} />
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={[styles.row, index % 2 === 0 ? styles.rowWide : styles.rowMid]} />
      ))}
    </FadeInView>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, paddingTop: 8 },
  hero: {
    height: 72,
    borderRadius: 16,
    backgroundColor: brand.plumSoft,
  },
  row: {
    height: 48,
    borderRadius: 12,
    backgroundColor: toolPalette.mint,
  },
  rowWide: { width: '100%' },
  rowMid: { width: '72%' },
});

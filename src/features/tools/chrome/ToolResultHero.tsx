import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FadeInView } from '@/components/motion';
import { customerFonts, toolPalette } from '@/theme';

/** One rich result moment — summary strip + optional children (cards, actions). */
export function ToolResultHero({
  summary,
  children,
  delayMs = 0,
}: {
  summary?: string;
  children?: ReactNode;
  delayMs?: number;
}) {
  return (
    <FadeInView delayMs={delayMs} style={styles.stack}>
      {summary ? (
        <View style={styles.hero} accessibilityRole="summary">
          <Text style={styles.summary}>{summary}</Text>
        </View>
      ) : null}
      {children}
    </FadeInView>
  );
}

export function ToolResultCard({
  title,
  children,
  accent = 'mint',
}: {
  title: string;
  children: ReactNode;
  accent?: 'mint' | 'plain';
}) {
  return (
    <View style={[styles.card, accent === 'mint' ? styles.cardMint : null]}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  hero: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: toolPalette.mint,
    borderWidth: 1,
    borderColor: toolPalette.mintDeep,
  },
  summary: {
    fontFamily: customerFonts.medium,
    fontSize: 17,
    lineHeight: 24,
    color: toolPalette.tealDark,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    gap: 8,
    backgroundColor: toolPalette.white,
    borderWidth: 1,
    borderColor: toolPalette.line,
  },
  cardMint: {
    borderColor: toolPalette.mintDeep,
    backgroundColor: toolPalette.mint,
  },
  cardTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 17,
    color: toolPalette.navy,
  },
});
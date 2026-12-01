import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import { brand, customerFonts } from '@/theme';

/**
 * Editorial phrase with the YuktiOne plum underline signature.
 * Use on one meaningful phrase per screen, not on every label.
 */
export function SignaturePhrase({
  children,
  style,
  accessibilityRole = 'header',
}: {
  children: string;
  style?: TextStyle;
  accessibilityRole?: 'header' | 'text';
}) {
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole={accessibilityRole} style={[styles.text, style]}>
        {children}
      </Text>
      <View style={styles.rule} accessibilityElementsHidden />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', gap: 4 },
  text: {
    fontFamily: customerFonts.bold,
    fontSize: 22,
    lineHeight: 28,
    color: brand.ink,
  },
  rule: {
    width: 36,
    height: 3,
    borderRadius: 2,
    backgroundColor: brand.underline,
  },
});

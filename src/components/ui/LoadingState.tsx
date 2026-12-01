import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { brand, customerFonts } from '@/theme';

export type LoadingStateProps = {
  message?: string;
};

export function LoadingState({ message = 'Loading…' }: LoadingStateProps) {
  return (
    <View style={styles.container} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={brand.plum} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 28,
  },
  message: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: brand.grey,
    textAlign: 'center',
  },
});

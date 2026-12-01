import { StyleSheet, Text, View } from 'react-native';

import { EmptyMark } from '@/components/brand';
import { FadeInView } from '@/components/motion';
import { Button } from '@/components/ui/Button';
import { brand, customerFonts } from '@/theme';

export type EmptyStateProps = {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'calm' | 'alert' | 'success';
};

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  tone = 'calm',
}: EmptyStateProps) {
  return (
    <FadeInView style={styles.container}>
      <EmptyMark tone={tone} />
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <View style={styles.action}>
          <Button title={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </FadeInView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 28,
  },
  title: {
    fontFamily: customerFonts.semibold,
    fontSize: 18,
    lineHeight: 24,
    color: brand.ink,
    textAlign: 'center',
  },
  description: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: brand.grey,
    textAlign: 'center',
    maxWidth: 320,
  },
  action: {
    marginTop: 8,
    maxWidth: 280,
    alignSelf: 'stretch',
  },
});

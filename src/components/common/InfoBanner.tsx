import { StyleSheet, Text, View } from 'react-native';

import { brand, customerFonts } from '@/theme';

type Tone = 'info' | 'warning' | 'pending' | 'error';

export type InfoBannerProps = {
  title: string;
  message?: string;
  tone?: Tone;
};

export function InfoBanner({ title, message, tone = 'info' }: InfoBannerProps) {
  return (
    <View style={[styles.base, toneStyles[tone]]}>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 12,
    padding: 14,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontFamily: customerFonts.semibold,
    fontSize: 14,
    color: brand.ink,
  },
  message: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: brand.grey,
  },
});

const toneStyles = StyleSheet.create({
  info: {
    backgroundColor: brand.plumSoft,
    borderColor: brand.plumSoftDeep,
  },
  warning: {
    backgroundColor: '#FFF6EA',
    borderColor: '#F3D6AE',
  },
  pending: {
    backgroundColor: brand.pearl,
    borderColor: brand.divider,
  },
  error: {
    backgroundColor: '#FDECEF',
    borderColor: '#F3C3CD',
  },
});

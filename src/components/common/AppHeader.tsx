import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { professionalBackFallback } from '@/features/professional/dashboard/goBack';
import { brand, customerFonts } from '@/theme';

export type AppHeaderProps = {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightSlot?: ReactNode;
};

export function AppHeader({
  title,
  subtitle,
  showBack = true,
  onBack,
  rightSlot,
}: AppHeaderProps) {
  const pathname = usePathname();
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (pathname.startsWith('/professional')) {
      router.replace(professionalBackFallback(pathname));
      return;
    }
    router.replace('/');
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={12}
            onPress={handleBack}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color={brand.ink} />
          </Pressable>
        ) : (
          <View style={styles.backPlaceholder} />
        )}
        <View style={styles.titles}>
          {title ? (
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={styles.right}>{rightSlot ?? <View style={styles.backPlaceholder} />}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  pressed: {
    opacity: 0.75,
  },
  backPlaceholder: {
    width: 40,
    height: 40,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: customerFonts.semibold,
    fontSize: 18,
    lineHeight: 24,
    color: brand.ink,
  },
  subtitle: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: brand.grey,
  },
  right: {
    minWidth: 40,
    alignItems: 'flex-end',
  },
});

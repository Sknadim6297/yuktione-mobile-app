import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export type DashboardTileProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress?: () => void;
  disabled?: boolean;
};

export function DashboardTile({
  icon,
  title,
  subtitle,
  onPress,
  disabled = true,
}: DashboardTileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        if (disabled || !onPress) return;
        void hapticSelection();
        onPress();
      }}
      style={({ pressed }) => [
        styles.tile,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={22} color={brand.plum} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: brand.white,
    borderRadius: 14,
    padding: 16,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  disabled: {
    opacity: 0.96,
  },
  pressed: {
    opacity: 0.85,
    backgroundColor: brand.plumSoft,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: brand.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: customerFonts.semibold,
    fontSize: 14,
    color: brand.ink,
  },
  subtitle: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: brand.grey,
  },
});

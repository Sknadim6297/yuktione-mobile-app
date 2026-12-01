import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { BrandGradient } from '@/components/brand/BrandGradient';
import { PressableScale } from '@/components/motion';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, brandGradients, customerFonts } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  iconPosition?: 'start' | 'end';
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
};

/** Website primary CTA — plum gradient with press scale. */
export function PrimaryButton({
  label,
  onPress,
  icon,
  iconPosition = 'start',
  disabled,
  loading,
  compact,
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const inactive = disabled || loading;
  const iconNode = icon ? <Ionicons name={icon} size={18} color={brand.white} /> : null;
  return (
    <PressableScale
      accessibilityRole="button"
      testID={testID}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(inactive), busy: Boolean(loading) }}
      disabled={inactive}
      scaleTo={0.975}
      onPress={() => {
        void hapticSelection();
        onPress();
      }}
      style={[styles.base, compact && styles.compact, inactive && styles.inactive, style]}
    >
      <BrandGradient colors={brandGradients.button} angle={90} style={styles.fill} />
      {loading ? (
        <ActivityIndicator color={brand.white} />
      ) : (
        <View style={styles.row}>
          {iconPosition === 'start' ? iconNode : null}
          <Text style={[styles.primaryText, compact && styles.compactText]} numberOfLines={1}>
            {label}
          </Text>
          {iconPosition === 'end' ? iconNode : null}
        </View>
      )}
    </PressableScale>
  );
}

/** Website secondary CTA — white surface with plum outline. */
export function SecondaryButton({
  label,
  onPress,
  icon,
  iconPosition = 'start',
  disabled,
  loading,
  compact,
  style,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const inactive = disabled || loading;
  const iconNode = icon ? <Ionicons name={icon} size={18} color={brand.plum} /> : null;
  return (
    <PressableScale
      accessibilityRole="button"
      testID={testID}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(inactive), busy: Boolean(loading) }}
      disabled={inactive}
      scaleTo={0.975}
      onPress={() => {
        void hapticSelection();
        onPress();
      }}
      style={[
        styles.base,
        styles.secondary,
        compact && styles.compact,
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={brand.plum} />
      ) : (
        <View style={styles.row}>
          {iconPosition === 'start' ? iconNode : null}
          <Text style={[styles.secondaryText, compact && styles.compactText]} numberOfLines={1}>
            {label}
          </Text>
          {iconPosition === 'end' ? iconNode : null}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    overflow: 'hidden',
    backgroundColor: brand.plum,
  },
  fill: { borderRadius: 14 },
  compact: { minHeight: 42, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  inactive: { opacity: 0.55 },
  primaryText: { color: brand.white, fontFamily: customerFonts.semibold, fontSize: 16 },
  compactText: { fontSize: 14 },
  secondary: {
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.plum,
  },
  secondaryText: { color: brand.plum, fontFamily: customerFonts.semibold, fontSize: 15 },
});

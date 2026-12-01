import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/motion';
import { hapticSelection } from '@/services/feedback/haptics';
import type { AuthRole } from '@/features/auth/types';
import { brand, customerFonts, motion } from '@/theme';

type RoleSelectorProps = {
  value: AuthRole;
  onChange: (role: AuthRole) => void;
};

const OPTIONS: {
  role: AuthRole;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { role: 'customer', label: 'Customer', icon: 'person-outline' },
  { role: 'professional', label: 'Professional', icon: 'briefcase-outline' },
];

function RoleChip({
  selected,
  label,
  icon,
  onPress,
}: {
  selected: boolean;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  const progress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(selected ? 1 : 0, {
      duration: motion.duration.normal,
    });
  }, [progress, selected]);

  const selectedStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(progress.value, [0, 1], [brand.silver, brand.plum]),
    backgroundColor: interpolateColor(progress.value, [0, 1], [brand.white, brand.plumSoft]),
  }));

  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      scaleTo={motion.press.in}
      onPress={onPress}
      style={styles.chipPress}
    >
      <Animated.View style={[styles.chip, selectedStyle]}>
        <Ionicons name={icon} size={18} color={selected ? brand.plum : brand.grey} />
        <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
    </PressableScale>
  );
}

export function RoleSelector({ value, onChange }: RoleSelectorProps) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {OPTIONS.map((option) => (
        <RoleChip
          key={option.role}
          selected={option.role === value}
          label={option.label}
          icon={option.icon}
          onPress={() => {
            if (option.role !== value) void hapticSelection();
            onChange(option.role);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  chipPress: { flex: 1 },
  chip: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    flex: 1,
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.grey,
  },
  labelSelected: { color: brand.plum },
});

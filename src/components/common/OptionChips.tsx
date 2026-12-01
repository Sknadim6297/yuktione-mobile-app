import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export type Option<T extends string = string> = {
  label: string;
  value: T;
};

export type OptionChipsProps<T extends string = string> = {
  label?: string;
  options: Option<T>[];
  value?: T;
  onChange: (value: T) => void;
  error?: string;
};

export function OptionChips<T extends string = string>({
  label,
  options,
  value,
  onChange,
  error,
}: OptionChipsProps<T>) {
  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) void hapticSelection();
                onChange(option.value);
              }}
              style={({ pressed }) => [
                styles.chip,
                selected && styles.chipSelected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  label: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.ink,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.divider,
    backgroundColor: brand.white,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: brand.plumSoft,
    borderColor: brand.plum,
  },
  pressed: {
    opacity: 0.85,
  },
  chipText: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.ink,
  },
  chipTextSelected: {
    color: brand.plum,
  },
  error: {
    fontFamily: customerFonts.regular,
    fontSize: 12.5,
    color: '#C4314B',
  },
});

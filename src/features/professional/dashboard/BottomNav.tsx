import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brand, customerFonts } from '@/theme';

const ITEMS = [
  { key: 'home', label: 'Home', icon: 'home-outline' as const, active: true },
  { key: 'bookings', label: 'Bookings', icon: 'calendar-outline' as const, active: false },
  { key: 'clients', label: 'Clients', icon: 'people-outline' as const, active: false },
  { key: 'profile', label: 'Profile', icon: 'person-outline' as const, active: false },
];

/** Visual shell only — destinations require authenticated accepted professionals + APIs. */
export function BottomNav() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {ITEMS.map((item) => (
        <View
          key={item.key}
          style={styles.item}
          accessibilityRole="tab"
          accessibilityState={{ selected: item.active, disabled: !item.active }}
          accessibilityLabel={item.active ? item.label : `${item.label}, coming soon`}
        >
          <Ionicons name={item.icon} size={22} color={item.active ? brand.plum : brand.grey} />
          <Text style={[styles.label, item.active && styles.labelActive]}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: brand.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.divider,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  label: {
    fontFamily: customerFonts.medium,
    fontSize: 11,
    color: brand.grey,
  },
  labelActive: {
    fontFamily: customerFonts.semibold,
    color: brand.plum,
  },
});

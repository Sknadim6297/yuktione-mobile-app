import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/motion';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customer, customerFonts } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export type FloatingTab = {
  id: string;
  label: string;
  icon: IconName;
  outlineIcon: IconName;
};

const ICON_SIZE = 22;

/**
 * Primary customer navigation. Quiet full-width bar with press scale + haptic.
 */
export function FloatingTabBar({
  tabs,
  activeId,
  onSelect,
}: {
  tabs: FloatingTab[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 360;

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {tabs.map((tab) => {
        const selected = tab.id === activeId;
        return (
          <PressableScale
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
            scaleTo={0.94}
            onPress={() => {
              if (!selected) void hapticSelection();
              onSelect(tab.id);
            }}
            style={styles.item}
          >
            <Ionicons
              name={selected ? tab.icon : tab.outlineIcon}
              size={compact ? 20 : ICON_SIZE}
              color={selected ? brand.plum : customer.muted}
            />
            <Text
              numberOfLines={1}
              allowFontScaling={false}
              style={[styles.label, compact && styles.labelCompact, selected && styles.labelOn]}
            >
              {tab.label}
            </Text>
            <View style={[styles.mark, selected && styles.markOn]} />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-around',
    paddingTop: 8,
    backgroundColor: brand.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.divider,
    ...Platform.select({
      android: { elevation: 0 },
      default: {},
    }),
  },
  item: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  label: {
    fontFamily: customerFonts.medium,
    fontSize: 11,
    color: customer.muted,
    textAlign: 'center',
  },
  labelCompact: { fontSize: 10 },
  labelOn: { fontFamily: customerFonts.semibold, color: brand.plum },
  mark: {
    width: 18,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'transparent',
    marginTop: 2,
  },
  markOn: { backgroundColor: brand.underline },
});

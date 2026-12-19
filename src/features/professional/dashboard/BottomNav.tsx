import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, usePathname } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fetchProfessionalChatUnread } from '@/services/api/professionalChats';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

const ITEMS = [
  { key: 'home', label: 'Home', icon: 'home-outline' as const, href: '/professional/dashboard' },
  { key: 'bookings', label: 'Bookings', icon: 'calendar-outline' as const, href: '/professional/bookings' },
  { key: 'messages', label: 'Messages', icon: 'chatbubble-outline' as const, href: '/professional/messages' },
  { key: 'earnings', label: 'Earnings', icon: 'wallet-outline' as const, href: '/professional/earnings' },
  { key: 'myspace', label: 'My Space', icon: 'person-outline' as const, href: '/professional/myspace' },
] as const;

export function BottomNav() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [chatUnread, setChatUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchProfessionalChatUnread().then((result) => {
        if (active && result.ok) setChatUnread(result.data.total_unread);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {ITEMS.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Pressable
            key={item.key}
            style={styles.item}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            onPress={() => {
              if (active) return;
              void hapticSelection();
              router.replace(item.href);
            }}
          >
            <View>
              <Ionicons name={item.icon} size={22} color={active ? brand.plum : brand.grey} />
              {item.key === 'messages' && chatUnread > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{chatUnread > 9 ? '9+' : String(chatUnread)}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>{item.label}</Text>
          </Pressable>
        );
      })}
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
    paddingHorizontal: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  label: {
    fontFamily: customerFonts.medium,
    fontSize: 10.5,
    color: brand.grey,
  },
  labelActive: {
    fontFamily: customerFonts.semibold,
    color: brand.plum,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.plum,
  },
  badgeText: {
    fontFamily: customerFonts.bold,
    fontSize: 9,
    color: brand.white,
  },
});

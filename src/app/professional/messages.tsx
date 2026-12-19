import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import {
  fetchProfessionalBookingConversations,
  fetchProfessionalChatUnread,
  type BookingConversation,
  type ChatUnreadResponse,
} from '@/services/api/professionalChats';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

function formatStamp(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function ProfessionalMessagesScreen() {
  const params = useLocalSearchParams<{ bookingId?: string; tab?: string }>();
  const [tab, setTab] = useState<'customer' | 'admin'>(params.tab === 'admin' ? 'admin' : 'customer');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<BookingConversation[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [unread, setUnread] = useState<ChatUnreadResponse | null>(null);

  useEffect(() => {
    if (params.bookingId && /^\d+$/.test(params.bookingId)) {
      router.replace({ pathname: '/professional/booking-chat', params: { bookingId: params.bookingId } });
    }
  }, [params.bookingId]);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' | 'more' | 'poll' = 'initial', nextPage = 1) => {
      if (mode === 'refresh') setRefreshing(true);
      else if (mode === 'more') setLoadingMore(true);
      else if (mode === 'initial') setLoading(true);
      try {
        const session = await requireAcceptedProfessionalSession();
        if (!session.ok) {
          if (!session.redirected) setError(session.message);
          return;
        }
        const [list, counts] = await Promise.all([
          fetchProfessionalBookingConversations({ search: search.trim(), page: nextPage }),
          fetchProfessionalChatUnread(),
        ]);
        if (!list.ok) {
          if (list.status === 401) {
            router.replace('/auth?role=professional');
            return;
          }
          if (mode !== 'poll') setError(list.error.message ?? 'Could not load messages.');
          return;
        }
        setError(null);
        setPage(list.data.meta.current_page);
        setLastPage(list.data.meta.last_page);
        setItems((current) => (mode === 'more' ? [...current, ...list.data.conversations] : list.data.conversations));
        if (counts.ok) setUnread(counts.data);
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [search],
  );

  useFocusEffect(
    useCallback(() => {
      void load('initial', 1);
      const timer = setInterval(() => {
        void load('poll', 1);
      }, 15000);
      return () => clearInterval(timer);
    }, [load]),
  );

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh', 1)} tintColor={brand.plum} colors={[brand.plum]} />}
      >
        <AppHeader title="Messages" subtitle="Customer and admin conversations" showBack={false} />

        <View style={styles.tabs}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === 'customer' }}
            onPress={() => {
              void hapticSelection();
              setTab('customer');
            }}
            style={[styles.tab, tab === 'customer' && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === 'customer' && styles.tabTextActive]}>
              Customer{unread && unread.booking_unread > 0 ? ` (${unread.booking_unread})` : ''}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === 'admin' }}
            onPress={() => {
              void hapticSelection();
              setTab('admin');
            }}
            style={[styles.tab, tab === 'admin' && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === 'admin' && styles.tabTextActive]}>
              Admin{unread && unread.admin_unread > 0 ? ` (${unread.admin_unread})` : ''}
            </Text>
          </Pressable>
        </View>

        {tab === 'customer' ? (
          <>
            <FormInput label="Search conversations" value={search} onChangeText={setSearch} placeholder="Customer, booking, or message" />
            <PrimaryButton label="Search" onPress={() => void load('initial', 1)} />
            {loading && items.length === 0 ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
            {error && items.length === 0 ? (
              <EmptyState title="Could not load messages" description={error} actionLabel="Try again" onAction={() => void load('initial', 1)} tone="alert" />
            ) : null}
            {!loading && !error && items.length === 0 ? (
              <EmptyState title="No customer chats yet" description="A conversation appears here after you have a booking." />
            ) : null}
            {items.map((item) => (
              <Pressable
                key={item.booking_id}
                accessibilityRole="button"
                onPress={() => {
                  void hapticSelection();
                  router.push({ pathname: '/professional/booking-chat', params: { bookingId: String(item.booking_id) } });
                }}
                style={styles.row}
              >
                <View style={styles.rowText}>
                  <Text style={styles.name}>{item.customer_name || `Booking #${item.booking_id}`}</Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {item.service_name || `Booking #${item.booking_id}`}
                    {item.last_message?.message ? ` · ${item.last_message.message}` : item.last_message?.has_attachment ? ' · Attachment' : ''}
                  </Text>
                  <Text style={styles.stamp}>{formatStamp(item.last_message?.created_at)}</Text>
                </View>
                {item.unread_count > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.unread_count > 9 ? '9+' : String(item.unread_count)}</Text>
                  </View>
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={brand.grey} />
                )}
              </Pressable>
            ))}
            {page < lastPage ? (
              <PrimaryButton label={loadingMore ? 'Loading…' : 'Load more'} onPress={() => void load('more', page + 1)} />
            ) : null}
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void hapticSelection();
              router.push('/professional/admin-chat');
            }}
            style={styles.row}
          >
            <View style={styles.rowText}>
              <Text style={styles.name}>{unread?.admin.title || 'YuktiOne Admin'}</Text>
              <Text style={styles.meta} numberOfLines={1}>
                {unread?.admin.last_message?.message || 'Message the YuktiOne admin team for support.'}
              </Text>
              <Text style={styles.stamp}>{formatStamp(unread?.admin.last_message?.created_at)}</Text>
            </View>
            {unread && unread.admin_unread > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unread.admin_unread > 9 ? '9+' : String(unread.admin_unread)}</Text>
              </View>
            ) : (
              <Ionicons name="chevron-forward" size={18} color={brand.grey} />
            )}
          </Pressable>
        )}
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 12, paddingBottom: 96 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.divider,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: brand.white,
  },
  tabActive: { backgroundColor: brand.plum, borderColor: brand.plum },
  tabText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  tabTextActive: { color: brand.white },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  rowText: { flex: 1, gap: 4 },
  name: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  stamp: { fontFamily: customerFonts.regular, fontSize: 11, color: brand.grey },
  badge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.plum,
  },
  badgeText: { fontFamily: customerFonts.bold, fontSize: 12, color: brand.white },
});

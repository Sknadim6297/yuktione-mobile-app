import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  fetchProfessionalNotifications,
  markProfessionalNotificationRead,
  type ProfessionalNotification,
} from '@/services/api/professionalAuth';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

function formatStamp(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function destinationHref(
  item: ProfessionalNotification,
):
  | '/professional/additional-services'
  | '/professional/bookings'
  | '/professional/messages'
  | '/professional/admin-chat'
  | '/professional/events'
  | '/professional/event-bookings'
  | null {
  if (item.destination === 'additional_services') return '/professional/additional-services';
  if (item.destination === 'bookings') return '/professional/bookings';
  if (item.destination === 'messages') return '/professional/admin-chat';
  if (item.destination === 'events') return '/professional/events';
  if (item.destination === 'event_bookings') return '/professional/event-bookings';
  return null;
}

export default function ProfessionalNotificationsScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<ProfessionalNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [toast, setToast] = useState<ProfessionalToastState>(null);
  const itemsRef = useRef<ProfessionalNotification[]>([]);
  itemsRef.current = items;

  const load = useCallback(async (mode: 'initial' | 'refresh' | 'more' = 'initial', nextPage = 1) => {
    if (mode === 'refresh') setRefreshing(true);
    else if (mode === 'more') setLoadingMore(true);
    else if (itemsRef.current.length === 0) setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }

      const result = await fetchProfessionalNotifications({ page: nextPage, perPage: 20 });
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        const message = result.error.message ?? 'Could not load notifications.';
        if ((mode === 'refresh' || mode === 'more') && itemsRef.current.length > 0) {
          setToast({ tone: 'error', message });
        } else {
          setError(message);
        }
        return;
      }

      setUnread(result.data.unread_count ?? 0);
      setPage(result.data.meta?.current_page ?? nextPage);
      setLastPage(result.data.meta?.last_page ?? 1);
      setItems((current) => {
        if (mode === 'more') {
          const merged = [...current, ...result.data.notifications];
          return [...new Map(merged.map((item) => [item.id, item])).values()];
        }
        return result.data.notifications;
      });
      if (mode === 'refresh') {
        setToast({ tone: 'success', message: 'Notifications updated.' });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load('initial', 1);
    }, [load]),
  );

  const openItem = async (item: ProfessionalNotification) => {
    void hapticSelection();
    if (!item.read) {
      const marked = await markProfessionalNotificationRead(item.id);
      if (!marked.ok) {
        setToast({ tone: 'error', message: marked.error.message ?? 'Could not mark this notification as read.' });
      } else {
        setUnread(marked.data.unread_count ?? Math.max(unread - 1, 0));
        setItems((current) =>
          current.map((row) => (row.id === item.id ? { ...row, ...marked.data.notification, read: true } : row)),
        );
      }
    }

    if (item.destination === 'bookings' && item.booking_id) {
      router.push({ pathname: '/professional/booking-details', params: { id: String(item.booking_id) } });
      return;
    }
    if (item.destination === 'additional_services' && item.additional_service_id) {
      router.push({ pathname: '/professional/additional-service-details', params: { id: String(item.additional_service_id) } });
      return;
    }
    if (item.destination === 'event_bookings' && item.booking_id) {
      router.push({ pathname: '/professional/event-booking-details', params: { id: String(item.booking_id) } });
      return;
    }
    if (item.destination === 'events' && item.event_id) {
      router.push({ pathname: '/professional/event-details', params: { id: String(item.event_id) } });
      return;
    }
    if (item.destination === 'messages' && item.booking_id) {
      router.push({ pathname: '/professional/booking-chat', params: { bookingId: String(item.booking_id) } });
      return;
    }
    if (item.destination === 'messages') {
      router.push('/professional/admin-chat');
      return;
    }
    const href = destinationHref(item);
    if (href) {
      router.push(href);
    }
  };

  return (
    <View style={styles.root}>
      <Screen
        scroll
        padded
        contentStyle={styles.content}
        edges={['top', 'left', 'right']}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load('refresh', 1)}
            tintColor={brand.plum}
            colors={[brand.plum]}
          />
        }
      >
        <AppHeader
          title="Notifications"
          subtitle={unread > 0 ? `${unread} unread` : 'All caught up'}
          showBack
          onBack={() => goBackProfessional()}
        />

        {loading && items.length === 0 ? (
          <View style={styles.skeleton}>
            <LoadingSkeleton height={84} borderRadius={14} />
            <LoadingSkeleton height={84} borderRadius={14} />
            <LoadingSkeleton height={84} borderRadius={14} />
          </View>
        ) : null}

        {error && items.length === 0 ? (
          <EmptyState
            title="Could not load notifications"
            description={error}
            actionLabel="Try again"
            onAction={() => void load('initial', 1)}
            tone="alert"
          />
        ) : null}

        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title="You're all caught up"
            description="Booking, meeting and additional-service updates for your account will show here."
          />
        ) : null}

        {items.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}`}
            onPress={() => void openItem(item)}
            style={({ pressed }) => [styles.note, !item.read && styles.noteUnread, pressed && styles.pressed]}
          >
            <View style={[styles.dot, item.read && styles.dotRead]} />
            <View style={styles.noteBody}>
              <Text style={[styles.noteTitle, !item.read && styles.bold]}>{item.title}</Text>
              {item.message ? <Text style={styles.noteMessage}>{item.message}</Text> : null}
              <Text style={styles.noteMeta}>
                {[formatStamp(item.created_at), item.service_name]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </Pressable>
        ))}

        {page < lastPage ? (
          <Pressable
            accessibilityRole="button"
            disabled={loadingMore}
            onPress={() => void load('more', page + 1)}
            style={styles.more}
          >
            <Text style={styles.moreText}>{loadingMore ? 'Loading…' : 'Load older'}</Text>
          </Pressable>
        ) : null}
      </Screen>
      <BottomNav />
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 12, paddingBottom: 96 },
  skeleton: { gap: 12 },
  note: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: brand.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  noteUnread: { borderColor: brand.plumSoftDeep, backgroundColor: brand.plumSoft },
  pressed: { opacity: 0.86 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: brand.plum, marginTop: 6 },
  dotRead: { backgroundColor: brand.divider },
  noteBody: { flex: 1, gap: 4 },
  noteTitle: { fontFamily: customerFonts.medium, fontSize: 15, color: brand.ink },
  bold: { fontFamily: customerFonts.semibold },
  noteMessage: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: brand.grey },
  noteMeta: { fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
});

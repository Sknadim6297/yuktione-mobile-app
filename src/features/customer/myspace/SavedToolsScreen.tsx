import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Eyebrow } from '@/components/brand';
import { useAccountScope } from '@/features/customer/myspace/accountData';
import { RowSkeletons, SpaceEmpty } from '@/features/customer/myspace/SpaceParts';
import { customerActions, useCustomerState } from '@/features/customer/store';
import { CustomerPage } from '@/features/customer/ui';
import { resolveImageUrl } from '@/services/media/imageUrl';
import {
  deleteSavedTool,
  fetchSavedTools,
  type SavedToolItem,
  type SavedToolsTab,
} from '@/services/api/savedTools';
import { clearAuthToken } from '@/services/api/tokenStorage';
import { brand, customerFonts } from '@/theme';
import { hapticSelection } from '@/services/feedback/haptics';

const TABS: { key: SavedToolsTab; label: string }[] = [
  { key: 'recent', label: 'Recent' },
  { key: 'saved', label: 'Saved' },
  { key: 'drafts', label: 'Drafts' },
];

function stamp(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function initial(title: string): string {
  return (title.trim().charAt(0) || 'T').toUpperCase();
}

function openNativeTool(item: SavedToolItem) {
  if (!item.native_supported) {
    Alert.alert(
      'Not available in the app yet',
      `"${item.title}" is saved on your account, but this tool does not have a native screen yet. It stays listed here so nothing is hidden.`,
    );
    return;
  }
  router.push({
    pathname: '/tools/[id]',
    params: {
      id: item.native_slug,
      savedId: String(item.id),
    },
  });
}

export function SavedToolsScreen() {
  const state = useCustomerState();
  const { enabled, userId } = useAccountScope();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<SavedToolsTab>('recent');
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [removingKey, setRemovingKey] = useState<string | null>(null);

  const query = useInfiniteQuery({
    queryKey: ['v1', 'my', userId, 'saved-tools', tab],
    queryFn: ({ pageParam }) => fetchSavedTools({ tab, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined,
    enabled,
  });

  const removeMutation = useMutation({
    mutationFn: (item: SavedToolItem) => deleteSavedTool(item.source, item.id),
    onMutate: (item) => setRemovingKey(`${item.source}-${item.id}`),
    onSuccess: async () => {
      setBanner({ tone: 'success', text: 'Saved tool removed.' });
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', userId, 'saved-tools'] });
    },
    onError: (error: Error & { status?: number }) => {
      if (error.status === 401) {
        void clearAuthToken().then(() => {
          customerActions.signOut();
          router.replace('/auth');
        });
        return;
      }
      setBanner({ tone: 'error', text: error.message || 'Could not remove this saved tool.' });
    },
    onSettled: () => setRemovingKey(null),
  });

  const confirmRemove = useCallback(
    (item: SavedToolItem) => {
      Alert.alert('Remove saved tool?', 'This deletes the saved result from your YuktiOne account on the app and website.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            setBanner(null);
            removeMutation.mutate(item);
          },
        },
      ]);
    },
    [removeMutation],
  );

  const pages = query.data?.pages ?? [];
  const items = pages.flatMap((page) => page.items);
  const counts = pages[0]?.counts;
  const total = pages[0]?.meta.total;

  if (state.ready && !state.session) {
    return (
      <CustomerPage onBack={() => router.back()}>
        <SpaceEmpty
          icon="lock-closed-outline"
          title="Sign in required"
          body="Sign in with your YuktiOne account to see tools you saved on the app or website."
          actionLabel="Sign in"
          onAction={() => router.push('/auth')}
        />
      </CustomerPage>
    );
  }

  return (
    <CustomerPage
      onBack={() => router.back()}
      refreshing={query.isRefetching && !query.isFetchingNextPage}
      onRefresh={enabled ? () => void query.refetch() : undefined}
    >
      <View style={styles.intro}>
        <Eyebrow label="Your account" />
        <Text style={styles.title} accessibilityRole="header">Saved tools</Text>
        <Text style={styles.lead}>
          Money, wellbeing and career results saved to your YuktiOne account — same records as the website.
        </Text>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((item) => {
          const on = item.key === tab;
          const count = counts?.[item.key];
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              aria-selected={on}
              onPress={() => {
                if (!on) void hapticSelection();
                setTab(item.key);
                setBanner(null);
              }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{item.label}</Text>
              {count !== undefined ? (
                <View style={[styles.countPill, on && styles.countPillOn]}>
                  <Text style={[styles.countPillText, on && styles.countPillTextOn]}>{count}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {banner ? (
        <View
          style={[styles.banner, banner.tone === 'success' ? styles.bannerSuccess : styles.bannerError]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Ionicons
            name={banner.tone === 'success' ? 'checkmark-circle' : 'alert-circle'}
            size={18}
            color={banner.tone === 'success' ? '#23744D' : '#B22742'}
          />
          <Text style={[styles.bannerText, { color: banner.tone === 'success' ? '#23744D' : '#B22742' }]}>
            {banner.text}
          </Text>
        </View>
      ) : null}

      {!enabled ? (
        <SpaceEmpty
          icon="cloud-offline-outline"
          title="Not connected to your account"
          body="Saved tools load from your YuktiOne account once the app is connected to the server."
        />
      ) : query.isLoading ? (
        <View style={styles.card}>
          <RowSkeletons count={4} />
        </View>
      ) : query.isError ? (
        <SpaceEmpty
          icon="cloud-offline-outline"
          title="Could not load saved tools"
          body={query.error.message}
          actionLabel="Try again"
          onAction={() => void query.refetch()}
        />
      ) : total === 0 ? (
        <SpaceEmpty
          icon="bookmark-outline"
          title={tab === 'drafts' ? 'No drafts yet' : tab === 'saved' ? 'No saved results yet' : 'No tool results yet'}
          body={
            tab === 'drafts'
              ? 'Draft calculations you leave unfinished on the app or website will show here.'
              : 'Save a money, wellbeing or career tool result to see it here on both the app and website.'
          }
          actionLabel="Browse tools"
          onAction={() => router.push('/(tabs)/tools')}
        />
      ) : (
        <View style={styles.list}>
          <Text style={styles.countLabel}>
            {total} {total === 1 ? 'result' : 'results'}
          </Text>
          {items.map((item) => {
            const key = `${item.source}-${item.id}`;
            const busy = removingKey === key;
            const image = resolveImageUrl(item.image_url);
            return (
              <View key={key} style={styles.card}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.title}`}
                  onPress={() => openNativeTool(item)}
                  style={({ pressed }) => [styles.cardMain, pressed && styles.pressed]}
                >
                  {image ? (
                    <Image source={{ uri: image }} style={styles.thumb} accessibilityIgnoresInvertColors />
                  ) : (
                    <View style={styles.thumbFallback}>
                      <Text style={styles.thumbLetter}>{initial(item.title)}</Text>
                    </View>
                  )}
                  <View style={styles.cardText}>
                    <View style={styles.titleRow}>
                      <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
                      <View style={[styles.badge, item.is_draft ? styles.badgeDraft : styles.badgeSaved]}>
                        <Text style={[styles.badgeText, item.is_draft ? styles.badgeDraftText : styles.badgeSavedText]}>
                          {item.is_draft ? 'Draft' : 'Saved'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.category}>{item.category}</Text>
                    {item.summary ? <Text style={styles.summary} numberOfLines={2}>{item.summary}</Text> : null}
                    {item.updated_at ? <Text style={styles.meta}>Updated {stamp(item.updated_at)}</Text> : null}
                  </View>
                </Pressable>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${item.title}`}
                    onPress={() => openNativeTool(item)}
                    style={({ pressed }) => [styles.actionBtn, styles.actionPrimary, pressed && styles.pressed]}
                  >
                    <Text style={styles.actionPrimaryText}>Open</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.title}`}
                    disabled={busy || removeMutation.isPending}
                    onPress={() => confirmRemove(item)}
                    style={({ pressed }) => [styles.actionBtn, styles.actionDanger, pressed && styles.pressed]}
                  >
                    {busy ? (
                      <ActivityIndicator color="#B22742" />
                    ) : (
                      <Text style={styles.actionDangerText}>Remove</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            );
          })}
          {query.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
              style={({ pressed }) => [styles.more, pressed && styles.pressed]}
            >
              {query.isFetchingNextPage ? (
                <ActivityIndicator color={brand.plum} />
              ) : (
                <Text style={styles.moreText}>Load more</Text>
              )}
            </Pressable>
          ) : (
            <Text style={styles.end}>That is everything in this list.</Text>
          )}
        </View>
      )}
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82 },
  intro: { gap: 6 },
  title: { fontFamily: customerFonts.bold, fontSize: 28, lineHeight: 33, letterSpacing: -0.7, color: brand.ink },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },

  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.silver,
    backgroundColor: brand.white,
  },
  tabOn: { backgroundColor: brand.plumSoft, borderColor: brand.plum },
  tabText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  tabTextOn: { color: brand.plum },
  countPill: {
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: brand.pearlDeep,
    alignItems: 'center',
  },
  countPillOn: { backgroundColor: brand.white },
  countPillText: { fontFamily: customerFonts.semibold, fontSize: 11, color: brand.grey },
  countPillTextOn: { color: brand.plum },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerSuccess: { backgroundColor: '#E7F5EE', borderColor: '#BFE3CF' },
  bannerError: { backgroundColor: '#FDECEF', borderColor: '#F3C3CD' },
  bannerText: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 13, lineHeight: 18 },

  list: { gap: 10 },
  countLabel: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.ink },
  card: {
    backgroundColor: brand.white,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    padding: 14,
    gap: 12,
  },
  cardMain: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  thumb: { width: 48, height: 48, borderRadius: 12, backgroundColor: brand.plumSoft },
  thumbFallback: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: brand.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbLetter: { fontFamily: customerFonts.bold, fontSize: 18, color: brand.plum },
  cardText: { flex: 1, gap: 3, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  itemTitle: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  category: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  summary: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 19, color: '#3E3E4A' },
  meta: { fontFamily: customerFonts.medium, fontSize: 12, color: brand.grey, marginTop: 2 },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  badgeSaved: { backgroundColor: brand.plumSoft },
  badgeDraft: { backgroundColor: '#FFF4E5' },
  badgeText: { fontFamily: customerFonts.semibold, fontSize: 11 },
  badgeSavedText: { color: brand.plum },
  badgeDraftText: { color: '#9A5B00' },

  actions: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  actionPrimary: { backgroundColor: brand.plum, borderColor: brand.plum },
  actionPrimaryText: { fontFamily: customerFonts.semibold, fontSize: 13.5, color: brand.white },
  actionDanger: { backgroundColor: brand.white, borderColor: '#F3C3CD' },
  actionDangerText: { fontFamily: customerFonts.semibold, fontSize: 13.5, color: '#B22742' },

  more: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.plumSoftDeep,
    backgroundColor: brand.plumSoft,
  },
  moreText: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  end: { fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey, textAlign: 'center', paddingVertical: 6 },
});

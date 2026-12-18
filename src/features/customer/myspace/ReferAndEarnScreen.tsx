import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Eyebrow, PrimaryButton, SecondaryButton } from '@/components/brand';
import { useAccountScope } from '@/features/customer/myspace/accountData';
import { RowSkeletons, SpaceEmpty } from '@/features/customer/myspace/SpaceParts';
import { customerActions, useCustomerState } from '@/features/customer/store';
import { CustomerPage } from '@/features/customer/ui';
import {
  fetchReferAndEarn,
  fetchReferCreditHistory,
  type ReferCreditItem,
  type ReferFriend,
} from '@/services/api/referAndEarn';
import { clearAuthToken } from '@/services/api/tokenStorage';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export function ReferAndEarnScreen() {
  const state = useCustomerState();
  const { enabled, userId } = useAccountScope();
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [historyItems, setHistoryItems] = useState<ReferCreditItem[]>([]);
  const [historyNext, setHistoryNext] = useState<number | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const query = useQuery({
    queryKey: ['v1', 'my', userId, 'refer-and-earn'],
    queryFn: fetchReferAndEarn,
    enabled,
  });

  const toast = useCallback((tone: 'success' | 'error', text: string) => {
    setBanner({ tone, text });
  }, []);

  const copyText = useCallback(
    async (value: string | null | undefined, label: string) => {
      if (!value) {
        toast('error', `${label} is unavailable.`);
        return;
      }
      try {
        await Clipboard.setStringAsync(value);
        void hapticSelection();
        toast('success', `${label} copied.`);
      } catch {
        toast('error', `Could not copy ${label.toLowerCase()}.`);
      }
    },
    [toast],
  );

  const shareInvite = useCallback(async () => {
    const invite = query.data?.invite;
    if (!invite?.url) {
      toast('error', 'Invite link is unavailable.');
      return;
    }
    try {
      await Share.share({
        title: invite.share_title,
        message: invite.share_text,
        url: invite.url,
      });
    } catch {
      // User dismissed share sheet.
    }
  }, [query.data?.invite, toast]);

  const openWhatsApp = useCallback(async () => {
    const url = query.data?.invite?.whatsapp_url;
    if (!url) {
      toast('error', 'WhatsApp share is unavailable.');
      return;
    }
    try {
      const can = await Linking.canOpenURL(url);
      if (!can) {
        toast('error', 'WhatsApp is not available on this device.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      toast('error', 'Could not open WhatsApp.');
    }
  }, [query.data?.invite?.whatsapp_url, toast]);

  const loadMoreHistory = useCallback(async () => {
    if (!historyNext || historyLoading) return;
    setHistoryLoading(true);
    try {
      const page = await fetchReferCreditHistory(historyNext);
      setHistoryItems((current) => [...current, ...page.items]);
      setHistoryNext(page.meta.next_page);
    } catch (error) {
      toast('error', error instanceof Error ? error.message : 'Could not load credit history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [historyLoading, historyNext, toast]);

  const toggleHistory = useCallback(async () => {
    const next = !showHistory;
    setShowHistory(next);
    if (!next) return;
    const first = query.data?.credit_history;
    if (first) {
      setHistoryItems(first.items);
      setHistoryNext(first.meta.next_page);
    }
  }, [query.data?.credit_history, showHistory]);

  if (state.ready && !state.session) {
    return (
      <CustomerPage onBack={() => router.back()}>
        <SpaceEmpty
          icon="lock-closed-outline"
          title="Sign in required"
          body="Sign in with your YuktiOne account to see your referral code, credit and friends."
          actionLabel="Sign in"
          onAction={() => router.push('/auth')}
        />
      </CustomerPage>
    );
  }

  const data = query.data;
  const feature = data?.feature;
  const invite = data?.invite;
  const campaign = data?.campaign;
  const balances = data?.balances;

  return (
    <CustomerPage
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={
        enabled
          ? () => {
              void queryClient.invalidateQueries({ queryKey: ['v1', 'my', userId, 'refer-and-earn'] });
            }
          : undefined
      }
    >
      <View style={styles.intro}>
        <Eyebrow label="Your account" />
        <Text style={styles.title} accessibilityRole="header">
          Refer &amp; Earn
        </Text>
        <Text style={styles.lead}>Invite friends to YuktiOne. You both save.</Text>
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
          body="Refer & Earn loads from your YuktiOne account once the app is connected to the server."
        />
      ) : query.isLoading ? (
        <View style={styles.card}>
          <RowSkeletons count={5} />
        </View>
      ) : query.isError ? (
        <SpaceEmpty
          icon="cloud-offline-outline"
          title="Could not load Refer & Earn"
          body={query.error.message}
          actionLabel="Try again"
          onAction={() => {
            if ((query.error as { status?: number }).status === 401) {
              void clearAuthToken().then(() => {
                customerActions.signOut();
                router.replace('/auth');
              });
              return;
            }
            void query.refetch();
          }}
        />
      ) : feature && !feature.enabled ? (
        <SpaceEmpty
          icon="gift-outline"
          title="Refer & Earn is unavailable"
          body={
            feature.disabled_reason === 'preview_disabled'
              ? 'Refer & Earn is turned off in admin settings right now.'
              : feature.disabled_reason === 'terms_required'
                ? 'Accept the current YuktiOne terms to use Refer & Earn.'
                : 'This feature is not available for your account yet.'
          }
        />
      ) : (
        <View style={styles.stack}>
          {feature?.before_launch ? (
            <View style={styles.soon}>
              <Text style={styles.soonText}>
                Rewards start soon. Invite friends now, and your credit is added when we launch.
              </Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.heroTitle}>
              Give {campaign?.friend_discount_label ?? invite?.friend_discount_label ?? '—'}, get{' '}
              {campaign?.inviter_reward_label ?? '—'}
            </Text>
            <Text style={styles.heroBody}>
              Your friend gets <Text style={styles.bold}>{campaign?.friend_discount_label}</Text> off their
              first purchase. You get <Text style={styles.bold}>{campaign?.inviter_reward_label}</Text> when
              they buy. Use it on any session, tool or programme.
            </Text>
            <View style={styles.giftRow}>
              <Text style={styles.giftChip}>Sessions</Text>
              <Text style={styles.giftChip}>Tools</Text>
              <Text style={styles.giftChip}>Programmes</Text>
            </View>
            <View style={styles.balanceBox}>
              <Text style={styles.balanceLabel}>Your credit</Text>
              <Text style={styles.balanceValue}>{balances?.available_label ?? '₹0'}</Text>
              <Text style={styles.balancePending}>
                + {balances?.pending_label ?? '₹0'} on the way
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled
                style={[styles.useBtn, styles.useBtnDisabled]}
              >
                <Text style={styles.useBtnText}>Use it now</Text>
              </Pressable>
              <Text style={styles.useHint}>Credit redemption is not available yet</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Your invite link</Text>
            <View style={styles.linkRow}>
              <Text style={styles.linkText} numberOfLines={2}>
                {invite?.url ? invite.url.replace(/^https?:\/\//, '') : 'Invite link unavailable'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void copyText(invite?.url, 'Link')}
                style={styles.copyBtn}
                disabled={!invite?.url}
              >
                <Text style={styles.copyBtnText}>Copy</Text>
              </Pressable>
            </View>
            <View style={styles.shareRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void openWhatsApp()}
                style={styles.shareBtn}
                disabled={!invite?.whatsapp_url}
              >
                <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
                <Text style={styles.shareBtnText}>WhatsApp</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void shareInvite()}
                style={styles.shareBtn}
                disabled={!invite?.url}
              >
                <Ionicons name="share-social-outline" size={18} color={brand.plum} />
                <Text style={styles.shareBtnText}>Share</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowQr(true)}
                style={styles.shareBtn}
                disabled={!invite?.url}
              >
                <Ionicons name="qr-code-outline" size={18} color={brand.plum} />
                <Text style={styles.shareBtnText}>QR code</Text>
              </Pressable>
            </View>
            <View style={styles.codeBox}>
              <View>
                <Text style={styles.codeLabel}>Your invite code</Text>
                <Text style={styles.codeValue}>{invite?.code ?? '—'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => void copyText(invite?.code, 'Code')}
                style={styles.copyBtn}
                disabled={!invite?.code}
              >
                <Text style={styles.copyBtnText}>Copy code</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>How it works</Text>
            <View style={styles.step}>
              <Text style={styles.stepIcon}>1</Text>
              <View style={styles.stepBody}>
                <Text style={styles.stepTitle}>Share</Text>
                <Text style={styles.stepText}>Send your link to a friend</Text>
              </View>
            </View>
            <View style={styles.step}>
              <Text style={styles.stepIcon}>2</Text>
              <View style={styles.stepBody}>
                <Text style={styles.stepTitle}>They buy</Text>
                <Text style={styles.stepText}>Their first session, tool or programme</Text>
              </View>
            </View>
            <View style={styles.step}>
              <Text style={styles.stepIcon}>3</Text>
              <View style={styles.stepBody}>
                <Text style={styles.stepTitle}>You get {campaign?.inviter_reward_label}</Text>
                <Text style={styles.stepText}>Added to your credit</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.friendsHead}>
              <Text style={styles.sectionTitle}>Your friends</Text>
              <Pressable accessibilityRole="button" onPress={() => void toggleHistory()} hitSlop={8}>
                <Text style={styles.historyLink}>
                  {showHistory ? 'Hide history ‹' : 'View credit history ›'}
                </Text>
              </Pressable>
            </View>
            {(data?.friends?.length ?? 0) === 0 ? (
              <Text style={styles.empty}>No friends have joined through your invite yet.</Text>
            ) : (
              data?.friends.map((friend) => <FriendRow key={friend.id} friend={friend} />)
            )}
            {showHistory ? (
              <View style={styles.historyBlock}>
                {historyItems.length === 0 ? (
                  <Text style={styles.empty}>No credit transactions yet.</Text>
                ) : (
                  historyItems.map((entry) => (
                    <View key={entry.id} style={styles.historyRow}>
                      <Text style={styles.historyLabel}>
                        {entry.created_label} · {entry.label}
                      </Text>
                      <Text style={[styles.historyAmount, entry.is_credit ? styles.plus : styles.minus]}>
                        {entry.amount_label}
                      </Text>
                    </View>
                  ))
                )}
                {historyNext ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void loadMoreHistory()}
                    disabled={historyLoading}
                    style={styles.moreBtn}
                  >
                    {historyLoading ? (
                      <ActivityIndicator color={brand.plum} />
                    ) : (
                      <Text style={styles.moreText}>Load more</Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>

          <Text style={styles.fine}>
            Credit can be used on sessions, tools and programmes. Valid for{' '}
            {campaign?.credit_validity_months ?? '—'} months.{' '}
            <Text style={styles.termsLink} onPress={() => router.push('/account/terms')}>
              Terms
            </Text>
          </Text>
          {!feature?.financial_settlement_enabled ? (
            <Text style={styles.policyNote}>
              Reward settlement stays off until YuktiOne launches financial policy approval. Opening a link
              or registering alone does not grant credit.
            </Text>
          ) : null}
        </View>
      )}

      <Modal visible={showQr} transparent animationType="fade" onRequestClose={() => setShowQr(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowQr(false)}>
          <Pressable style={styles.modalCard} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.sectionTitle}>Invite QR code</Text>
            {invite?.url ? (
              <View style={styles.qrWrap}>
                <QRCode value={invite.url} size={200} color={brand.plum} backgroundColor="#FFFFFF" />
              </View>
            ) : null}
            <Text style={styles.qrHint}>Friends can scan this to open your invite link.</Text>
            <PrimaryButton
              label="Share invite"
              onPress={() => {
                setShowQr(false);
                void shareInvite();
              }}
            />
            <SecondaryButton label="Close" onPress={() => setShowQr(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </CustomerPage>
  );
}

function FriendRow({ friend }: { friend: ReferFriend }) {
  return (
    <View style={styles.friend}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{friend.initial}</Text>
      </View>
      <View style={styles.friendBody}>
        <View style={styles.friendTitleRow}>
          <Text style={styles.friendName}>{friend.name}</Text>
          {friend.category ? <Text style={styles.tag}>{friend.category}</Text> : null}
        </View>
        {friend.joined_label ? <Text style={styles.friendMeta}>Joined {friend.joined_label}</Text> : null}
        <View style={styles.progressRow}>
          {friend.progress.map((step) => (
            <Text key={step} style={styles.progressOk}>
              ✓ {step}
            </Text>
          ))}
          {friend.status_label ? <Text style={styles.progressMuted}>{friend.status_label}</Text> : null}
        </View>
      </View>
      {friend.earned_label ? (
        <Text style={styles.got}>{friend.earned_label}</Text>
      ) : friend.pending_label ? (
        <Text style={styles.wait}>{friend.pending_label}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: brand.ink,
  },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },
  stack: { gap: 14 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.silver,
    padding: 16,
    gap: 12,
  },
  soon: {
    backgroundColor: '#FFF4E8',
    borderRadius: 12,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#F0D2A8',
  },
  soonText: { fontFamily: customerFonts.medium, fontSize: 13, lineHeight: 19, color: '#8A5A18' },
  heroTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 20,
    lineHeight: 26,
    color: brand.ink,
  },
  heroBody: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 21, color: brand.grey },
  bold: { fontFamily: customerFonts.semibold, color: brand.ink },
  giftRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  giftChip: {
    fontFamily: customerFonts.medium,
    fontSize: 12,
    color: brand.plum,
    backgroundColor: brand.plumSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  balanceBox: {
    marginTop: 4,
    padding: 14,
    borderRadius: 14,
    backgroundColor: brand.pearlDeep,
    gap: 4,
  },
  balanceLabel: { fontFamily: customerFonts.medium, fontSize: 12, color: brand.grey },
  balanceValue: { fontFamily: customerFonts.bold, fontSize: 28, color: brand.ink },
  balancePending: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  useBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: brand.plum,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  useBtnDisabled: { opacity: 0.45 },
  useBtnText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.white },
  useHint: { fontFamily: customerFonts.regular, fontSize: 11, color: brand.grey },
  sectionTitle: { fontFamily: customerFonts.bold, fontSize: 17, color: brand.ink },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: brand.pearlDeep,
    borderRadius: 12,
    padding: 12,
  },
  linkText: { flex: 1, fontFamily: customerFonts.medium, fontSize: 13, color: brand.ink },
  copyBtn: {
    borderRadius: 10,
    backgroundColor: brand.plumSoft,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  copyBtnText: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  shareRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: brand.silver,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: brand.white,
  },
  shareBtnText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: brand.silver,
    paddingTop: 12,
  },
  codeLabel: { fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
  codeValue: { fontFamily: customerFonts.bold, fontSize: 20, letterSpacing: 1, color: brand.ink },
  step: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    textAlign: 'center',
    textAlignVertical: 'center',
    overflow: 'hidden',
    backgroundColor: brand.plumSoft,
    color: brand.plum,
    fontFamily: customerFonts.bold,
    fontSize: 13,
    lineHeight: 28,
  },
  stepBody: { flex: 1, gap: 2 },
  stepTitle: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.ink },
  stepText: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  friendsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyLink: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  empty: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 19, color: brand.grey },
  friend: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 8 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: brand.plumSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: customerFonts.bold, fontSize: 15, color: brand.plum },
  friendBody: { flex: 1, gap: 2 },
  friendTitleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  friendName: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.ink },
  tag: {
    fontFamily: customerFonts.medium,
    fontSize: 11,
    color: brand.plum,
    backgroundColor: brand.plumSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  friendMeta: { fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
  progressRow: { gap: 2, marginTop: 2 },
  progressOk: { fontFamily: customerFonts.medium, fontSize: 12, color: '#23744D' },
  progressMuted: { fontFamily: customerFonts.regular, fontSize: 12, color: brand.grey },
  got: { fontFamily: customerFonts.bold, fontSize: 13, color: '#23744D' },
  wait: { fontFamily: customerFonts.medium, fontSize: 12, color: '#8A5A18', maxWidth: 90, textAlign: 'right' },
  historyBlock: { gap: 8, marginTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: brand.silver, paddingTop: 12 },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  historyLabel: { flex: 1, fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  historyAmount: { fontFamily: customerFonts.semibold, fontSize: 13 },
  plus: { color: '#23744D' },
  minus: { color: '#B22742' },
  moreBtn: { alignItems: 'center', paddingVertical: 8 },
  moreText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  fine: { fontFamily: customerFonts.regular, fontSize: 12, lineHeight: 18, color: brand.grey },
  termsLink: { fontFamily: customerFonts.semibold, color: brand.plum },
  policyNote: { fontFamily: customerFonts.regular, fontSize: 12, lineHeight: 18, color: brand.grey },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bannerSuccess: { backgroundColor: '#E7F5EE', borderColor: '#BFE3CF' },
  bannerError: { backgroundColor: '#FDECEE', borderColor: '#F3C1C9' },
  bannerText: { flex: 1, fontFamily: customerFonts.medium, fontSize: 13, lineHeight: 18 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,16,24,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: brand.white,
    borderRadius: 18,
    padding: 20,
    gap: 14,
  },
  qrWrap: { alignItems: 'center', paddingVertical: 8 },
  qrHint: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 19, color: brand.grey, textAlign: 'center' },
});

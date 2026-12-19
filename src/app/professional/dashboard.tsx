import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { DashboardTile } from '@/features/professional/dashboard/DashboardTile';
import { resolveProfessionalMediaUrl } from '@/features/professional/dashboard/media';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import {
  fetchProfessionalDashboardSummary,
  logoutProfessional,
  type ProfessionalDashboardSummary,
} from '@/services/api/professionalAuth';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

function formatRupees(value: number): string {
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatCount(value: number): string {
  return value.toLocaleString('en-IN');
}

function earningsHint(summary: ProfessionalDashboardSummary): string {
  if (!summary.earnings.has_previous_month) {
    return 'No captured earnings last month';
  }
  const change = summary.earnings.change_percent;
  return `${Math.abs(change).toFixed(1)}% ${change >= 0 ? 'up' : 'down'} versus last month`;
}

function DashboardSkeleton() {
  return (
    <View style={styles.skeleton}>
      <LoadingSkeleton height={72} borderRadius={16} />
      <LoadingSkeleton height={88} borderRadius={16} />
      <View style={styles.metricRow}>
        <LoadingSkeleton height={108} borderRadius={14} style={styles.metricSkeleton} />
        <LoadingSkeleton height={108} borderRadius={14} style={styles.metricSkeleton} />
      </View>
      <View style={styles.metricRow}>
        <LoadingSkeleton height={108} borderRadius={14} style={styles.metricSkeleton} />
        <LoadingSkeleton height={108} borderRadius={14} style={styles.metricSkeleton} />
      </View>
      <LoadingSkeleton height={140} borderRadius={16} />
    </View>
  );
}

export default function ProfessionalDashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ProfessionalDashboardSummary | null>(null);
  const [toast, setToast] = useState<ProfessionalToastState>(null);
  const summaryRef = useRef<ProfessionalDashboardSummary | null>(null);
  summaryRef.current = summary;

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'refresh') setRefreshing(true);
    else if (!summaryRef.current) setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }

      const result = await fetchProfessionalDashboardSummary();
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        if (result.status === 403) {
          const next = await requireAcceptedProfessionalSession();
          if (!next.ok && !next.redirected) setError(next.message);
          return;
        }
        const message = result.error.message ?? 'Could not load dashboard.';
        if (mode === 'refresh' && summaryRef.current) {
          setToast({ tone: 'error', message });
        } else {
          setError(message);
        }
        return;
      }
      setSummary(result.data);
      if (mode === 'refresh') {
        setToast({ tone: 'success', message: 'Dashboard updated.' });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const onLogout = async () => {
    await logoutProfessional();
    router.replace('/auth?role=professional');
  };

  const photoUrl = resolveProfessionalMediaUrl(summary?.professional.photo_url);
  const initials = (summary?.professional.name ?? 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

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
            onRefresh={() => void load('refresh')}
            tintColor={brand.plum}
            colors={[brand.plum]}
          />
        }
      >
        <AppHeader
          title="Professional dashboard"
          subtitle="YuktiOne workspace"
          showBack={false}
          rightSlot={
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  summary?.unread_count
                    ? `Notifications, ${summary.unread_count} unread`
                    : 'Notifications'
                }
                onPress={() => {
                  void hapticSelection();
                  router.push('/professional/notifications');
                }}
                style={styles.bell}
              >
                <Ionicons name="notifications-outline" size={20} color={brand.plum} />
                {summary && summary.unread_count > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {summary.unread_count > 9 ? '9+' : String(summary.unread_count)}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
              <Pressable onPress={() => void onLogout()} accessibilityRole="button">
                <Text style={styles.logout}>Sign out</Text>
              </Pressable>
            </View>
          }
        />

        {loading && !summary ? <DashboardSkeleton /> : null}

        {error && !summary ? (
          <EmptyState
            title="Could not load dashboard"
            description={error}
            actionLabel="Try again"
            onAction={() => void load('initial')}
            tone="alert"
          />
        ) : null}

        {summary ? (
          <>
            <View style={styles.hero}>
              {photoUrl ? (
                <Image source={{ uri: photoUrl }} style={styles.photo} contentFit="cover" />
              ) : (
                <View style={styles.photoFallback}>
                  <Text style={styles.initials}>{initials || 'P'}</Text>
                </View>
              )}
              <View style={styles.heroCopy}>
                <Text style={styles.kicker}>Welcome back,</Text>
                <Text style={styles.greeting}>{summary.professional.name}</Text>
                <Text style={styles.subcopy}>Your bookings, earnings and profile setup at a glance.</Text>
              </View>
            </View>

            <View style={styles.statusRow}>
              <View style={[styles.chip, summary.eligibility.approved && summary.eligibility.active ? styles.chipOk : styles.chipWarn]}>
                <Text style={styles.chipText}>{summary.professional.approval_label}</Text>
              </View>
              <View style={[styles.chip, summary.eligibility.booking_eligible ? styles.chipOk : styles.chipWarn]}>
                <Text style={styles.chipText}>
                  {summary.eligibility.booking_eligible ? 'Booking eligible' : 'Not booking eligible'}
                </Text>
              </View>
            </View>

            {!summary.eligibility.booking_eligible ? (
              <InfoBanner
                tone="warning"
                title="Booking eligibility"
                message={
                  summary.eligibility.booking_block_reason ??
                  summary.eligibility.preview_detail ??
                  'This profile cannot accept bookings until setup and catalogue requirements are complete.'
                }
              />
            ) : null}

            {summary.counts.new_bookings_24h > 0 ? (
              <InfoBanner
                tone="info"
                title="New booking activity"
                message={`${summary.counts.new_bookings_24h} booking(s) were created in the last 24 hours.`}
              />
            ) : null}

            {!summary.setup.complete ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Complete your professional setup</Text>
                <Text style={styles.cardBody}>Finish these sections to prepare your profile for bookings.</Text>
                <View style={styles.setupList}>
                  {!summary.setup.has_services ? (
                    <SetupLink label="Add services" href="/professional/services" />
                  ) : null}
                  {!summary.setup.has_rates ? <SetupLink label="Set rates" href="/professional/rates" /> : null}
                  {!summary.setup.has_availability ? (
                    <SetupLink label="Set availability" href="/professional/availability" />
                  ) : null}
                  {!summary.setup.has_requested_services ? (
                    <SetupLink label="Other information" href="/professional/other-information" />
                  ) : null}
                </View>
              </View>
            ) : (
              <InfoBanner tone="info" title="Setup complete" message="Services, rates, availability and other information are on file." />
            )}

            <View style={styles.grid}>
              <MetricCard label="Total bookings" value={formatCount(summary.counts.total_bookings)} hint="All bookings assigned to you" />
              <MetricCard
                label="Your earnings"
                value={formatRupees(summary.earnings.amount)}
                hint={earningsHint(summary)}
              />
              <MetricCard
                label="Active clients"
                value={formatCount(summary.counts.active_clients)}
                hint="Unique customers with bookings"
              />
              <MetricCard
                label="Pending sessions"
                value={formatCount(summary.counts.pending_sessions)}
                hint={`${summary.counts.pending_sessions_today} today · ${summary.counts.pending_sessions_upcoming} upcoming`}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Commission & fees</Text>
              <Text style={styles.cardBody}>Current rates configured for your account.</Text>
              <View style={styles.feeGrid}>
                <FeeCard label="Main margin" value={`${summary.margins.main.toFixed(2)}%`} hint="Platform commission on bookings" />
                <FeeCard
                  label="Service request margin"
                  value={`${summary.margins.service_request.toFixed(2)}%`}
                  hint="Commission on additional requests"
                />
                <FeeCard
                  label="Negotiation offset"
                  value={`${summary.margins.negotiation_offset.toFixed(2)}%`}
                  hint="Configured negotiation limit"
                />
              </View>
            </View>

            <Text style={styles.sectionTitle}>Quick actions</Text>
            <View style={styles.grid}>
              <DashboardTile
                icon="person-outline"
                title="Manage Profile"
                subtitle="Edit personal and professional details"
                disabled={false}
                onPress={() => router.push('/professional/profile')}
              />
              <DashboardTile
                icon="eye-outline"
                title="Preview Public Profile"
                subtitle="See the customer-facing profile"
                disabled={false}
                onPress={() => router.push('/professional/public-profile')}
              />
              <DashboardTile
                icon="briefcase-outline"
                title="My Services"
                subtitle="Manage the consultation offering on your profile"
                disabled={false}
                onPress={() => router.push('/professional/services')}
              />
              <DashboardTile
                icon="document-text-outline"
                title="Other Information"
                subtitle="Requested services, prices and education"
                disabled={false}
                onPress={() => router.push('/professional/other-information')}
              />
              <DashboardTile
                icon="pricetag-outline"
                title="Rates and Session Plans"
                subtitle="Add, edit or delete session plans"
                disabled={false}
                onPress={() => router.push('/professional/rates')}
              />
              <DashboardTile
                icon="time-outline"
                title="Availability"
                subtitle="Monthly availability and weekly slots"
                disabled={false}
                onPress={() => router.push('/professional/availability')}
              />
              <DashboardTile
                icon="calendar-outline"
                title="View Bookings"
                subtitle="Search, review and update sessions"
                disabled={false}
                onPress={() => router.push('/professional/bookings')}
              />
              <DashboardTile
                icon="chatbubble-outline"
                title="Messages"
                subtitle={
                  summary.chat_unread_count
                    ? `${summary.chat_unread_count} unread conversation message(s)`
                    : 'Customer and admin conversations'
                }
                disabled={false}
                onPress={() => router.push('/professional/messages')}
              />
              <DashboardTile
                icon="add-circle-outline"
                title="Additional Services"
                subtitle="Create, negotiate and deliver extra work"
                disabled={false}
                onPress={() => router.push('/professional/additional-services')}
              />
              <DashboardTile
                icon="calendar-outline"
                title="My Events"
                subtitle="Create events and review approval"
                disabled={false}
                onPress={() => router.push('/professional/events')}
              />
              <DashboardTile
                icon="people-outline"
                title="Event Bookings"
                subtitle="Review attendees and payment status"
                disabled={false}
                onPress={() => router.push('/professional/event-bookings')}
              />
              <DashboardTile
                icon="star-outline"
                title="Reviews"
                subtitle="See ratings and customer feedback"
                disabled={false}
                onPress={() => router.push('/professional/reviews')}
              />
              <DashboardTile
                icon="wallet-outline"
                title="Earnings"
                subtitle="Captured consultation and additional-service income"
                disabled={false}
                onPress={() => router.push('/professional/earnings')}
              />
              <DashboardTile
                icon="receipt-outline"
                title="Billing"
                subtitle="Review invoices and payment records"
                disabled={false}
                onPress={() => router.push('/professional/billing')}
              />
              <DashboardTile
                icon="ribbon-outline"
                title="My Plan"
                subtitle={summary.subscription?.plan_name ? `${summary.subscription.plan_name} · ${summary.subscription.status}` : 'View subscription and available plans'}
                disabled={false}
                onPress={() => router.push('/professional/plan')}
              />
              <DashboardTile
                icon="notifications-outline"
                title="Notifications"
                subtitle={summary.unread_count ? `${summary.unread_count} unread update(s)` : 'Booking, event and service updates'}
                disabled={false}
                onPress={() => router.push('/professional/notifications')}
              />
              <DashboardTile
                icon="chatbubbles-outline"
                title="Admin Support Chat"
                subtitle="Message the YuktiOne admin team"
                disabled={false}
                onPress={() => router.push('/professional/admin-chat')}
              />
            </View>
          </>
        ) : null}
      </Screen>
      <BottomNav />
      <ProfessionalToast toast={toast} onHide={() => setToast(null)} />
    </View>
  );
}

function SetupLink({ label, href }: { label: string; href: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void hapticSelection();
        router.push(href as '/professional/services' | '/professional/rates' | '/professional/availability' | '/professional/other-information');
      }}
      style={styles.setupLink}
    >
      <Text style={styles.setupLinkText}>{label}</Text>
    </Pressable>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricHint}>{hint}</Text>
    </View>
  );
}

function FeeCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View style={styles.fee}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.feeValue}>{value}</Text>
      <Text style={styles.metricHint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 16, paddingBottom: 96 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bell: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.plumSoft,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: brand.plum,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { fontFamily: customerFonts.semibold, fontSize: 9, color: brand.white },
  logout: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  skeleton: { gap: 12 },
  metricRow: { flexDirection: 'row', gap: 12 },
  metricSkeleton: { flex: 1 },
  hero: {
    backgroundColor: brand.plum,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  photo: { width: 64, height: 64, borderRadius: 32, backgroundColor: brand.plumSoft },
  photoFallback: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontFamily: customerFonts.bold, fontSize: 20, color: brand.white },
  heroCopy: { flex: 1, gap: 4 },
  kicker: { fontFamily: customerFonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.82)' },
  greeting: { fontFamily: customerFonts.bold, fontSize: 24, lineHeight: 30, color: brand.white },
  subcopy: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.86)' },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipOk: { backgroundColor: brand.plumSoft },
  chipWarn: { backgroundColor: '#F8E8D8' },
  chipText: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.ink },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  cardTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  cardBody: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 18, color: brand.grey },
  setupList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  setupLink: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.plumSoftDeep,
    backgroundColor: brand.white,
    paddingHorizontal: 12,
    minHeight: 40,
    justifyContent: 'center',
  },
  setupLinkText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: brand.white,
    borderRadius: 14,
    padding: 14,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  metricLabel: { fontFamily: customerFonts.medium, fontSize: 12, color: brand.grey },
  metricValue: { fontFamily: customerFonts.bold, fontSize: 22, color: brand.ink },
  metricHint: { fontFamily: customerFonts.regular, fontSize: 12, lineHeight: 16, color: brand.grey },
  feeGrid: { gap: 10, marginTop: 4 },
  fee: {
    backgroundColor: brand.pearl,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  feeValue: { fontFamily: customerFonts.bold, fontSize: 20, color: brand.plum },
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
});

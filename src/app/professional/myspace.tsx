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
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import {
  fetchProfessionalDashboardSummary,
  logoutProfessional,
  type ProfessionalDashboardSummary,
} from '@/services/api/professionalAuth';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

type SpaceHref =
  | '/professional/profile'
  | '/professional/public-profile'
  | '/professional/services'
  | '/professional/other-information'
  | '/professional/rates'
  | '/professional/availability'
  | '/professional/additional-services'
  | '/professional/events'
  | '/professional/event-bookings'
  | '/professional/reviews'
  | '/professional/billing'
  | '/professional/plan'
  | '/professional/notifications'
  | '/professional/admin-chat'
  | '/professional/forgot-password'
  | '/professional/privacy'
  | '/professional/terms'
  | '/professional/professional-terms';

const MODULES: { title: string; subtitle: string; icon: Parameters<typeof DashboardTile>[0]['icon']; href: SpaceHref }[] = [
  { title: 'Manage Profile', subtitle: 'Personal details, photo, gallery, documents, GST and bank', icon: 'person-outline', href: '/professional/profile' },
  { title: 'Public Profile Preview', subtitle: 'See how customers view your expert profile', icon: 'eye-outline', href: '/professional/public-profile' },
  { title: 'My Services', subtitle: 'Consultation offering linked to your profile', icon: 'briefcase-outline', href: '/professional/services' },
  { title: 'Other Information', subtitle: 'Requested services, prices and education', icon: 'document-text-outline', href: '/professional/other-information' },
  { title: 'Rates and Session Plans', subtitle: 'Add, edit or delete session plans and prices', icon: 'pricetag-outline', href: '/professional/rates' },
  { title: 'Availability', subtitle: 'Monthly availability and weekly booking slots', icon: 'time-outline', href: '/professional/availability' },
  { title: 'Additional Services', subtitle: 'Create, negotiate and deliver extra work', icon: 'add-circle-outline', href: '/professional/additional-services' },
  { title: 'Events', subtitle: 'Create events and review approval', icon: 'calendar-outline', href: '/professional/events' },
  { title: 'Event Bookings', subtitle: 'Review attendees and payment status', icon: 'people-outline', href: '/professional/event-bookings' },
  { title: 'Reviews and Ratings', subtitle: 'Customer ratings, review text and publication status', icon: 'star-outline', href: '/professional/reviews' },
  { title: 'Billing and Invoices', subtitle: 'Booking invoices, payment records and invoice PDFs', icon: 'receipt-outline', href: '/professional/billing' },
  { title: 'My Subscription', subtitle: 'Current plan, payment history and available plans', icon: 'ribbon-outline', href: '/professional/plan' },
  { title: 'Notifications', subtitle: 'Booking, event and additional-service updates', icon: 'notifications-outline', href: '/professional/notifications' },
  { title: 'Admin Support Chat', subtitle: 'Message the YuktiOne admin team', icon: 'chatbubbles-outline', href: '/professional/admin-chat' },
  { title: 'Reset Password', subtitle: 'Send a reset code to your professional email', icon: 'lock-closed-outline', href: '/professional/forgot-password' },
  { title: 'Privacy Policy', subtitle: 'Read the YuktiOne privacy policy', icon: 'shield-checkmark-outline', href: '/professional/privacy' },
  { title: 'Terms of Use', subtitle: 'Read the YuktiOne terms of use', icon: 'reader-outline', href: '/professional/terms' },
  { title: 'Professional Terms', subtitle: 'Read the professional participation terms', icon: 'newspaper-outline', href: '/professional/professional-terms' },
];

function setupLabel(done: boolean): string {
  return done ? 'On file' : 'Still needed';
}

export default function ProfessionalMySpaceRoute() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ProfessionalDashboardSummary | null>(null);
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
        const message = result.error.message ?? 'Could not load your professional account.';
        if (mode === 'refresh' && summaryRef.current) setError(message);
        else setError(message);
        return;
      }
      setSummary(result.data);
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
          <RefreshControl refreshing={refreshing} onRefresh={() => void load('refresh')} tintColor={brand.plum} colors={[brand.plum]} />
        }
      >
        <AppHeader title="My Space" subtitle="Professional" showBack={false} />
        {loading && !summary ? (
          <View style={styles.skeleton}>
            <LoadingSkeleton height={88} borderRadius={16} />
            <LoadingSkeleton height={140} borderRadius={16} />
            <LoadingSkeleton height={180} borderRadius={16} />
          </View>
        ) : null}
        {error && !summary ? (
          <EmptyState title="Could not load My Space" description={error} actionLabel="Try again" onAction={() => void load('initial')} tone="alert" />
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
                <Text style={styles.name}>{summary.professional.name}</Text>
                <Text style={styles.email}>{summary.professional.email}</Text>
                <Text style={styles.status}>{summary.professional.approval_label}</Text>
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

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Profile setup</Text>
              <Text style={styles.cardBody}>
                Completion uses the same professional setup checks as the dashboard. No separate percentage is calculated.
              </Text>
              <SetupRow label="Services" value={setupLabel(summary.setup.has_services)} done={summary.setup.has_services} href="/professional/services" />
              <SetupRow label="Rates and session plans" value={setupLabel(summary.setup.has_rates)} done={summary.setup.has_rates} href="/professional/rates" />
              <SetupRow label="Availability" value={setupLabel(summary.setup.has_availability)} done={summary.setup.has_availability} href="/professional/availability" />
              <SetupRow
                label="Other information"
                value={setupLabel(summary.setup.has_requested_services)}
                done={summary.setup.has_requested_services}
                href="/professional/other-information"
              />
              <Text style={styles.setupComplete}>
                {summary.setup.complete ? 'Setup complete' : 'Setup incomplete'}
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Workspace</Text>
            <View style={styles.grid}>
              {MODULES.map((item) => (
                <DashboardTile
                  key={item.href}
                  icon={item.icon}
                  title={item.title}
                  subtitle={
                    item.href === '/professional/plan' && summary.subscription?.plan_name
                      ? `${summary.subscription.plan_name} · ${summary.subscription.status}`
                      : item.subtitle
                  }
                  disabled={false}
                  onPress={() => router.push(item.href)}
                />
              ))}
            </View>

            <Pressable onPress={() => void onLogout()} accessibilityRole="button" style={styles.logout}>
              <Text style={styles.logoutText}>Sign out</Text>
            </Pressable>
          </>
        ) : null}
      </Screen>
      <BottomNav />
    </View>
  );
}

function SetupRow({
  label,
  value,
  done,
  href,
}: {
  label: string;
  value: string;
  done: boolean;
  href: SpaceHref;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        void hapticSelection();
        router.push(href);
      }}
      style={styles.setupRow}
    >
      <Text style={styles.setupLabel}>{label}</Text>
      <Text style={[styles.setupValue, done ? styles.setupDone : styles.setupMissing]}>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 12, paddingBottom: 96 },
  skeleton: { gap: 12 },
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
  name: { fontFamily: customerFonts.bold, fontSize: 22, color: brand.white },
  email: { fontFamily: customerFonts.regular, fontSize: 13, color: 'rgba(255,255,255,0.86)' },
  status: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.white },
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
  setupRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  setupLabel: { flex: 1, fontFamily: customerFonts.medium, fontSize: 14, color: brand.ink },
  setupValue: { fontFamily: customerFonts.semibold, fontSize: 13 },
  setupDone: { color: brand.plum },
  setupMissing: { color: '#9A5B12' },
  setupComplete: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink, marginTop: 4 },
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  logout: { minHeight: 44, justifyContent: 'center' },
  logoutText: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.plum },
});

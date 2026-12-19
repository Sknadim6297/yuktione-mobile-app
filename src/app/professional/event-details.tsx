import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { resolveProfessionalMediaUrl } from '@/features/professional/dashboard/media';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  deleteProfessionalEvent,
  deleteProfessionalEventDetails,
  fetchProfessionalEvent,
  type ProfessionalEventDetails,
} from '@/services/api/professionalEvents';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

export default function ProfessionalEventDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const eventId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [event, setEvent] = useState<ProfessionalEventDetails | null>(null);
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async () => {
    if (!eventId) {
      setError('Event not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchProfessionalEvent(eventId);
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load this event.');
        return;
      }
      setEvent(result.data.event);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const confirm = (title: string, message: string, onConfirm: () => void) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', style: 'destructive', onPress: onConfirm },
    ]);
  };

  const removeEvent = async () => {
    if (!eventId) return;
    const result = await deleteProfessionalEvent(eventId);
    if (!result.ok) {
      setToast({ tone: 'error', message: result.error.message ?? 'Could not delete this event.' });
      return;
    }
    setToast({ tone: 'success', message: result.data.message ?? 'Event deleted.' });
    router.replace('/professional/events');
  };

  const removeDetails = async () => {
    if (!event?.details?.id) return;
    const result = await deleteProfessionalEventDetails(event.details.id);
    if (!result.ok) {
      setToast({ tone: 'error', message: result.error.message ?? 'Could not delete event details.' });
      return;
    }
    setToast({ tone: 'success', message: result.data.message ?? 'Event details deleted.' });
    await load();
  };

  const image = resolveProfessionalMediaUrl(event?.card_image_url);

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Event details" subtitle="Approval, media and bookings" onBack={() => goBackProfessional('/professional/events')} />
        {loading && !event ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !event ? (
          <EmptyState title="Could not load event" description={error} actionLabel="Try again" onAction={() => void load()} tone="alert" />
        ) : null}
        {event ? (
          <>
            {image ? <Image source={{ uri: image }} style={styles.image} contentFit="cover" /> : <View style={styles.image} />}
            <View style={styles.card}>
              <Text style={styles.title}>{event.heading}</Text>
              <Text style={styles.badge}>{event.status_label}</Text>
              <Text style={styles.meta}>{event.mini_heading}</Text>
              <Text style={styles.body}>{event.short_description}</Text>
              <Text style={styles.meta}>
                {event.date || 'No date'}
                {event.time ? ` · ${event.time}` : ''}
              </Text>
              <Text style={styles.body}>Starting fee ₹{(event.starting_fees ?? 0).toFixed(2)}</Text>
              <Text style={styles.meta}>Meeting link: {event.meet_link || 'Not set by admin'}</Text>
              {event.meet_link ? (
                <PrimaryButton label="Open meeting" onPress={() => void Linking.openURL(event.meet_link as string)} />
              ) : null}
              {event.admin_notes ? <Text style={styles.body}>Admin notes: {event.admin_notes}</Text> : null}
              <Text style={styles.meta}>
                {event.publicly_visible ? 'Approved and eligible for public listing.' : 'Waiting for admin approval before customers can discover this event.'}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.section}>Bookings</Text>
              <Text style={styles.meta}>Reservations: {event.bookings.count}</Text>
              <Text style={styles.meta}>Paid bookings: {event.bookings.paid_count}</Text>
              <Text style={styles.body}>Recorded paid amount ₹{event.bookings.paid_amount.toFixed(2)}</Text>
              <Text style={styles.meta}>Capacity is not stored on website events.</Text>
              <Text style={styles.meta}>Professional event earnings are not calculated by the website.</Text>
              <PrimaryButton
                label="View event bookings"
                onPress={() => {
                  void hapticSelection();
                  router.push({ pathname: '/professional/event-bookings', params: { eventId: String(event.id) } });
                }}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.section}>Customer-facing details</Text>
              {event.details ? (
                <>
                  <Text style={styles.body}>{event.details.event_type}</Text>
                  <Text style={styles.meta}>
                    {event.details.event_mode || 'Mode not set'}
                    {event.details.city ? ` · ${event.details.city}` : ''}
                  </Text>
                  <Text style={styles.meta}>Starts {event.details.starting_date || '—'}</Text>
                  <Text style={styles.body}>{event.details.event_details}</Text>
                  <View style={styles.gallery}>
                    {event.details.banner_images.map((item) => {
                      const uri = resolveProfessionalMediaUrl(item.url);
                      return uri ? <Image key={item.path} source={{ uri }} style={styles.thumb} contentFit="cover" /> : null;
                    })}
                    {event.details.gallery_images.map((item) => {
                      const uri = resolveProfessionalMediaUrl(item.url);
                      return uri ? <Image key={item.path} source={{ uri }} style={styles.thumb} contentFit="cover" /> : null;
                    })}
                  </View>
                  <PrimaryButton
                    label="Edit event details"
                    onPress={() => router.push({ pathname: '/professional/event-detail-form', params: { id: String(event.details?.id) } })}
                  />
                  <PrimaryButton
                    label="Delete event details"
                    onPress={() =>
                      confirm('Delete event details?', 'The uploaded event detail images and details will be removed.', () => {
                        void removeDetails();
                      })
                    }
                  />
                </>
              ) : (
                <>
                  <Text style={styles.meta}>Add banners, gallery, mode and the full description customers need.</Text>
                  <PrimaryButton
                    label="Add event details"
                    onPress={() => router.push({ pathname: '/professional/event-detail-form', params: { eventId: String(event.id) } })}
                  />
                </>
              )}
            </View>

            {event.actions.can_edit ? (
              <PrimaryButton label="Edit event" onPress={() => router.push({ pathname: '/professional/event-form', params: { id: String(event.id) } })} />
            ) : (
              <Text style={styles.meta}>Approved events cannot be edited or deleted. Contact admin if a change is needed.</Text>
            )}
            {event.actions.can_delete ? (
              <PrimaryButton
                label="Delete event"
                onPress={() =>
                  confirm('Delete event?', 'This event will be permanently deleted.', () => {
                    void removeEvent();
                  })
                }
              />
            ) : null}
          </>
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
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  image: { width: '100%', height: 180, borderRadius: 16, backgroundColor: brand.plumSoft },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 88, height: 88, borderRadius: 12, backgroundColor: brand.plumSoft },
  title: { fontFamily: customerFonts.semibold, fontSize: 18, color: brand.ink },
  section: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.plum },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

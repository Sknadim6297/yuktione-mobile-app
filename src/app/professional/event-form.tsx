import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { resolveProfessionalMediaUrl } from '@/features/professional/dashboard/media';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { pickImageUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import {
  createProfessionalEvent,
  fetchProfessionalEvent,
  updateProfessionalEvent,
} from '@/services/api/professionalEvents';
import { brand, customerFonts } from '@/theme';

const CARD_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/jpg'];

export default function ProfessionalEventFormScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(Boolean(editingId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heading, setHeading] = useState('');
  const [miniHeading, setMiniHeading] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [fee, setFee] = useState('');
  const [image, setImage] = useState<PickedUpload | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<string | null>(null);
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async () => {
    if (!editingId) return;
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      const result = await fetchProfessionalEvent(editingId);
      if (!result.ok) {
        setError(result.error.message ?? 'Could not load this event.');
        return;
      }
      const event = result.data.event;
      if (!event.actions.can_edit) {
        setError('Cannot edit approved events. Please contact admin if changes are needed.');
        return;
      }
      setHeading(event.heading);
      setMiniHeading(event.mini_heading || '');
      setDescription(event.short_description || '');
      setDate(event.date || '');
      setTime((event.time || '').slice(0, 5));
      setFee(event.starting_fees != null ? String(event.starting_fees) : '');
      setCurrentImage(resolveProfessionalMediaUrl(event.card_image_url));
      setAdminNotes(event.admin_notes || null);
    } finally {
      setLoading(false);
    }
  }, [editingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (!editingId && !image) {
      setToast({ tone: 'error', message: 'Choose an event image.' });
      return;
    }
    if (image && !CARD_TYPES.includes(image.mimeType)) {
      setToast({ tone: 'error', message: 'Event image must be JPEG, PNG or GIF.' });
      return;
    }
    if (image?.size != null && image.size > 2 * 1024 * 1024) {
      setToast({ tone: 'error', message: 'Event image must be 2 MB or smaller.' });
      return;
    }
    setSaving(true);
    const payload = {
      heading: heading.trim(),
      mini_heading: miniHeading.trim(),
      short_description: description.trim(),
      date: date.trim(),
      time: time.trim(),
      starting_fees: fee.trim(),
      card_image: image,
    };
    const result = editingId ? await updateProfessionalEvent(editingId, payload) : await createProfessionalEvent(payload);
    setSaving(false);
    if (!result.ok) {
      setToast({ tone: 'error', message: result.error.message ?? 'Could not save this event.' });
      return;
    }
    setToast({ tone: 'success', message: result.data.message ?? 'Event saved.' });
    const id = result.data.event?.id ?? editingId;
    if (!editingId && id) {
      router.replace({ pathname: '/professional/event-detail-form', params: { eventId: String(id) } });
      return;
    }
    if (id) router.replace({ pathname: '/professional/event-details', params: { id: String(id) } });
    else router.replace('/professional/events');
  };

  const preview = image?.uri || currentImage;

  return (
    <View style={styles.root}>
      <Screen scroll padded keyboardAware contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title={editingId ? 'Edit event' : 'Create event'} subtitle="Same fields as the website" onBack={() => goBackProfessional('/professional/events')} />
        {loading ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error ? <EmptyState title="Could not open form" description={error} actionLabel="Back to events" onAction={() => goBackProfessional('/professional/events')} tone="alert" /> : null}
        {!loading && !error ? (
          <>
            {adminNotes ? <Text style={styles.note}>Admin notes: {adminNotes}</Text> : null}
            {preview ? <Image source={{ uri: preview }} style={styles.image} contentFit="cover" /> : <View style={styles.image} />}
            <PrimaryButton
              label={image || currentImage ? 'Replace image' : 'Choose image'}
              onPress={() => {
                void pickImageUpload().then((file) => {
                  if (file) setImage(file);
                });
              }}
            />
            <Text style={styles.meta}>JPEG, PNG or GIF, up to 2 MB. The website keeps the current image unless a replacement is selected.</Text>
            <FormInput label="Event name" value={heading} onChangeText={setHeading} placeholder="Mindfulness Workshop" />
            <FormInput label="Event type" value={miniHeading} onChangeText={setMiniHeading} placeholder="Workshop, seminar, etc." />
            <FormInput label="Event date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
            <FormInput label="Event time" value={time} onChangeText={setTime} placeholder="HH:MM" />
            <FormInput label="Starting fee (₹)" value={fee} onChangeText={setFee} placeholder="0.00" keyboardType="decimal-pad" />
            <FormInput label="Description" value={description} onChangeText={setDescription} placeholder="Describe the experience" multiline />
            <PrimaryButton label={saving ? 'Saving…' : editingId ? 'Save changes' : 'Create and continue'} onPress={() => void submit()} />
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
  image: { width: '100%', height: 160, borderRadius: 12, backgroundColor: brand.plumSoft },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  note: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.ink },
});

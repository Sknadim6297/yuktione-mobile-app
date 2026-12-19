import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { resolveProfessionalMediaUrl } from '@/features/professional/dashboard/media';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import { pickGalleryUploads, pickImageUpload, type PickedUpload } from '@/features/professional/setup/uploads';
import {
  createProfessionalEventDetails,
  fetchEventDetailOptions,
  fetchProfessionalEventDetail,
  updateProfessionalEventDetails,
} from '@/services/api/professionalEvents';
import { brand, customerFonts } from '@/theme';

const DETAIL_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];

export default function ProfessionalEventDetailFormScreen() {
  const params = useLocalSearchParams<{ id?: string; eventId?: string }>();
  const editingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const presetEventId = params.eventId && /^\d+$/.test(params.eventId) ? Number(params.eventId) : null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<Array<{ id: number; heading: string; date?: string | null; mini_heading?: string | null; starting_fees?: number | null; short_description?: string | null }>>([]);
  const [eventId, setEventId] = useState<number | null>(presetEventId);
  const [eventType, setEventType] = useState('');
  const [details, setDetails] = useState('');
  const [startingDate, setStartingDate] = useState('');
  const [fee, setFee] = useState('');
  const [mode, setMode] = useState('');
  const [city, setCity] = useState('');
  const [banners, setBanners] = useState<PickedUpload[]>([]);
  const [gallery, setGallery] = useState<PickedUpload[]>([]);
  const [existingBanners, setExistingBanners] = useState<string[]>([]);
  const [existingGallery, setExistingGallery] = useState<string[]>([]);
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await requireAcceptedProfessionalSession();
      if (!session.ok) {
        if (!session.redirected) setError(session.message);
        return;
      }
      if (editingId) {
        const result = await fetchProfessionalEventDetail(editingId);
        if (!result.ok) {
          setError(result.error.message ?? 'Could not load event details.');
          return;
        }
        const detail = result.data.detail;
        setEventId(detail.event_id);
        setEventType(detail.event_type || '');
        setDetails(detail.event_details || '');
        setStartingDate(detail.starting_date || '');
        setFee(detail.starting_fees != null ? String(detail.starting_fees) : '');
        setMode(detail.event_mode || '');
        setCity(detail.city || '');
        setExistingBanners(detail.banner_images.map((item) => resolveProfessionalMediaUrl(item.url) || '').filter(Boolean));
        setExistingGallery(detail.gallery_images.map((item) => resolveProfessionalMediaUrl(item.url) || '').filter(Boolean));
        return;
      }
      const options = await fetchEventDetailOptions();
      if (!options.ok) {
        setError(options.error.message ?? 'Could not load events.');
        return;
      }
      setEvents(options.data.events);
      const selected = options.data.events.find((item) => item.id === presetEventId) ?? options.data.events[0];
      if (selected) {
        setEventId(selected.id);
        setEventType(selected.mini_heading || '');
        setStartingDate(selected.date || '');
        setFee(selected.starting_fees != null ? String(selected.starting_fees) : '');
        setDetails(selected.short_description || '');
      }
    } finally {
      setLoading(false);
    }
  }, [editingId, presetEventId]);

  useEffect(() => {
    void load();
  }, [load]);

  const chooseEvent = (id: number) => {
    const selected = events.find((item) => item.id === id);
    setEventId(id);
    if (!selected) return;
    setEventType(selected.mini_heading || '');
    setStartingDate(selected.date || '');
    setFee(selected.starting_fees != null ? String(selected.starting_fees) : '');
    setDetails(selected.short_description || '');
  };

  const validImages = (files: PickedUpload[]) => {
    for (const file of files) {
      if (!DETAIL_TYPES.includes(file.mimeType)) return 'Banner and gallery images must be JPG, PNG or WebP.';
      if (file.size != null && file.size > 2 * 1024 * 1024) return 'Each image must be 2 MB or smaller.';
    }
    return null;
  };

  const submit = async () => {
    if (!eventId) {
      setToast({ tone: 'error', message: 'Choose an event.' });
      return;
    }
    if (!editingId && banners.length === 0) {
      setToast({ tone: 'error', message: 'Add at least one banner image.' });
      return;
    }
    if (mode === 'offline' && city.trim() === '') {
      setToast({ tone: 'error', message: 'City is required for in-person events.' });
      return;
    }
    const imageError = validImages([...banners, ...gallery]);
    if (imageError) {
      setToast({ tone: 'error', message: imageError });
      return;
    }
    setSaving(true);
    const payload = {
      event_id: eventId,
      event_type: eventType.trim(),
      event_details: details.trim(),
      starting_date: startingDate.trim(),
      starting_fees: fee.trim(),
      event_mode: mode,
      city: city.trim(),
      banner_images: banners,
      gallery_images: gallery,
    };
    const result = editingId ? await updateProfessionalEventDetails(editingId, payload) : await createProfessionalEventDetails(payload);
    setSaving(false);
    if (!result.ok) {
      setToast({ tone: 'error', message: result.error.message ?? 'Could not save event details.' });
      return;
    }
    setToast({ tone: 'success', message: result.data.message ?? 'Event details saved.' });
    router.replace({ pathname: '/professional/event-details', params: { id: String(eventId) } });
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded keyboardAware contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title={editingId ? 'Edit event details' : 'Add event details'} subtitle="Banners, mode, city and description" onBack={() => goBackProfessional('/professional/events')} />
        {loading ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {error ? <EmptyState title="Could not open form" description={error} actionLabel="Try again" onAction={() => void load()} tone="alert" /> : null}
        {!loading && !error ? (
          <>
            {!editingId ? (
              <OptionChips
                label="Event"
                options={events.map((item) => ({ label: item.heading, value: String(item.id) }))}
                value={eventId ? String(eventId) : ''}
                onChange={(value) => chooseEvent(Number(value))}
              />
            ) : (
              <Text style={styles.meta}>The associated event cannot be changed here.</Text>
            )}
            <Text style={styles.meta}>Banner images are required when creating details. Leave replacements empty to keep current images.</Text>
            <View style={styles.gallery}>
              {(banners.length ? banners.map((item) => item.uri) : existingBanners).map((uri) => (
                <Image key={uri} source={{ uri }} style={styles.thumb} contentFit="cover" />
              ))}
            </View>
            <PrimaryButton
              label="Add banner image"
              onPress={() => {
                void pickImageUpload().then((file) => {
                  if (file) setBanners((current) => [...current, file]);
                });
              }}
            />
            {banners.length ? <PrimaryButton label="Clear new banners" onPress={() => setBanners([])} /> : null}
            <FormInput label="Event type" value={eventType} onChangeText={setEventType} placeholder="Workshop, webinar, conference" />
            <FormInput label="Starting date" value={startingDate} onChangeText={setStartingDate} placeholder="YYYY-MM-DD" />
            <FormInput label="Starting fee (₹)" value={fee} onChangeText={setFee} keyboardType="decimal-pad" />
            <OptionChips
              label="Event mode"
              options={[
                { label: 'Online', value: 'online' },
                { label: 'In person', value: 'offline' },
              ]}
              value={mode}
              onChange={setMode}
            />
            {mode === 'offline' ? <FormInput label="City" value={city} onChangeText={setCity} placeholder="Enter city" /> : null}
            <FormInput label="Event description" value={details} onChangeText={setDetails} multiline />
            <View style={styles.gallery}>
              {(gallery.length ? gallery.map((item) => item.uri) : existingGallery).map((uri) => (
                <Image key={uri} source={{ uri }} style={styles.thumb} contentFit="cover" />
              ))}
            </View>
            <PrimaryButton
              label="Add gallery images"
              onPress={() => {
                void pickGalleryUploads().then((files) => {
                  if (files.length) setGallery((current) => [...current, ...files]);
                });
              }}
            />
            {gallery.length ? <PrimaryButton label="Clear new gallery images" onPress={() => setGallery([])} /> : null}
            <PrimaryButton label={saving ? 'Saving…' : 'Save event details'} onPress={() => void submit()} />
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
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 88, height: 88, borderRadius: 12, backgroundColor: brand.plumSoft },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
});

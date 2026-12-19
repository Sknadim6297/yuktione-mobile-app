import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { OptionChips } from '@/components/common/OptionChips';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  createProfessionalAvailability,
  fetchProfessionalAvailabilityRecord,
  fetchProfessionalManagedAvailability,
  updateProfessionalAvailability,
  type AvailabilitySlot,
} from '@/services/api/professionalRates';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

const DAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const;

type DayKey = (typeof DAYS)[number]['key'];

function addMinutes(start: string, duration: number) {
  const match = /^(\d{2}):(\d{2})$/.exec(start);
  if (!match) return '';
  const total = Number(match[1]) * 60 + Number(match[2]) + duration;
  if (total >= 24 * 60) return '';
  const hours = String(Math.floor(total / 60)).padStart(2, '0');
  const minutes = String(total % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export default function ProfessionalAvailabilityFormScreen() {
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [months, setMonths] = useState<{ value: string; label: string }[]>([]);
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [lockedMonthLabel, setLockedMonthLabel] = useState('');
  const [duration, setDuration] = useState('30');
  const [durations, setDurations] = useState<number[]>([30, 45, 60, 90, 120]);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [drafts, setDrafts] = useState<Record<DayKey, { start: string; end: string }>>({
    mon: { start: '', end: '' },
    tue: { start: '', end: '' },
    wed: { start: '', end: '' },
    thu: { start: '', end: '' },
    fri: { start: '', end: '' },
    sat: { start: '', end: '' },
    sun: { start: '', end: '' },
  });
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
      const list = await fetchProfessionalManagedAvailability();
      if (!list.ok) {
        setError(list.error.message ?? 'Could not load availability options.');
        return;
      }
      setMonths(list.data.selectable_months);
      setDurations(list.data.session_durations);
      setTimezone(list.data.timezone);

      if (editingId) {
        const current = await fetchProfessionalAvailabilityRecord(editingId);
        if (!current.ok) {
          setError(current.error.message ?? 'Could not load this availability.');
          return;
        }
        setSelectedMonths([current.data.availability.month]);
        setLockedMonthLabel(current.data.availability.month_label);
        setDuration(String(current.data.availability.session_duration));
        setSlots(current.data.availability.slots.map((slot) => ({
          weekday: slot.weekday,
          start_time: slot.start_time,
          end_time: slot.end_time,
        })));
        return;
      }
    } finally {
      setLoading(false);
    }
  }, [editingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const durationOptions = useMemo(() => {
    const values = durations.includes(Number(duration)) ? durations : [...durations, Number(duration)].filter((item) => Number.isFinite(item) && item > 0);
    return values.map((item) => ({ label: item === 120 ? '120 minutes (2 hours)' : `${item} minutes`, value: String(item) }));
  }, [duration, durations]);

  const setDraft = (day: DayKey, field: 'start' | 'end', value: string) => {
    setDrafts((current) => {
      const next = { ...current[day], [field]: value };
      if (field === 'start') {
        next.end = addMinutes(value, Number(duration) || 0);
      }
      return { ...current, [day]: next };
    });
  };

  const addSlot = (day: DayKey) => {
    const start = drafts[day].start.trim();
    const end = drafts[day].end.trim() || addMinutes(start, Number(duration) || 0);
    if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) {
      setToast({ tone: 'error', message: 'Please select both start and end times as HH:MM.' });
      return;
    }
    if (start >= end) {
      setToast({ tone: 'error', message: 'The end time must be after the start time.' });
      return;
    }
    const sameDay = slots.filter((slot) => slot.weekday === day).sort((left, right) => left.start_time.localeCompare(right.start_time));
    let previousEnd: string | null = null;
    const candidate = [...sameDay, { weekday: day, start_time: start, end_time: end }].sort((left, right) => left.start_time.localeCompare(right.start_time));
    for (const slot of candidate) {
      if (previousEnd && slot.start_time < previousEnd) {
        setToast({ tone: 'error', message: 'Time slots on the same weekday cannot overlap.' });
        return;
      }
      previousEnd = slot.end_time;
    }
    setSlots((current) => [...current, { weekday: day, start_time: start, end_time: end }]);
    setDrafts((current) => ({ ...current, [day]: { start: '', end: '' } }));
  };

  const onSave = async () => {
    if (selectedMonths.length === 0) {
      setToast({ tone: 'error', message: 'Select at least one month.' });
      return;
    }
    if (slots.length === 0) {
      setToast({ tone: 'error', message: 'Add at least one valid time slot.' });
      return;
    }
    setSaving(true);
    const input = {
      months: selectedMonths,
      session_duration: Number(duration),
      weekly_slots: slots,
    };
    const result = editingId
      ? await updateProfessionalAvailability(editingId, input)
      : await createProfessionalAvailability(input);
    setSaving(false);
    if (!result.ok) {
      const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : null;
      setToast({ tone: 'error', message: first ?? result.error.message ?? 'Could not save availability.' });
      return;
    }
    void queryClient.invalidateQueries({ queryKey: ['v1', 'experts'] });
    void queryClient.invalidateQueries({ queryKey: ['availability'] });
    setToast({ tone: 'success', message: result.data.message ?? 'Availability saved.' });
    router.replace('/professional/availability');
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader
          title={editingId ? 'Edit availability' : 'Add availability'}
          subtitle="Professional"
          showBack
          onBack={() => goBackProfessional('/professional/availability')}
        />

        {loading ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !loading ? (
          <EmptyState title="Could not open availability form" description={error} actionLabel="Back to availability" onAction={() => router.replace('/professional/availability')} tone="alert" />
        ) : null}

        {!loading && !error ? (
          <>
            <InfoBanner
              tone="info"
              title="Booking timezone"
              message={`Clients book these slots in ${timezone}. Existing bookings stay on the calendar even if you change this schedule.`}
            />

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{editingId ? 'Editing month' : 'Select months'}</Text>
              {editingId ? (
                <InfoBanner tone="info" title={lockedMonthLabel} message="This will only update this specific month." />
              ) : (
                months.map((month) => {
                  const selected = selectedMonths.includes(month.value);
                  return (
                    <Pressable
                      key={month.value}
                      style={[styles.monthRow, selected && styles.monthRowSelected]}
                      onPress={() => {
                        void hapticSelection();
                        setSelectedMonths((current) => (selected ? current.filter((item) => item !== month.value) : [...current, month.value]));
                      }}
                    >
                      <Text style={styles.monthLabel}>{month.label}</Text>
                      <Text style={styles.meta}>{selected ? 'Selected' : 'Select'}</Text>
                    </Pressable>
                  );
                })
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Session duration</Text>
              <OptionChips
                options={durationOptions}
                value={duration}
                onChange={(value) => {
                  setDuration(value);
                  setDrafts((current) => {
                    const next = { ...current };
                    for (const day of DAYS) {
                      if (next[day.key].start) {
                        next[day.key] = { ...next[day.key], end: addMinutes(next[day.key].start, Number(value) || 0) };
                      }
                    }
                    return next;
                  });
                }}
              />
            </View>

            {DAYS.map((day) => (
              <View key={day.key} style={styles.card}>
                <Text style={styles.sectionTitle}>{day.label}</Text>
                {slots.filter((slot) => slot.weekday === day.key).map((slot, index) => (
                  <View key={`${day.key}-${slot.start_time}-${index}`} style={styles.slotRow}>
                    <Text style={styles.body}>{slot.start_time} – {slot.end_time}</Text>
                    <Pressable onPress={() => setSlots((current) => current.filter((item) => item !== slot))}>
                      <Text style={styles.link}>Remove</Text>
                    </Pressable>
                  </View>
                ))}
                <FormInput label="Start time" value={drafts[day.key].start} onChangeText={(value) => setDraft(day.key, 'start', value)} placeholder="09:00" />
                <FormInput label="End time" value={drafts[day.key].end} onChangeText={(value) => setDraft(day.key, 'end', value)} placeholder="09:30" />
                <Pressable
                  onPress={() => {
                    void hapticSelection();
                    addSlot(day.key);
                  }}
                >
                  <Text style={styles.link}>Add slot</Text>
                </Pressable>
              </View>
            ))}

            <PrimaryButton label={saving ? 'Saving…' : 'Save availability'} loading={saving} onPress={() => void onSave()} />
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
  content: { gap: 16, paddingBottom: 96 },
  card: {
    backgroundColor: brand.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  body: { fontFamily: customerFonts.regular, fontSize: 14, color: brand.ink },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  monthRow: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  monthRowSelected: { borderColor: brand.plum, backgroundColor: brand.plumSoft },
  monthLabel: { flex: 1, fontFamily: customerFonts.medium, fontSize: 14, color: brand.ink },
  slotRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

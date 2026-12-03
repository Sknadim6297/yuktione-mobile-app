import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Questionnaire } from '@/features/booking/BookingDone';
import { cancelBooking, fetchExpertAvailability } from '@/services/api/booking';
import { fetchMyBookings, type MyBooking } from '@/services/api/mySpace';
import { rescheduleBooking } from '@/services/api/phase23';
import { formatInr, formatWeekdayDate } from '@/features/customer/content';
import { Card, EmptyNote, myspace } from '@/features/customer/myspace/parts';
import { useCustomerState } from '@/features/customer/store';
import { CustomerPage, TealButton } from '@/features/customer/ui';
import { customer, customerFonts } from '@/theme';

export function BookingDetailScreen({ id }: { id: number }) {
  const signedIn = useCustomerState().session?.source === 'api';
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['v1', 'my', 'booking', id],
    queryFn: () => fetchMyBookings({ scope: 'all', bookingId: id, perPage: 1 }),
    enabled: signedIn && Number.isFinite(id),
  });
  const booking = query.data?.bookings[0];

  return (
    <CustomerPage
      onBack={() => router.back()}
      nav="bookings"
      active="bookings"
      refreshing={query.isRefetching}
      onRefresh={signedIn ? () => void query.refetch() : undefined}
    >
      <Text style={myspace.pageTitle}>Booking details</Text>
      {!signedIn ? (
        <EmptyNote icon="lock-closed-outline" title="Sign in required" body="Sign in to see this booking." actionLabel="Sign in" onAction={() => router.push('/auth')} />
      ) : query.isLoading ? (
        <ActivityIndicator color={customer.teal} />
      ) : query.isError ? (
        <EmptyNote
          icon="cloud-offline-outline"
          title="Could not load this booking"
          body={query.error instanceof Error ? query.error.message : 'Check your connection and try again.'}
          actionLabel="Try again"
          onAction={() => void query.refetch()}
        />
      ) : !booking ? (
        <EmptyNote icon="calendar-clear-outline" title="Booking not found" body="This booking is not on your account." />
      ) : (
        <Detail booking={booking} onChanged={() => {
          void query.refetch();
          void client.invalidateQueries({ queryKey: ['v1', 'my'] });
        }} />
      )}
    </CustomerPage>
  );
}

function Detail({ booking, onChanged }: { booking: MyBooking; onChanged: () => void }) {
  const closed = ['cancelled', 'canceled', 'failed', 'rejected', 'completed'].includes(booking.status);
  const links = [
    booking.meeting_link,
    ...booking.sessions.map((session) => session.meeting_link),
  ].filter((link): link is string => Boolean(link));

  return (
    <View style={styles.stack}>
      <Card title={booking.professional?.name ?? 'YuktiOne professional'}>
        <Text style={myspace.body}>
          {[booking.service_name, booking.plan_type, booking.session_type].filter(Boolean).join(' · ') || 'Consultation'}
        </Text>
        <Text style={myspace.meta}>Status: {booking.status}</Text>
        <Text style={myspace.meta}>Payment: {booking.payment_status ?? booking.paid_status ?? 'Not recorded'}</Text>
        {booking.amount !== null ? <Text style={styles.price}>{formatInr(booking.amount)}</Text> : null}
        {booking.sessions_total > 1 ? (
          <Text style={myspace.body}>
            Series of {booking.sessions_total} sessions on this booking. {booking.sessions_completed} completed.
          </Text>
        ) : null}
      </Card>

      <Card title={booking.sessions_total > 1 ? 'Sessions' : 'Session'}>
        {booking.sessions.length === 0 ? (
          <Text style={myspace.body}>
            {[booking.booking_date ? formatWeekdayDate(booking.booking_date) : null, booking.time_slot].filter(Boolean).join(' · ') || 'Time not recorded'}
          </Text>
        ) : (
          booking.sessions.map((session, index) => (
            <View key={session.id} style={styles.session}>
              <View style={styles.sessionHead}>
                <Text style={myspace.strong}>Session {index + 1}</Text>
                {session.meeting_link ? <Text style={styles.meetingBadge}>Meeting</Text> : null}
              </View>
              <Text style={myspace.body}>
                {[session.date ? formatWeekdayDate(session.date) : null, session.time_slot].filter(Boolean).join(' · ')}
              </Text>
              <Text style={myspace.meta}>{session.status}</Text>
              {session.meeting_link ? (
                <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(session.meeting_link!)}>
                  <Text style={styles.link}>Join meeting</Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
        <Text style={myspace.meta}>These sessions stay on booking #{booking.id}. Rescheduling updates the next upcoming session.</Text>
      </Card>

      <Card title="Meeting link">
        {links.length === 0 ? (
          <Text style={myspace.body}>No meeting link has been saved on this booking yet.</Text>
        ) : (
          links.map((link) => (
            <Pressable key={link} accessibilityRole="link" onPress={() => void Linking.openURL(link)}>
              <Text style={styles.link}>{link}</Text>
            </Pressable>
          ))
        )}
      </Card>

      <TealButton
        label="Open chat"
        icon="chatbubbles-outline"
        onPress={() => router.push({ pathname: '/account/chats/[bookingId]', params: { bookingId: String(booking.id) } })}
      />

      <Questionnaire bookingId={booking.id} />

      {!closed ? <CancelBooking bookingId={booking.id} onChanged={onChanged} /> : null}

      {!closed && booking.reschedules_remaining > 0 && booking.professional ? (
        <Reschedule booking={booking} onChanged={onChanged} />
      ) : (
        <Text style={myspace.meta}>
          {booking.reschedules_remaining > 0
            ? 'Rescheduling is available while the booking is still open.'
            : 'No reschedules are left on this booking.'}
        </Text>
      )}
    </View>
  );
}

function CancelBooking({ bookingId, onChanged }: { bookingId: number; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const requestCancel = () => {
    Alert.alert('Cancel appointment?', 'This releases upcoming time slots on this booking. Refunds are not issued from the app.', [
      { text: 'Keep booking', style: 'cancel' },
      {
        text: 'Cancel appointment',
        style: 'destructive',
        onPress: () => {
          setBusy(true);
          void cancelBooking(bookingId)
            .then(() => onChanged())
            .catch((error: unknown) => {
              Alert.alert('Could not cancel', error instanceof Error ? error.message : 'Please try again.');
            })
            .finally(() => setBusy(false));
        },
      },
    ]);
  };
  return (
    <Pressable accessibilityRole="button" disabled={busy} onPress={requestCancel} style={styles.cancelBtn}>
      {busy ? <ActivityIndicator color={customer.danger} /> : <Text style={styles.cancelText}>Cancel upcoming sessions</Text>}
    </Pressable>
  );
}

function Reschedule({ booking, onChanged }: { booking: MyBooking; onChanged: () => void }) {
  const availability = useQuery({
    queryKey: ['v1', 'experts', booking.professional?.id, 'availability'],
    queryFn: () => fetchExpertAvailability(booking.professional!.id),
    enabled: Boolean(booking.professional?.id),
  });
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const dates = (availability.data?.dates ?? []).filter((day) => day.date > today && day.slots.some((item) => !item.booked));
  const slots = dates.find((day) => day.date === date)?.slots.filter((item) => !item.booked) ?? [];
  const save = useMutation({
    mutationFn: () =>
      rescheduleBooking(booking.id, {
        new_date: date ?? '',
        new_time_slot: slot ?? '',
        reschedule_reason: reason.trim(),
      }),
    onSuccess: (message) => {
      setNotice(message);
      setDate(null);
      setSlot(null);
      setReason('');
      onChanged();
    },
  });

  return (
    <Card title="Reschedule next session">
      <Text style={myspace.meta}>{booking.reschedules_remaining} reschedule{booking.reschedules_remaining === 1 ? '' : 's'} left. The new date has to be after today.</Text>
      {availability.isLoading ? <ActivityIndicator color={customer.teal} /> : null}
      {availability.isError ? (
        <Text style={styles.error}>{availability.error instanceof Error ? availability.error.message : 'Availability could not be loaded.'}</Text>
      ) : null}
      <View style={styles.pills}>
        {dates.slice(0, 12).map((day) => (
          <Pressable key={day.date} onPress={() => { setDate(day.date); setSlot(null); }} style={[styles.pill, date === day.date && styles.pillOn]}>
            <Text style={[styles.pillText, date === day.date && styles.pillTextOn]}>{formatWeekdayDate(day.date)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.pills}>
        {slots.map((item) => (
          <Pressable key={item.value} onPress={() => setSlot(item.value)} style={[styles.pill, slot === item.value && styles.pillOn]}>
            <Text style={[styles.pillText, slot === item.value && styles.pillTextOn]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={reason}
        onChangeText={setReason}
        placeholder="Reason for rescheduling"
        placeholderTextColor={customer.muted}
        maxLength={500}
        multiline
        style={styles.input}
      />
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {save.isError ? <Text style={styles.error}>{save.error instanceof Error ? save.error.message : 'Could not reschedule.'}</Text> : null}
      <TealButton
        label={save.isPending ? 'Saving…' : 'Save new time'}
        onPress={() => save.mutate()}
        disabled={save.isPending || !date || !slot || reason.trim().length === 0}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  price: { fontFamily: customerFonts.bold, fontSize: 20, color: customer.navy, marginTop: 6 },
  session: { gap: 2, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: customer.border },
  sessionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meetingBadge: {
    fontFamily: customerFonts.bold,
    fontSize: 10,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: customer.white,
    backgroundColor: customer.teal,
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: customer.tealDark, marginTop: 4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: customer.border, backgroundColor: customer.white },
  pillOn: { backgroundColor: customer.teal, borderColor: customer.teal },
  pillText: { fontFamily: customerFonts.semibold, fontSize: 13, color: customer.navy },
  pillTextOn: { color: customer.white },
  input: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: customer.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: customer.white,
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: customer.navy,
    textAlignVertical: 'top',
  },
  notice: { fontFamily: customerFonts.semibold, fontSize: 14, color: customer.tealDark },
  error: { fontFamily: customerFonts.regular, fontSize: 13, color: customer.danger },
  cancelBtn: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: customer.pink,
    backgroundColor: customer.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontFamily: customerFonts.semibold, fontSize: 15, color: customer.danger },
});

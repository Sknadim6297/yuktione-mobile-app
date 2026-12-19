import { router, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { AppHeader } from '@/components/common/AppHeader';
import { InfoBanner } from '@/components/common/InfoBanner';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { requireAcceptedProfessionalSession } from '@/features/professional/dashboard/acceptedSession';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { ProfessionalToast, type ProfessionalToastState } from '@/features/professional/dashboard/ProfessionalToast';
import {
  downloadProfessionalBookingDocument,
  fetchProfessionalBooking,
  fetchProfessionalBookingQuestionnaire,
  updateProfessionalBookingStatus,
  uploadProfessionalBookingDocument,
  type ProfessionalBookingDetails,
  type QuestionnaireAnswer,
} from '@/services/api/professionalBookings';
import { hapticSelection } from '@/services/feedback/haptics';
import { brand, customerFonts } from '@/theme';

function money(value?: number | null) {
  return value == null ? '—' : `₹${value.toFixed(2)}`;
}

export default function ProfessionalBookingDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const bookingId = params.id && /^\d+$/.test(params.id) ? Number(params.id) : null;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<ProfessionalBookingDetails | null>(null);
  const [answers, setAnswers] = useState<QuestionnaireAnswer[]>([]);
  const [questionnaireMessage, setQuestionnaireMessage] = useState<string | null>(null);
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ProfessionalToastState>(null);

  const load = useCallback(async () => {
    if (!bookingId) {
      setError('Booking not found.');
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
      const result = await fetchProfessionalBooking(bookingId);
      if (!result.ok) {
        if (result.status === 401) {
          router.replace('/auth?role=professional');
          return;
        }
        setError(result.error.message ?? 'Could not load this booking.');
        return;
      }
      setBooking(result.data.booking);
      const nextRemarks: Record<string, string> = {};
      result.data.booking.sessions.forEach((sessionRow) => {
        sessionRow.time_slot.forEach((slot) => {
          nextRemarks[`${sessionRow.date}|${slot}`] = sessionRow.remarks ?? '';
        });
      });
      setRemarks(nextRemarks);
      const questionnaire = await fetchProfessionalBookingQuestionnaire(bookingId);
      if (questionnaire.ok) {
        setAnswers(questionnaire.data.answers ?? []);
        setQuestionnaireMessage(questionnaire.data.success ? null : questionnaire.data.message ?? 'No questionnaire answers found.');
      } else {
        setAnswers([]);
        setQuestionnaireMessage(questionnaire.error.message ?? 'Could not load questionnaire answers.');
      }
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = (date: string, slot: string, nextStatus: 'pending' | 'completed') => {
    if (!bookingId) return;
    const key = `${date}|${slot}`;
    const remark = remarks[key]?.trim() ?? '';
    const apply = () => {
      void (async () => {
        setSaving(true);
        const result = await updateProfessionalBookingStatus({
          booking_id: bookingId,
          date,
          slot,
          remarks: remark,
          status: nextStatus,
        });
        setSaving(false);
        if (!result.ok) {
          setToast({ tone: 'error', message: result.error.message ?? 'Could not update session status.' });
          return;
        }
        setBooking(result.data.booking);
        setToast({ tone: 'success', message: result.data.message ?? 'Booking status updated successfully.' });
      })();
    };

    if (!remark) {
      Alert.alert('Continue without remarks?', 'You can still update this session status.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Continue', onPress: apply },
      ]);
      return;
    }
    apply();
  };

  const uploadDocument = async () => {
    if (!bookingId) return;
    const picked = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    if ((asset.size ?? 0) > 2 * 1024 * 1024) {
      setToast({ tone: 'error', message: 'Choose a PDF file no larger than 2 MB.' });
      return;
    }
    setSaving(true);
    const result = await uploadProfessionalBookingDocument(bookingId, {
      uri: asset.uri,
      fileName: asset.name || 'document.pdf',
      mimeType: asset.mimeType || 'application/pdf',
      size: asset.size,
    });
    setSaving(false);
    if (!result.ok) {
      const first = result.error.errors ? Object.values(result.error.errors)[0]?.[0] : null;
      setToast({ tone: 'error', message: first ?? result.error.message ?? 'Could not upload this document.' });
      return;
    }
    if (result.data.booking) setBooking(result.data.booking);
    setToast({ tone: 'success', message: result.data.message ?? 'Document uploaded successfully.' });
  };

  const openDocument = async (kind: 'professional' | 'customer', fileName: string, index = 0) => {
    if (!bookingId) return;
    try {
      await downloadProfessionalBookingDocument(bookingId, kind, fileName, index);
    } catch (downloadError) {
      setToast({ tone: 'error', message: downloadError instanceof Error ? downloadError.message : 'Could not open this document.' });
    }
  };

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader title="Booking Details" subtitle="Professional" showBack onBack={() => goBackProfessional('/professional/bookings')} />

        {loading ? <LoadingSkeleton height={220} borderRadius={16} /> : null}
        {error && !loading ? (
          <EmptyState title="Could not load booking" description={error} actionLabel="Back to bookings" onAction={() => router.replace('/professional/bookings')} tone="alert" />
        ) : null}

        {booking ? (
          <>
            <View style={styles.card}>
              <Text style={styles.kicker}>Booking #{booking.id}</Text>
              <Text style={styles.title}>{booking.customer_name || 'Customer'}</Text>
              <Text style={styles.body}>{booking.service_name || 'Service not specified'}</Text>
              {booking.sub_service_name ? <Text style={styles.meta}>{booking.sub_service_name}</Text> : null}
              <Text style={styles.badge}>{booking.status_label}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Session Details</Text>
              <Text style={styles.meta}>Date & Time</Text>
              <Text style={styles.body}>
                {booking.next_session_date || booking.booking_date || 'Not scheduled'}
                {booking.next_session_slot || booking.time_slot ? ` · ${booking.next_session_slot || booking.time_slot}` : ''}
              </Text>
              <Text style={styles.meta}>Session Plan</Text>
              <Text style={styles.body}>{(booking.plan_type || 'Plan not specified').replace(/_/g, ' ')}</Text>
              <Text style={styles.meta}>Booking Amount</Text>
              <Text style={styles.body}>{money(booking.amount)}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Customer information</Text>
              <Text style={styles.body}>{booking.customer_name || '—'}</Text>
              <Text style={styles.meta}>{booking.customer_email || 'No email'}</Text>
              <Text style={styles.meta}>{booking.customer_phone || 'No phone'}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Payment summary</Text>
              <Text style={styles.body}>Amount: {money(booking.payment.amount)}</Text>
              <Text style={styles.meta}>Status: {booking.payment.payment_status || '—'}</Text>
              <Text style={styles.meta}>Base: {money(booking.payment.base_amount)}</Text>
              <Text style={styles.meta}>CGST: {money(booking.payment.cgst_amount)} · SGST: {money(booking.payment.sgst_amount)} · IGST: {money(booking.payment.igst_amount)}</Text>
              {booking.payment.payment_method ? <Text style={styles.meta}>Method: {booking.payment.payment_method}</Text> : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Update Session Status</Text>
              {booking.sessions.length === 0 ? <Text style={styles.meta}>No session details are available.</Text> : null}
              {booking.sessions.map((sessionRow) =>
                sessionRow.time_slot.map((slot) => {
                  const key = `${sessionRow.date}|${slot}`;
                  const completed = String(sessionRow.status).toLowerCase() === 'completed';
                  return (
                    <View key={key} style={styles.session}>
                      <Text style={styles.body}>{sessionRow.date} · {slot}</Text>
                      <Text style={styles.meta}>{completed ? 'Completed' : sessionRow.status || 'Pending'}</Text>
                      <FormInput
                        label="Remarks"
                        value={remarks[key] ?? ''}
                        onChangeText={(value) => setRemarks((current) => ({ ...current, [key]: value }))}
                        placeholder="Optional remarks"
                      />
                      {sessionRow.can_update ? (
                        <PrimaryButton
                          label={completed ? 'Mark pending' : 'Mark completed'}
                          loading={saving}
                          onPress={() => updateStatus(sessionRow.date, slot, completed ? 'pending' : 'completed')}
                        />
                      ) : (
                        <InfoBanner tone="warning" title="Session locked" message="Cancelled sessions cannot be updated." />
                      )}
                    </View>
                  );
                }),
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>History</Text>
              <Text style={styles.meta}>Reschedules: {booking.history.reschedule_count}</Text>
              {booking.history.original_date ? <Text style={styles.meta}>Original date: {booking.history.original_date}</Text> : null}
              {booking.history.reschedule_reason ? <Text style={styles.body}>{booking.history.reschedule_reason}</Text> : null}
              {booking.remarks ? <Text style={styles.body}>Admin remarks: {booking.remarks}</Text> : null}
              {booking.history.remarks_for_professional ? <Text style={styles.body}>{booking.history.remarks_for_professional}</Text> : null}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Questionnaire</Text>
              {questionnaireMessage ? <Text style={styles.meta}>{questionnaireMessage}</Text> : null}
              {answers.map((answer, index) => (
                <View key={`${answer.question}-${index}`} style={styles.session}>
                  <Text style={styles.body}>{index + 1}. {answer.question}</Text>
                  <Text style={styles.meta}>{answer.answer}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Documents</Text>
              {booking.professional_document ? (
                <Pressable onPress={() => void openDocument('professional', booking.professional_document?.name || 'document.pdf')}>
                  <Text style={styles.link}>Preview your PDF: {booking.professional_document.name}</Text>
                </Pressable>
              ) : (
                <Text style={styles.meta}>No professional document uploaded.</Text>
              )}
              <PrimaryButton label={booking.professional_document ? 'Update PDF' : 'Upload PDF'} loading={saving} onPress={() => void uploadDocument()} />
              {booking.customer_documents.length === 0 ? <Text style={styles.meta}>No customer documents provided.</Text> : null}
              {booking.customer_documents.map((document) => (
                <Pressable key={`${document.index}-${document.name}`} onPress={() => void openDocument('customer', document.name, document.index)}>
                  <Text style={styles.link}>Customer document: {document.name}</Text>
                </Pressable>
              ))}
            </View>

            {booking.meeting_link ? (
              <Pressable onPress={() => void Linking.openURL(booking.meeting_link!)}>
                <Text style={styles.link}>Join meeting</Text>
              </Pressable>
            ) : (
              <Text style={styles.meta}>Meeting link not available</Text>
            )}

            <PrimaryButton
              label="Create additional service"
              onPress={() => {
                void hapticSelection();
                router.push({ pathname: '/professional/additional-service-form', params: { bookingId: String(booking.id) } });
              }}
            />
            <PrimaryButton
              label="Chat with customer"
              onPress={() => {
                void hapticSelection();
                router.push({ pathname: '/professional/booking-chat', params: { bookingId: String(booking.id) } });
              }}
            />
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
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  session: { gap: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: brand.divider },
  kicker: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  title: { fontFamily: customerFonts.semibold, fontSize: 20, color: brand.ink },
  sectionTitle: { fontFamily: customerFonts.semibold, fontSize: 16, color: brand.ink },
  badge: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plum },
  meta: { fontFamily: customerFonts.regular, fontSize: 13, color: brand.grey },
  body: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.ink },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
});

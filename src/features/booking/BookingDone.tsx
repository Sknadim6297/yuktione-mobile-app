import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BrandGradient, PrimaryButton } from '@/components/brand';
import { Banner, StepCard, SummaryRow, bookingStyles } from '@/features/booking/bookingUi';
import { PriceBreakdown, SessionList } from '@/features/booking/BookingReview';
import { Skeleton } from '@/features/customer/home/media';
import {
  fetchBookingQuestions,
  submitBookingAnswers,
  type BookingQuestion,
  type ConfirmedBooking,
} from '@/services/api/booking';
import { fetchSavedBookingAnswers } from '@/services/api/phase23';
import { brand, customerFonts } from '@/theme';

const OTHER = 'Other';

export function BookingDone({ booking }: { booking: ConfirmedBooking }) {
  return (
    <>
      <View style={styles.hero}>
        <BrandGradient colors={[brand.plumDeep, brand.plum, brand.magenta]} angle={135} style={styles.heroBg} />
        <View style={styles.heroIcon}>
          <Ionicons name="checkmark" size={34} color={brand.plum} />
        </View>
        <Text style={styles.heroTitle} accessibilityRole="header">
          Booking confirmed
        </Text>
        <Text style={styles.heroBody}>
          Your {booking.sessions.length === 1 ? 'session' : 'sessions'}
          {booking.professional.name ? ` with ${booking.professional.name}` : ''} {booking.sessions.length === 1 ? 'is' : 'are'} booked. A
          confirmation email is on its way.
        </Text>
      </View>

      <StepCard icon="calendar-outline" title="Your sessions" hint="Join from My Bookings when it's time.">
        <SessionList sessions={booking.sessions} />
      </StepCard>

      <StepCard icon="wallet-outline" title="Payment">
        <PriceBreakdown amounts={booking.amounts} totalLabel="Amount paid" />
        <SummaryRow label="Payment ID" value={booking.payment_id} />
      </StepCard>

      {booking.has_questions ? <Questionnaire bookingId={booking.id} /> : null}
    </>
  );
}

type Draft = Record<number, { answer: string; other: string }>;

function answerReady(value: { answer: string; other: string } | undefined): boolean {
  if (!value?.answer.trim()) return false;
  if (value.answer === OTHER && !value.other.trim()) return false;
  return true;
}

export function Questionnaire({ bookingId }: { bookingId: number }) {
  const questions = useQuery({
    queryKey: ['v1', 'bookings', bookingId, 'questions'],
    queryFn: () => fetchBookingQuestions(bookingId),
  });
  const saved = useQuery({
    queryKey: ['v1', 'bookings', bookingId, 'saved-answers'],
    queryFn: () => fetchSavedBookingAnswers(bookingId),
  });
  const [overrides, setOverrides] = useState<Draft>({});
  const [index, setIndex] = useState(0);
  const savedDraft = useMemo(() => {
    const next: Draft = {};
    if (!questions.data || !saved.data) return next;
    for (const row of saved.data) {
      const question = questions.data.find((item) => item.id === row.mcq_id);
      if (!question) continue;
      const known = question.options.includes(row.selected_answer);
      next[row.mcq_id] = known
        ? { answer: row.selected_answer, other: '' }
        : question.has_other
          ? { answer: OTHER, other: row.other_answer || row.selected_answer }
          : { answer: row.selected_answer, other: '' };
    }
    return next;
  }, [questions.data, saved.data]);
  const draft = { ...savedDraft, ...overrides };
  const submit = useMutation({
    mutationFn: () => {
      const rows = questions.data ?? [];
      return submitBookingAnswers(
        bookingId,
        rows.map((question) => {
          const value = draft[question.id] ?? { answer: '', other: '' };
          return {
            mcq_id: question.id,
            answer: value.answer.trim(),
            other_answer: value.answer === OTHER ? value.other.trim() || null : null,
          };
        }),
      );
    },
    onSuccess: () => {
      void saved.refetch();
    },
  });

  const set = (id: number, patch: Partial<{ answer: string; other: string }>) =>
    setOverrides((current) => ({ ...current, [id]: { answer: '', other: '', ...draft[id], ...current[id], ...patch } }));

  if (questions.isLoading || saved.isLoading) {
    return <Skeleton style={styles.skeleton} />;
  }
  if (questions.isError || saved.isError) {
    return (
      <StepCard icon="chatbubbles-outline" title="Help your expert prepare">
        <Banner tone="error" text="The questionnaire could not be loaded. Check your connection and try again." />
        <PrimaryButton label="Try again" onPress={() => { void questions.refetch(); void saved.refetch(); }} />
      </StepCard>
    );
  }
  if (!questions.data?.length) return null;

  const list = questions.data;
  const current = list[Math.min(index, list.length - 1)];
  if (!current) return null;
  const complete = list.every((question) => answerReady(draft[question.id]));

  if (submit.isSuccess) {
    return (
      <StepCard icon="chatbubbles-outline" title="Answers shared">
        <Banner tone="success" text={submit.data} />
        {list.map((question) => (
          <Text key={question.id} style={styles.savedLine}>
            {question.question}: {draft[question.id]?.answer === OTHER ? draft[question.id]?.other : draft[question.id]?.answer}
          </Text>
        ))}
      </StepCard>
    );
  }

  return (
    <StepCard
      icon="chatbubbles-outline"
      title="Help your expert prepare"
      hint={`Question ${index + 1} of ${list.length}. Every question is required. A later submit updates the same saved answers.`}
    >
      {(saved.data?.length ?? 0) > 0 ? (
        <Banner tone="success" text="You already have saved answers for this service. Review them, then submit to update the same record." />
      ) : null}
      <QuestionField question={current} value={draft[current.id]} onChange={(patch) => set(current.id, patch)} />
      {!answerReady(draft[current.id]) ? <Banner tone="error" text="Choose or type an answer before continuing." /> : null}
      <View style={styles.navRow}>
        <Pressable
          accessibilityRole="button"
          disabled={index === 0}
          onPress={() => setIndex((value) => Math.max(0, value - 1))}
          style={[styles.navBtn, index === 0 && styles.navOff]}
        >
          <Text style={styles.navText}>Previous</Text>
        </Pressable>
        {index < list.length - 1 ? (
          <Pressable
            accessibilityRole="button"
            disabled={!answerReady(draft[current.id])}
            onPress={() => setIndex((value) => Math.min(list.length - 1, value + 1))}
            style={[styles.navBtn, styles.navNext, !answerReady(draft[current.id]) && styles.navOff]}
          >
            <Text style={[styles.navText, styles.navTextOn]}>Next</Text>
          </Pressable>
        ) : null}
      </View>
      {submit.isError ? <Banner tone="error" text={submit.error.message} /> : null}
      <PrimaryButton
        label="Share answers"
        icon="send"
        onPress={() => submit.mutate()}
        disabled={!complete}
        loading={submit.isPending}
      />
    </StepCard>
  );
}

function QuestionField({
  question,
  value,
  onChange,
}: {
  question: BookingQuestion;
  value: { answer: string; other: string } | undefined;
  onChange: (patch: Partial<{ answer: string; other: string }>) => void;
}) {
  const options = question.has_other && !question.options.includes(OTHER) ? [...question.options, OTHER] : question.options;
  return (
    <View style={styles.question}>
      <Text style={styles.questionText}>{question.question}</Text>
      {question.type === 'text' || !options.length ? (
        <TextInput
          value={value?.answer ?? ''}
          onChangeText={(answer) => onChange({ answer })}
          placeholder="Type your answer"
          placeholderTextColor="#A8A1A6"
          multiline
          maxLength={1000}
          accessibilityLabel={question.question}
          style={styles.textArea}
        />
      ) : (
        <View style={styles.options} accessibilityRole="radiogroup">
          {options.map((option) => {
            const on = value?.answer === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => onChange({ answer: option })}
                style={({ pressed }) => [bookingStyles.pill, styles.option, on && bookingStyles.pillOn, pressed && styles.pressed]}
              >
                <Text style={[bookingStyles.pillText, on && bookingStyles.pillTextOn]}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {value?.answer === OTHER ? (
        <TextInput
          value={value.other}
          onChangeText={(other) => onChange({ other })}
          placeholder="Tell us more"
          placeholderTextColor="#A8A1A6"
          maxLength={1000}
          accessibilityLabel={`${question.question}, other answer`}
          style={styles.textArea}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  hero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderRadius: 16,
    overflow: 'hidden',
  },
  heroBg: { borderRadius: 16 },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.white,
    marginBottom: 4,
  },
  heroTitle: { fontFamily: customerFonts.bold, fontSize: 22, color: brand.white },
  heroBody: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.92)', textAlign: 'center' },
  skeleton: { width: '100%', height: 160, borderRadius: 16 },
  question: { gap: 10 },
  questionText: { fontFamily: customerFonts.semibold, fontSize: 14.5, lineHeight: 21, color: brand.ink },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 40 },
  savedLine: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.ink },
  navRow: { flexDirection: 'row', gap: 8 },
  navBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.silver,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.white,
  },
  navNext: { backgroundColor: brand.plum, borderColor: brand.plum },
  navOff: { opacity: 0.45 },
  navText: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.ink },
  navTextOn: { color: brand.white },
  textArea: {
    minHeight: 48,
    maxHeight: 140,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.silver,
    backgroundColor: brand.white,
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.ink,
    textAlignVertical: 'top',
  },
});

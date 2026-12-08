import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { FadeInView, PressableScale } from '@/components/motion';
import {
  formatStamp,
  newCompletionKey,
  useAccountScope,
  usePsychologyOptions,
  useSaveEntry,
  useToolHistory,
} from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { ToolProgress } from '@/features/tools/chrome/ToolProgress';
import { MoodFace } from '@/features/tools/mood/MoodFace';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { isMoodEmotionValidationError, saveMoodCheckin, type MoodEntry, type MoodTone, type PsychologyOptions } from '@/services/api/mySpace';
import { customerFonts, motion, shadows, toolPalette } from '@/theme';

const HERO = require('../../../../assets/illustrations/tools/daily-mood-hero-3d.jpg');

type Step = 'welcome' | 'mood' | 'emotions' | 'reflection' | 'success' | 'history';

const FLOW_STEPS = [
  { id: 'mood', label: 'Mood' },
  { id: 'emotions', label: 'Emotions' },
  { id: 'reflection', label: 'Write' },
  { id: 'success', label: 'Done' },
] as const;

const MOOD_ACCENT = toolPalette.teal;
const MOOD_ROW_COLORS = new Map([
  ['very-happy', { row: '#F2F8EA', tile: '#F5F6C2' }],
  ['good', { row: '#F1F7F2', tile: '#EEF8DA' }],
  ['neutral', { row: '#F9F4EF', tile: '#FFF6E6' }],
  ['sad', { row: '#FCEBEE', tile: '#FBDFE3' }],
  ['stressed', { row: '#FDEAEE', tile: '#FDE4E7' }],
]);

const TONE: Record<MoodTone, { bg: string; ink: string; soft: string }> = {
  positive: { bg: '#F8EAF1', ink: '#8A0F4D', soft: '#FFF8FB' },
  neutral: { bg: '#F6E9C8', ink: '#8A6A1F', soft: '#FFFBF0' },
  difficult: { bg: '#F8D9E2', ink: '#9B3A55', soft: '#FFF5F8' },
};

const GROUP_LABEL: Record<MoodTone, string> = {
  positive: 'Positive',
  neutral: 'Neutral',
  difficult: 'Difficult',
};

function goBackHome(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/tools');
}

export function MoodCheckinScreen() {
  const account = useAccountScope();
  const options = usePsychologyOptions();
  const save = useSaveEntry(saveMoodCheckin);
  const saving = useRef(false);
  const { width } = useWindowDimensions();
  const history = useToolHistory('moods', 20);

  const [key, setKey] = useState(newCompletionKey);
  const [mood, setMood] = useState<string | null>(null);
  const [emotions, setEmotions] = useState<string[]>([]);
  const [reflection, setReflection] = useState('');
  const [step, setStep] = useState<Step>('welcome');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const config = options.data?.mood;

  const selectedMood = useMemo(
    () => config?.moods.find((item) => item.key === mood) ?? null,
    [config, mood],
  );
  const allowedEmotions = selectedMood?.emotion_keys;
  const maxEmotions = config?.max_emotions ?? 0;
  const selectedEmotions = emotions.filter((emotion) => allowedEmotions?.includes(emotion)).slice(0, maxEmotions);
  const canContinue = Boolean(allowedEmotions && config && selectedEmotions.length >= config.min_emotions);

  useEffect(() => {
    if (!allowedEmotions) return;
    setEmotions((current) => {
      const valid = current.filter((emotion) => allowedEmotions.includes(emotion)).slice(0, maxEmotions);
      return valid.length === current.length ? current : valid;
    });
  }, [allowedEmotions, maxEmotions]);

  const restart = () => {
    setKey(newCompletionKey());
    setMood(null);
    setEmotions([]);
    setReflection('');
    setStep('mood');
    setErrorMessage(null);
    save.reset();
  };

  const toggleEmotion = (emotionKey: string) => {
    if (!allowedEmotions?.includes(emotionKey)) return;
    setEmotions((current) => {
      const valid = current.filter((emotion) => allowedEmotions.includes(emotion)).slice(0, maxEmotions);
      if (valid.includes(emotionKey)) return valid.filter((item) => item !== emotionKey);
      return valid.length >= maxEmotions ? valid : [...valid, emotionKey];
    });
  };

  const onSave = () => {
    if (!selectedMood || !canContinue || saving.current || save.isPending) return;
    saving.current = true;
    setErrorMessage(null);
    save.mutate(
      {
        completion_key: key,
        mood: selectedMood.key,
        emotions: selectedEmotions,
        reflection: reflection.trim() || undefined,
      },
      {
        onSuccess: () => setStep('success'),
        onError: (error) => {
          if (isMoodEmotionValidationError(error)) {
            setEmotions([]);
            setStep('emotions');
            void options.refetch();
            setErrorMessage('Review the emotions for your current mood, then try saving again. Your note is still here.');
            return;
          }
          setErrorMessage(error.message || 'Nothing was saved. You can try again.');
        },
        onSettled: () => { saving.current = false; },
      },
    );
  };

  const activeStep = step;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (saving.current) return true;
      if (activeStep === 'welcome') {
        goBackHome();
        return true;
      }
      if (activeStep === 'mood') {
        setStep('welcome');
        return true;
      }
      if (activeStep === 'emotions') {
        setStep('mood');
        return true;
      }
      if (activeStep === 'reflection') {
        setStep('emotions');
        return true;
      }
      if (activeStep === 'success' || activeStep === 'history') {
        setStep('welcome');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeStep]);

  const goBack = () => {
    if (saving.current) return;
    if (activeStep === 'welcome') goBackHome();
    else if (activeStep === 'mood') setStep('welcome');
    else if (activeStep === 'emotions') setStep('mood');
    else if (activeStep === 'reflection') setStep('emotions');
    else setStep('welcome');
  };

  if (!account.enabled) {
    return (
      <CustomerPage onBack={goBackHome}>
        <WaveDecor />
        <WelcomePanel
          onStart={() => undefined}
          showCta={false}
          compact={width < 360}
        />
        <SignInToSave what="check-in" />
      </CustomerPage>
    );
  }

  if (options.isLoading) {
    return (
      <CustomerPage onBack={goBackHome}>
        <ActivityIndicator color={toolPalette.teal} style={{ marginTop: 40 }} />
      </CustomerPage>
    );
  }

  if (options.isError || !config) {
    return (
      <CustomerPage onBack={goBackHome}>
        <StateCard
          icon="cloud-offline-outline"
          title="Could not load this tool"
          body={options.error?.message ?? 'Check your connection and try again.'}
          action="Try again"
          onAction={() => void options.refetch()}
        />
      </CustomerPage>
    );
  }

  if (!config.open) {
    return (
      <CustomerPage onBack={goBackHome}>
        <StateCard
          icon="pause-circle-outline"
          title="Not available right now"
          body="This tool has been paused on YuktiOne. Please check back later."
          action="Back to tools"
          onAction={goBackHome}
        />
      </CustomerPage>
    );
  }

  const historyEntries =
    history.data?.pages.flatMap((page) => (page.kind === 'moods' ? page.entries : [])) ?? [];

  const footer =
    activeStep === 'mood' ? (
      <PrimaryAction label="Continue" disabled={!allowedEmotions} moodContinue onPress={() => setStep('emotions')} />
    ) : activeStep === 'emotions' ? (
      <View style={styles.footerStack}>
        <PrimaryAction
          label="Continue"
          moodContinue
          disabled={!canContinue || options.isFetching}
          onPress={() => {
            setErrorMessage(null);
            setStep('reflection');
          }}
        />
        <TextLink label="Back" onPress={() => setStep('mood')} />
      </View>
    ) : activeStep === 'reflection' ? (
      <View style={styles.footerStack}>
        <PrimaryAction
          label={save.isPending ? 'Saving…' : 'Save My Mood'}
          moodContinue
          disabled={save.isPending || !canContinue}
          loading={save.isPending}
          onPress={onSave}
        />
        <TextLink
          label="Back"
          onPress={() => {
            if (!saving.current) setStep('emotions');
          }}
        />
      </View>
    ) : null;

  return (
    <CustomerPage
      onBack={goBack}
      dismissKeyboardOnDrag
      footer={footer}
      right={
        activeStep === 'welcome' || activeStep === 'success' ? (
          <IconButton icon="time-outline" label="Mood history" onPress={() => setStep('history')} />
        ) : undefined
      }
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <WaveDecor />

        {activeStep === 'welcome' ? (
          <FadeInView key="welcome" style={styles.step}>
            <WelcomePanel
              compact={width < 360}
              onStart={() => {
                if (save.data) restart();
                else setStep('mood');
              }}
              onHistory={() => setStep('history')}
              showCta
            />
          </FadeInView>
        ) : null}

        {activeStep !== 'welcome' && activeStep !== 'history' ? (
          <View style={styles.moodContentWidth}>
            <ToolProgress
              steps={[...FLOW_STEPS]}
              current={activeStep}
              accent={MOOD_ACCENT}
              accentSoft={toolPalette.mintDeep}
              ink={toolPalette.navy}
            />
          </View>
        ) : null}

        {activeStep === 'mood' ? (
          <FadeInView key="mood" style={[styles.moodContentWidth, styles.moodPanel]}>
            <View style={styles.moodHeading}>
              <View style={styles.moodHeadingIcon}>
                <Ionicons name="sunny" size={24} color="#C3196B" />
              </View>
              <Text accessibilityRole="header" style={styles.moodHeadingText}>
                How are you <Text style={styles.moodHeadingAccent}>feeling today?</Text>
              </Text>
            </View>
            <View accessibilityRole="radiogroup" style={styles.moodOptions}>
              {config.moods.map((option) => (
                <MoodPickCard
                  key={option.key}
                  label={option.label}
                  caption={option.caption}
                  moodKey={option.key}
                  tone={option.tone}
                  selected={mood === option.key}
                  onPress={() => {
                    if (mood === option.key) return;
                    setMood(option.key);
                    setEmotions([]);
                    setErrorMessage(null);
                  }}
                />
              ))}
            </View>
            {selectedMood && !allowedEmotions ? (
              <StateCard icon="cloud-offline-outline" title="Emotion options unavailable"
                body="Reload to get the options for this mood." action="Try again"
                onAction={() => void options.refetch()} />
            ) : null}
          </FadeInView>
        ) : null}

        {activeStep === 'emotions' ? (
          <FadeInView key="emotions" style={[styles.step, styles.moodContentWidth]}>
            <Text style={styles.screenTitle}>What emotions are you noticing?</Text>
            <Text style={styles.screenLead}>
              Choose {config.min_emotions}–{config.max_emotions} that fit right now.
            </Text>
            {errorMessage ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={toolPalette.danger} />
                <Text accessibilityRole="alert" style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
            {selectedMood ? (
              <View style={styles.selectedMoodChip}>
                <MoodFace moodKey={selectedMood.key} tone={selectedMood.tone} size={28} />
                <Text style={styles.selectedMoodText}>{selectedMood.label}</Text>
              </View>
            ) : null}
            {config.emotion_groups.map((group) => ({
              ...group,
              emotions: group.emotions.filter((emotion) => allowedEmotions?.includes(emotion.key)),
            })).filter((group) => group.emotions.length > 0).map((group) => (
              <View key={group.tone} style={styles.groupCard}>
                <Text style={[styles.groupLabel, { color: TONE[group.tone].ink }]}>
                  {GROUP_LABEL[group.tone]}
                </Text>
                <View style={styles.chipWrap}>
                  {group.emotions.map((emotion) => {
                    const on = selectedEmotions.includes(emotion.key);
                    return (
                      <EmotionChip
                        key={emotion.key}
                        label={emotion.label}
                        selected={on}
                        disabled={!on && selectedEmotions.length >= maxEmotions}
                        onPress={() => toggleEmotion(emotion.key)}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
            <Text style={styles.count}>
              {selectedEmotions.length} of {maxEmotions} selected
            </Text>
            {selectedEmotions.length > 0 ? (
              <TextLink label="Clear all" onPress={() => setEmotions([])} />
            ) : null}
          </FadeInView>
        ) : null}

        {activeStep === 'reflection' ? (
          <FadeInView key="reflection" style={[styles.step, styles.moodContentWidth]}>
            <Text style={styles.screenTitle}>Add a note</Text>
            <Text style={styles.screenLead}>Optional. A few words can help you notice patterns over time.</Text>
            <View style={styles.writeCard}>
              <Text style={styles.writeLabel}>What&apos;s on your mind today?</Text>
              <TextInput
                value={reflection}
                onChangeText={setReflection}
                maxLength={config.reflection_max}
                placeholder="Write anything on your mind…"
                placeholderTextColor={toolPalette.muted}
                multiline
                textAlignVertical="top"
                accessibilityLabel="Reflection, optional"
                style={styles.area}
              />
              <Text style={styles.counter}>
                {reflection.length} / {config.reflection_max}
              </Text>
            </View>
            {errorMessage ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={toolPalette.danger} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
          </FadeInView>
        ) : null}

        {activeStep === 'success' && save.data ? (
          <SuccessPanel
            moodKey={save.data.entry.mood_key}
            moodLabel={save.data.entry.mood_label ?? selectedMood?.label ?? 'Mood recorded'}
            tone={selectedMood?.tone ?? 'neutral'}
            emotions={save.data.entry.emotions.map((item) => item.label)}
            reflection={save.data.entry.reflection}
            created={save.data.created}
            onAgain={restart}
            onHistory={() => setStep('history')}
          />
        ) : null}

        {activeStep === 'history' ? (
          <FadeInView key="history" style={styles.step}>
            <Text style={styles.screenTitle}>Mood History</Text>
            <Text style={styles.screenLead}>Your saved check-ins from this YuktiOne account.</Text>
            {history.isLoading ? (
              <ActivityIndicator color={toolPalette.teal} />
            ) : history.isError ? (
              <Text style={styles.empty}>Could not load history. Try again later.</Text>
            ) : historyEntries.length === 0 ? (
              <Text style={styles.empty}>No mood check-ins yet.</Text>
            ) : (
              historyEntries.map((entry) => <HistoryCard key={entry.id} entry={entry} />)
            )}
            <TextLink label="Back" onPress={() => setStep('welcome')} />
          </FadeInView>
        ) : null}
      </KeyboardAvoidingView>
    </CustomerPage>
  );
}

function WelcomePanel({
  onStart,
  onHistory,
  showCta,
  compact,
}: {
  onStart: () => void;
  onHistory?: () => void;
  showCta: boolean;
  compact?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    enter.value = withTiming(1, { duration: reduceMotion ? 0 : 520, easing: Easing.out(Easing.cubic) });
  }, [enter, reduceMotion]);
  const artStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ scale: 0.94 + enter.value * 0.06 }],
  }));

  return (
    <View style={styles.welcome}>
      <Animated.View style={[styles.heroWrap, artStyle]}>
        <View style={styles.heroGlow} />
        <Image
          source={HERO}
          style={[styles.heroImage, compact && styles.heroImageCompact]}
          resizeMode="contain"
          accessibilityLabel="Daily Mood Check-in illustration"
        />
      </Animated.View>
      <Text style={styles.kicker}>YUKTIONE · WELLNESS</Text>
      <Text style={styles.heroTitle}>Daily Mood Check-in</Text>
      <Text style={styles.heroBody}>
        Take a moment to notice how you feel. A short check-in can help you track patterns over time.
      </Text>
      <View style={styles.featureCard}>
        <FeatureRow icon="calendar-outline" title="Log your current mood" body="Choose the option that best fits how you feel." />
        <FeatureRow icon="create-outline" title="Add a short note" body="Optional reflection, up to 1,000 characters." />
        <FeatureRow icon="analytics-outline" title="See your mood insights" body="Review saved check-ins in your history." />
      </View>
      {showCta ? (
        <>
          <PrimaryAction label="Check In Now" icon="arrow-forward" onPress={onStart} />
          {onHistory ? <TextLink label="View history" onPress={onHistory} /> : null}
        </>
      ) : null}
    </View>
  );
}

function FeatureRow({
  icon,
  title,
  body,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={16} color={toolPalette.teal} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureBody}>{body}</Text>
      </View>
    </View>
  );
}

function MoodPickCard({
  label,
  caption,
  moodKey,
  tone,
  selected,
  onPress,
}: {
  label: string;
  caption: string;
  moodKey: string;
  tone: MoodTone;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = MOOD_ROW_COLORS.get(moodKey) ?? { row: TONE[tone].soft, tile: TONE[tone].bg };

  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityLabel={`${label}. ${caption}`}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      scaleTo={0.99}
      style={[styles.moodPick, { backgroundColor: colors.row }, selected && styles.moodPickOn]}
    >
      <View style={[styles.moodFaceTile, { backgroundColor: colors.tile }]}>
        <MoodFace moodKey={moodKey} tone={tone} size={31} />
      </View>
      <View style={styles.moodCopy}>
        <Text style={styles.moodPickLabel}>{label}</Text>
        <Text style={styles.moodPickCaption}>{caption}</Text>
      </View>
      <View style={[styles.moodRadio, selected && styles.moodRadioOn]}>
        {selected ? <View style={styles.moodRadioDot} /> : null}
      </View>
    </PressableScale>
  );
}

function EmotionChip({
  label,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    if (selected) {
      scale.value = withSequence(
        withTiming(1.06, { duration: 120, easing: Easing.out(Easing.cubic) }),
        withSpring(1, motion.spring.snappy),
      );
    }
  }, [reduceMotion, scale, selected]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.96}
      style={styles.chipTouch}
    >
      <Animated.View
        style={[
          styles.chip,
          selected && styles.chipSelected,
          disabled && styles.chipLocked,
          animatedStyle,
        ]}
      >
        <Text style={styles.chipText}>{label}</Text>
        {selected ? <Ionicons name="checkmark-circle" size={16} color={MOOD_ACCENT} /> : null}
      </Animated.View>
    </PressableScale>
  );
}

function SuccessPanel({
  moodKey,
  moodLabel,
  tone,
  emotions,
  reflection,
  created,
  onAgain,
  onHistory,
}: {
  moodKey: string;
  moodLabel: string;
  tone: MoodTone;
  emotions: string[];
  reflection: string | null | undefined;
  created: boolean;
  onAgain: () => void;
  onHistory: () => void;
}) {
  const openPsychologists = () => {
    router.push({
      pathname: '/experts/browse',
      params: { category: 'mental-health' },
    });
  };
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: reduceMotion ? 0 : 650,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.94 + progress.value * 0.06 }],
  }));

  return (
    <FadeInView style={[styles.step, styles.moodContentWidth]}>
      <Text style={styles.screenTitle}>Your Mood Insight</Text>
      <Animated.View style={[styles.banner, animatedStyle]}>
        <View style={styles.bannerFace}>
          <MoodFace moodKey={moodKey} tone={tone} size={64} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerEyebrow}>Today&apos;s check-in</Text>
          <Text style={styles.bannerTitle}>You&apos;re feeling {moodLabel}</Text>
        </View>
      </Animated.View>

      <View style={styles.insightCard}>
        <Ionicons name="leaf-outline" size={18} color={toolPalette.teal} />
        <Text style={styles.insightText}>
          {created
            ? 'Your mood is saved to your YuktiOne account. You can revisit it anytime in history.'
            : 'This check-in was already saved — nothing was duplicated.'}
        </Text>
      </View>

      {emotions.length > 0 ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Emotions you noticed</Text>
          <Text style={styles.panelBody}>{emotions.join(' · ')}</Text>
        </View>
      ) : null}

      {reflection ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Your note</Text>
          <Text style={styles.panelBody}>{reflection}</Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Would you like to talk to someone?</Text>
        <Text style={styles.panelBody}>
          A supportive conversation with a psychologist can help you explore your feelings and thoughts.
        </Text>
        <PrimaryAction label="Connect with a Psychologist" compact onPress={openPsychologists} />
      </View>

      <View style={styles.actionRow}>
        <SecondaryAction label="View History" onPress={onHistory} />
        <PrimaryAction label="Check In Again" compact onPress={onAgain} />
      </View>
    </FadeInView>
  );
}

function HistoryCard({ entry }: { entry: MoodEntry }) {
  const tone: MoodTone =
    entry.emotions[0]?.tone ??
    (entry.mood_key === 'sad' || entry.mood_key === 'stressed'
      ? 'difficult'
      : entry.mood_key === 'neutral'
        ? 'neutral'
        : 'positive');

  return (
    <View style={styles.historyCard}>
      <View style={[styles.historyFace, { backgroundColor: TONE[tone].soft }]}>
        <MoodFace moodKey={entry.mood_key} tone={tone} size={40} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.historyTop}>
          <Text style={styles.historyTitle}>{entry.mood_label ?? 'Mood check-in'}</Text>
          <Text style={styles.historyDate}>{formatStamp(entry.checked_in_at)}</Text>
        </View>
        {entry.emotions.length ? (
          <Text style={styles.historyMeta} numberOfLines={1}>
            {entry.emotions.map((e) => e.label).join(' · ')}
          </Text>
        ) : null}
        {entry.reflection ? (
          <Text style={styles.historyNote} numberOfLines={2}>
            {entry.reflection}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function WaveDecor() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.waveTeal} />
      <View style={styles.waveLavender} />
    </View>
  );
}

function PrimaryAction({
  label,
  onPress,
  disabled,
  loading,
  icon,
  compact,
  moodContinue,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  compact?: boolean;
  moodContinue?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(inactive), busy: Boolean(loading) }}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.primary,
        compact && styles.primaryCompact,
        moodContinue && styles.moodContinue,
        inactive && styles.primaryDisabled,
      ]}
    >
      {loading ? <ActivityIndicator color={toolPalette.white} /> : null}
      {!loading ? <Text style={styles.primaryText}>{label}</Text> : null}
      {!loading && icon ? <Ionicons name={icon} size={18} color={toolPalette.white} /> : null}
    </PressableScale>
  );
}

function SecondaryAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.secondary}>
      <Text style={styles.secondaryText}>{label}</Text>
    </PressableScale>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.linkBtn}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

function StateCard({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.state}>
      <View style={styles.stateIcon}>
        <Ionicons name={icon} size={22} color={toolPalette.teal} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateBody}>{body}</Text>
      <PrimaryAction label={action} onPress={onAction} />
    </View>
  );
}

/** Kept so AccountTools can still export a stable mood entry point if needed. */
export type MoodConfig = PsychologyOptions['mood'];

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 14 },
  step: { gap: 14, marginTop: 4, paddingBottom: 12 },
  footerStack: { gap: 10 },
  welcome: { gap: 14 },

  heroWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  heroGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: toolPalette.lavender,
    opacity: 0.55,
  },
  heroImage: { width: 236, height: 198, borderRadius: 24 },
  heroImageCompact: { width: 188, height: 158, borderRadius: 20 },
  kicker: {
    textAlign: 'center',
    fontFamily: customerFonts.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: toolPalette.teal,
  },
  heroTitle: {
    textAlign: 'center',
    fontFamily: customerFonts.bold,
    fontSize: 28,
    letterSpacing: -0.5,
    color: toolPalette.navy,
  },
  heroBody: {
    textAlign: 'center',
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: toolPalette.muted,
    paddingHorizontal: 6,
  },
  featureCard: {
    backgroundColor: toolPalette.white,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: toolPalette.line,
    ...shadows.sm,
  },
  featureRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: toolPalette.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontFamily: customerFonts.semibold, fontSize: 14, color: toolPalette.navy },
  featureBody: { fontFamily: customerFonts.regular, fontSize: 12.5, color: toolPalette.muted, lineHeight: 17 },

  screenTitle: {
    textAlign: 'center',
    fontFamily: customerFonts.bold,
    fontSize: 22,
    color: toolPalette.navy,
  },
  screenLead: {
    textAlign: 'center',
    fontFamily: customerFonts.regular,
    fontSize: 13.5,
    color: toolPalette.muted,
    marginTop: -6,
    lineHeight: 19,
  },

  moodContentWidth: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  moodPanel: {
    gap: 12,
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E8E4DE',
    backgroundColor: '#F8F3F1',
    ...shadows.sm,
  },
  moodHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  moodHeadingIcon: {
    width: 44,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F3EBE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodHeadingText: { flex: 1, fontFamily: customerFonts.bold, fontSize: 20, color: '#1F1F1F' },
  moodHeadingAccent: { color: MOOD_ACCENT },
  moodOptions: { gap: 7 },
  moodPick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: 'transparent',
    minHeight: 58,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  moodPickOn: { borderColor: '#86C99C', backgroundColor: '#E3F7E9' },
  moodFaceTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodCopy: { flex: 1, gap: 1 },
  moodPickLabel: { fontFamily: customerFonts.bold, fontSize: 15, color: '#1F1F1F' },
  moodPickCaption: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: '#6B6B7A',
    lineHeight: 17,
  },
  moodRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#D9D9DE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodRadioOn: { borderWidth: 2, borderColor: MOOD_ACCENT, backgroundColor: '#F6EFE9' },
  moodRadioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: MOOD_ACCENT },

  selectedMoodChip: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: toolPalette.mint,
  },
  selectedMoodText: { fontFamily: customerFonts.bold, fontSize: 13, color: toolPalette.tealDark },

  groupCard: {
    backgroundColor: toolPalette.white,
    borderRadius: 18,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: toolPalette.line,
  },
  groupLabel: { fontFamily: customerFonts.bold, fontSize: 13, letterSpacing: 0.2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipTouch: { maxWidth: '100%' },
  chip: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: '#F8F3F1', borderColor: MOOD_ACCENT },
  chipText: { flexShrink: 1, fontFamily: customerFonts.medium, fontSize: 14, color: toolPalette.navy },
  count: { fontFamily: customerFonts.medium, fontSize: 13, color: toolPalette.muted },
  chipLocked: { opacity: 0.45 },

  writeCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    padding: 14,
    gap: 8,
    ...shadows.sm,
  },
  writeLabel: { fontFamily: customerFonts.semibold, fontSize: 13, color: toolPalette.navy },
  area: {
    minHeight: 140,
    fontFamily: customerFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: toolPalette.navy,
  },
  counter: { alignSelf: 'flex-end', fontFamily: customerFonts.medium, fontSize: 12, color: toolPalette.muted },
  errorBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FDECEE',
  },
  errorText: { flex: 1, fontFamily: customerFonts.medium, fontSize: 13, lineHeight: 19, color: toolPalette.danger },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    padding: 16,
    backgroundColor: toolPalette.teal,
    ...shadows.md,
  },
  bannerFace: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerEyebrow: { fontFamily: customerFonts.medium, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  bannerTitle: { fontFamily: customerFonts.bold, fontSize: 20, color: toolPalette.white, marginTop: 2 },

  insightCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: toolPalette.cream,
  },
  insightText: { flex: 1, fontFamily: customerFonts.regular, fontSize: 13.5, lineHeight: 20, color: toolPalette.body },

  panel: {
    borderRadius: 18,
    padding: 14,
    gap: 6,
    backgroundColor: toolPalette.white,
    borderWidth: 1,
    borderColor: toolPalette.line,
  },
  panelTitle: { fontFamily: customerFonts.bold, fontSize: 14, color: toolPalette.navy },
  panelBody: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: toolPalette.body },

  actionRow: { flexDirection: 'row', gap: 10 },
  primary: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: toolPalette.teal,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
    ...shadows.sm,
  },
  primaryCompact: { flex: 1 },
  moodContinue: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 640,
    borderRadius: 999,
    backgroundColor: MOOD_ACCENT,
  },
  primaryDisabled: { opacity: 0.45 },
  primaryText: { fontFamily: customerFonts.bold, fontSize: 16, color: toolPalette.white },
  secondary: {
    flex: 1,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: toolPalette.teal,
    backgroundColor: toolPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { fontFamily: customerFonts.bold, fontSize: 15, color: toolPalette.teal },
  linkBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: customerFonts.bold, fontSize: 14, color: toolPalette.tealDark },

  historyCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: toolPalette.white,
    borderWidth: 1,
    borderColor: toolPalette.line,
    ...shadows.sm,
  },
  historyFace: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  historyTitle: { fontFamily: customerFonts.bold, fontSize: 15, color: toolPalette.navy, flexShrink: 1 },
  historyDate: { fontFamily: customerFonts.medium, fontSize: 11, color: toolPalette.muted },
  historyMeta: { fontFamily: customerFonts.regular, fontSize: 12, color: toolPalette.muted },
  historyNote: { fontFamily: customerFonts.regular, fontSize: 13, color: toolPalette.body, lineHeight: 18 },
  empty: { textAlign: 'center', fontFamily: customerFonts.medium, fontSize: 14, color: toolPalette.muted },

  waveTeal: {
    position: 'absolute',
    bottom: -50,
    left: -70,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: toolPalette.mint,
    opacity: 0.35,
  },
  waveLavender: {
    position: 'absolute',
    bottom: -30,
    right: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: toolPalette.lavender,
    opacity: 0.4,
  },

  state: {
    marginTop: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    padding: 20,
    gap: 8,
  },
  stateIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: toolPalette.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stateTitle: { fontFamily: customerFonts.bold, fontSize: 17, color: toolPalette.navy },
  stateBody: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: toolPalette.body, marginBottom: 8 },
});

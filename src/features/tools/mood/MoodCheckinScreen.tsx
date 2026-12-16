import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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
import { saveMoodCheckin, type MoodEntry, type MoodTone, type PsychologyOptions } from '@/services/api/mySpace';
import { customerFonts, motion, shadows, toolPalette } from '@/theme';

const HERO = require('../../../../assets/illustrations/tools/daily-mood-hero-3d.jpg');

type Step = 'welcome' | 'mood' | 'emotions' | 'reflection' | 'success' | 'history';

const FLOW_STEPS = [
  { id: 'mood', label: 'Mood' },
  { id: 'emotions', label: 'Feel' },
  { id: 'reflection', label: 'Note' },
  { id: 'success', label: 'Done' },
] as const;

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

function progressId(step: Step): (typeof FLOW_STEPS)[number]['id'] {
  if (step === 'welcome' || step === 'history') return 'mood';
  if (step === 'emotions') return 'emotions';
  if (step === 'reflection') return 'reflection';
  return 'success';
}

export function MoodCheckinScreen() {
  const account = useAccountScope();
  const options = usePsychologyOptions();
  const save = useSaveEntry(saveMoodCheckin);
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const history = useToolHistory('moods', 20);

  const [key, setKey] = useState(newCompletionKey);
  const [mood, setMood] = useState<string | null>(null);
  const [emotions, setEmotions] = useState<string[]>([]);
  const [reflection, setReflection] = useState('');
  const [step, setStep] = useState<Step>('welcome');
  const [limitHint, setLimitHint] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const config = options.data?.mood;

  const selectedMood = useMemo(
    () => config?.moods.find((item) => item.key === mood) ?? null,
    [config, mood],
  );

  const restart = () => {
    setKey(newCompletionKey());
    setMood(null);
    setEmotions([]);
    setReflection('');
    setStep('mood');
    setLimitHint(false);
    setErrorMessage(null);
    save.reset();
  };

  const toggleEmotion = (emotionKey: string, max: number) => {
    setEmotions((current) => {
      if (current.includes(emotionKey)) {
        setLimitHint(false);
        return current.filter((item) => item !== emotionKey);
      }
      if (current.length >= max) {
        setLimitHint(true);
        return current;
      }
      setLimitHint(false);
      return [...current, emotionKey];
    });
  };

  const onSave = () => {
    if (!mood || !config || save.isPending) return;
    setErrorMessage(null);
    save.mutate(
      {
        completion_key: key,
        mood,
        emotions,
        reflection: reflection.trim() || undefined,
      },
      {
        onError: (error) => {
          setErrorMessage(error.message || 'Nothing was saved. You can try again.');
        },
      },
    );
  };

  const activeStep: Step = save.data && step !== 'history' ? 'success' : step;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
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
      <PrimaryAction label="Next" disabled={!mood} onPress={() => setStep('emotions')} />
    ) : activeStep === 'emotions' ? (
      <View style={styles.footerStack}>
        <PrimaryAction
          label="Continue"
          disabled={emotions.length < config.min_emotions}
          onPress={() => setStep('reflection')}
        />
        <TextLink label="Back" onPress={() => setStep('mood')} />
      </View>
    ) : activeStep === 'reflection' ? (
      <View style={styles.footerStack}>
        <PrimaryAction
          label={save.isPending ? 'Saving…' : 'Save My Mood'}
          disabled={save.isPending || !mood || emotions.length < config.min_emotions}
          loading={save.isPending}
          onPress={onSave}
        />
        <TextLink
          label="Back"
          onPress={() => {
            if (!save.isPending) setStep('emotions');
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
                save.reset();
                setStep('mood');
              }}
              onHistory={() => setStep('history')}
              showCta
            />
          </FadeInView>
        ) : null}

        {activeStep !== 'welcome' && activeStep !== 'history' ? (
          <ToolProgress
            steps={[...FLOW_STEPS]}
            current={progressId(activeStep)}
            accent={toolPalette.teal}
            accentSoft={toolPalette.mintDeep}
            ink={toolPalette.navy}
          />
        ) : null}

        {activeStep === 'mood' ? (
          <FadeInView key="mood" style={styles.step}>
            <Text style={styles.screenTitle}>How are you feeling today?</Text>
            <Text style={styles.screenLead}>Choose one primary mood — same five options as the YuktiOne website.</Text>
            <View style={styles.moodGrid}>
              {config.moods.map((option, index) => (
                <MoodPickCard
                  key={option.key}
                  label={option.label}
                  caption={option.caption}
                  moodKey={option.key}
                  tone={option.tone}
                  selected={mood === option.key}
                  delayMs={reduceMotion ? 0 : index * 45}
                  width={(width - 56) / 2}
                  onPress={() => setMood(option.key)}
                />
              ))}
            </View>
          </FadeInView>
        ) : null}

        {activeStep === 'emotions' ? (
          <FadeInView key="emotions" style={styles.step}>
            <Text style={styles.screenTitle}>What emotions are you noticing?</Text>
            <Text style={styles.screenLead}>
              Choose {config.min_emotions}–{config.max_emotions} that fit right now.
            </Text>
            {selectedMood ? (
              <View style={styles.selectedMoodChip}>
                <MoodFace moodKey={selectedMood.key} tone={selectedMood.tone} size={28} />
                <Text style={styles.selectedMoodText}>{selectedMood.label}</Text>
              </View>
            ) : null}
            {config.emotion_groups.map((group) => (
              <View key={group.tone} style={styles.groupCard}>
                <Text style={[styles.groupLabel, { color: TONE[group.tone].ink }]}>
                  {GROUP_LABEL[group.tone]}
                </Text>
                <View style={styles.chipWrap}>
                  {group.emotions.map((emotion) => {
                    const on = emotions.includes(emotion.key);
                    return (
                      <EmotionChip
                        key={emotion.key}
                        label={emotion.label}
                        tone={group.tone}
                        selected={on}
                        onPress={() => toggleEmotion(emotion.key, config.max_emotions)}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
            <Text style={styles.count}>
              {emotions.length} of {config.max_emotions} selected
            </Text>
            {limitHint ? (
              <Text style={styles.limitHint}>You can choose up to {config.max_emotions} emotions.</Text>
            ) : null}
          </FadeInView>
        ) : null}

        {activeStep === 'reflection' ? (
          <FadeInView key="reflection" style={styles.step}>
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
        <FeatureRow icon="calendar-outline" title="Log your current mood" body="Choose one of five website moods." />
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
  delayMs,
  width,
  onPress,
}: {
  label: string;
  caption: string;
  moodKey: string;
  tone: MoodTone;
  selected: boolean;
  delayMs: number;
  width: number;
  onPress: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      scale.value = selected ? 1.02 : 1;
      return;
    }
    scale.value = withSpring(selected ? 1.04 : 1, motion.spring.soft);
  }, [reduceMotion, scale, selected]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <FadeInView delayMs={delayMs} offsetY={12} style={{ width }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${caption}`}
        accessibilityState={{ selected }}
        onPress={onPress}
        scaleTo={0.96}
        style={[styles.moodPick, selected && styles.moodPickOn]}
      >
        <Animated.View style={[styles.moodPickInner, animatedStyle]}>
          <View style={[styles.faceCircle, { backgroundColor: TONE[tone].soft }]}>
            <MoodFace moodKey={moodKey} tone={tone} size={54} />
          </View>
          <Text style={[styles.moodPickLabel, selected && styles.moodPickLabelOn]}>{label}</Text>
          <Text style={styles.moodPickCaption} numberOfLines={2}>
            {caption}
          </Text>
        </Animated.View>
      </PressableScale>
    </FadeInView>
  );
}

function EmotionChip({
  label,
  tone,
  selected,
  onPress,
}: {
  label: string;
  tone: MoodTone;
  selected: boolean;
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
    <PressableScale accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} scaleTo={0.96}>
      <Animated.View
        style={[
          styles.chip,
          selected && { backgroundColor: TONE[tone].bg, borderColor: TONE[tone].ink },
          animatedStyle,
        ]}
      >
        <Text style={[styles.chipText, selected && { color: TONE[tone].ink }]}>{label}</Text>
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
    <FadeInView style={styles.step}>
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
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  compact?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(inactive), busy: Boolean(loading) }}
      disabled={inactive}
      onPress={onPress}
      style={[styles.primary, compact && styles.primaryCompact, inactive && styles.primaryDisabled]}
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

  moodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  moodPick: {
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    minHeight: 152,
    ...shadows.sm,
  },
  moodPickOn: {
    borderColor: toolPalette.teal,
    borderWidth: 2,
    backgroundColor: toolPalette.mint,
    ...shadows.md,
  },
  moodPickInner: { alignItems: 'center', paddingVertical: 18, paddingHorizontal: 10, gap: 8 },
  faceCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodPickLabel: { fontFamily: customerFonts.bold, fontSize: 15, color: toolPalette.navy },
  moodPickLabelOn: { color: toolPalette.tealDark },
  moodPickCaption: {
    fontFamily: customerFonts.regular,
    fontSize: 11.5,
    color: toolPalette.muted,
    textAlign: 'center',
    lineHeight: 15,
  },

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
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: customerFonts.medium, fontSize: 14, color: toolPalette.navy },
  count: { fontFamily: customerFonts.medium, fontSize: 13, color: toolPalette.muted },
  limitHint: { fontFamily: customerFonts.medium, fontSize: 13, color: toolPalette.danger },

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

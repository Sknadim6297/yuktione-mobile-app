import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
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
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { saveGratitudeEntry, type GratitudeEntry } from '@/services/api/mySpace';
import { customerFonts, motion, shadows, toolPalette } from '@/theme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const HERO = require('../../../../assets/illustrations/tools/gratitude-journal-hero-3d.jpg');
const SUCCESS_ART = require('../../../../assets/illustrations/tools/gratitude-journal-success-3d.jpg');

type Step = 'welcome' | 'cards' | 'review' | 'success' | 'history';

const FLOW_STEPS = [
  { id: 'cards', label: 'Cards' },
  { id: 'review', label: 'Review' },
  { id: 'success', label: 'Done' },
] as const;

const CARD_VISUAL: Record<string, { icon: keyof typeof Ionicons.glyphMap; tint: string; ink: string }> = {
  'something-good-today': { icon: 'sunny-outline', tint: '#FFF6DE', ink: '#B8860B' },
  'someone-i-appreciate': { icon: 'heart-outline', tint: toolPalette.lavender, ink: toolPalette.lavenderInk },
  'something-about-myself': { icon: 'sparkles-outline', tint: toolPalette.mint, ink: toolPalette.tealDark },
};

function goBackHome(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/tools');
}

function answeredEntries(answers: Record<string, string>): [string, string][] {
  return Object.entries(answers)
    .map(([key, value]) => [key, value.trim()] as [string, string])
    .filter(([, value]) => value.length > 0);
}

function progressId(step: Step): (typeof FLOW_STEPS)[number]['id'] {
  if (step === 'welcome' || step === 'history') return 'cards';
  if (step === 'review') return 'review';
  return 'success';
}

export function GratitudeScreen() {
  const account = useAccountScope();
  const options = usePsychologyOptions();
  const save = useSaveEntry(saveGratitudeEntry);
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const history = useToolHistory('gratitude', 20);

  const [key, setKey] = useState(newCompletionKey);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('welcome');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  const config = options.data?.gratitude;
  const filled = useMemo(() => answeredEntries(answers), [answers]);
  const answeredCount = filled.length;
  const dirty = answeredCount > 0;
  const activeStep: Step = save.data && step !== 'history' ? 'success' : step;
  const canContinue = Boolean(config && answeredCount >= config.min_answered);

  const restart = () => {
    setKey(newCompletionKey());
    setAnswers({});
    setExpanded(null);
    setFocusedKey(null);
    setStep('cards');
    setErrorMessage(null);
    save.reset();
  };

  const leaveSafely = () => {
    if (activeStep === 'welcome') {
      goBackHome();
      return;
    }
    if (activeStep === 'success' || activeStep === 'history') {
      setStep('welcome');
      return;
    }
    if (activeStep === 'cards') {
      if (!dirty || save.isPending) {
        setStep('welcome');
        return;
      }
      Alert.alert('Leave without saving?', 'Your unfinished gratitude stays only on this screen until you save.', [
        { text: 'Keep writing', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: () => setStep('welcome') },
      ]);
      return;
    }
    if (activeStep === 'review') {
      setStep('cards');
      return;
    }
    goBackHome();
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leaveSafely();
      return true;
    });
    return () => sub.remove();
  });

  const onSave = () => {
    if (!config || save.isPending || !canContinue) return;
    setErrorMessage(null);
    save.mutate(
      {
        completion_key: key,
        answers: Object.fromEntries(filled),
      },
      {
        onError: (error) => {
          setErrorMessage(error.message || 'Nothing was saved. You can try again.');
        },
      },
    );
  };

  const setAnswer = (cardKey: string, value: string) => {
    setAnswers((current) => ({ ...current, [cardKey]: value }));
  };

  const toggleCard = (cardKey: string) => {
    if (!reduceMotion) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setExpanded((current) => (current === cardKey ? null : cardKey));
  };

  if (!account.enabled) {
    return (
      <CustomerPage onBack={goBackHome}>
        <WaveDecor />
        <WelcomePanel onStart={() => undefined} showCta={false} compact={width < 360} />
        <SignInToSave what="gratitude entry" />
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
    history.data?.pages.flatMap((page) => (page.kind === 'gratitude' ? page.entries : [])) ?? [];

  const footer =
    activeStep === 'cards' ? (
      <View style={styles.footerStack}>
        <PrimaryAction
          label="Continue"
          disabled={!canContinue}
          onPress={() => {
            setExpanded(null);
            setFocusedKey(null);
            setStep('review');
          }}
        />
        <Text style={styles.footerHint}>
          Answer at least {config.min_answered}. Empty cards are skipped.
        </Text>
        <TextLink label="Back" onPress={() => setStep('welcome')} />
      </View>
    ) : activeStep === 'review' ? (
      <View style={styles.footerStack}>
        <PrimaryAction
          label={save.isPending ? 'Saving…' : 'Save Gratitude'}
          disabled={save.isPending || !canContinue}
          loading={save.isPending}
          onPress={onSave}
        />
        <TextLink
          label="Edit answers"
          onPress={() => {
            if (!save.isPending) setStep('cards');
          }}
        />
      </View>
    ) : null;

  return (
    <CustomerPage
      onBack={leaveSafely}
      dismissKeyboardOnDrag
      footer={footer}
      right={
        activeStep === 'welcome' || activeStep === 'success' ? (
          <IconButton icon="time-outline" label="Gratitude history" onPress={() => setStep('history')} />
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
              showCta
              onStart={() => {
                save.reset();
                setStep('cards');
              }}
              onHistory={() => setStep('history')}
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

        {activeStep === 'cards' ? (
          <FadeInView key="cards" style={styles.step}>
            <Text style={styles.screenTitle}>New Gratitude Entry</Text>
            <Text style={styles.screenLead}>
              Today, I&apos;m grateful for… Write in any card. Skip what you want to leave blank.
            </Text>
            <View style={styles.cardList}>
              {config.cards.map((card, index) => (
                <GratitudeCard
                  key={card.key}
                  index={index + 1}
                  promptKey={card.key}
                  label={card.label}
                  question={card.question}
                  hint={card.hint}
                  value={answers[card.key] ?? ''}
                  maxLength={config.answer_max}
                  expanded={
                    expanded === card.key ||
                    focusedKey === card.key ||
                    Boolean((answers[card.key] ?? '').trim())
                  }
                  focused={focusedKey === card.key}
                  delayMs={reduceMotion ? 0 : index * 40}
                  onToggle={() => toggleCard(card.key)}
                  onChange={(value) => setAnswer(card.key, value)}
                  onFocus={() => {
                    setExpanded(card.key);
                    setFocusedKey(card.key);
                  }}
                  onBlur={() => setFocusedKey((current) => (current === card.key ? null : current))}
                />
              ))}
            </View>
            {errorMessage ? (
              <View style={styles.errorBox} accessibilityLabel={errorMessage}>
                <Ionicons name="alert-circle" size={18} color={toolPalette.danger} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
          </FadeInView>
        ) : null}

        {activeStep === 'review' ? (
          <FadeInView key="review" style={styles.step}>
            <Text style={styles.screenTitle}>Review your gratitude</Text>
            <Text style={styles.screenLead}>
              Only answered cards will be saved. You can edit before submitting.
            </Text>
            <View style={styles.cardList}>
              {config.cards
                .filter((card) => (answers[card.key] ?? '').trim())
                .map((card) => {
                  const visual = CARD_VISUAL[card.key] ?? CARD_VISUAL['something-good-today']!;
                  return (
                    <View key={card.key} style={styles.reviewCard}>
                      <View style={styles.reviewHead}>
                        <View style={[styles.reviewIcon, { backgroundColor: visual.tint }]}>
                          <Ionicons name={visual.icon} size={16} color={visual.ink} />
                        </View>
                        <Text style={styles.reviewLabel}>{card.label}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${card.label}`}
                          onPress={() => {
                            setExpanded(card.key);
                            setStep('cards');
                          }}
                          hitSlop={8}
                        >
                          <Text style={styles.editLink}>Edit</Text>
                        </Pressable>
                      </View>
                      <Text style={styles.reviewBody}>{(answers[card.key] ?? '').trim()}</Text>
                    </View>
                  );
                })}
            </View>
            {errorMessage ? (
              <View style={styles.errorBox} accessibilityLabel={errorMessage}>
                <Ionicons name="alert-circle" size={18} color={toolPalette.danger} />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}
          </FadeInView>
        ) : null}

        {activeStep === 'success' && save.data ? (
          <SuccessPanel
            answers={save.data.entry.answers}
            created={save.data.created}
            onAgain={restart}
            onHistory={() => setStep('history')}
          />
        ) : null}

        {activeStep === 'history' ? (
          <FadeInView key="history" style={styles.step}>
            <Text style={styles.screenTitle}>My Gratitude Journal</Text>
            <Text style={styles.screenLead}>Your saved gratitude entries from this YuktiOne account.</Text>
            {history.isLoading ? (
              <ActivityIndicator color={toolPalette.teal} />
            ) : history.isError ? (
              <Text style={styles.empty}>Could not load history. Try again later.</Text>
            ) : historyEntries.length === 0 ? (
              <Text style={styles.empty}>No gratitude entries yet.</Text>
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
    enter.value = withTiming(1, {
      duration: reduceMotion ? 0 : 520,
      easing: Easing.out(Easing.cubic),
    });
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
          accessibilityLabel="Gratitude Journal illustration"
        />
      </Animated.View>
      <Text style={styles.kicker}>YUKTIONE · WELLNESS</Text>
      <Text style={styles.heroTitle}>Gratitude Journal</Text>
      <Text style={styles.heroBody}>
        Take a moment to appreciate the good things in your life.
      </Text>
      <View style={styles.featureCard}>
        <FeatureRow
          icon="heart-outline"
          title="Notice what you're grateful for"
          body="Three gentle prompts from the YuktiOne website."
        />
        <FeatureRow
          icon="leaf-outline"
          title="Appreciate everyday moments"
          body="Answer at least one card — skip the rest if you like."
        />
        <FeatureRow
          icon="analytics-outline"
          title="Build a mindful reflection habit"
          body="Revisit saved entries anytime in your history."
        />
      </View>
      {showCta ? (
        <>
          <PrimaryAction label="Start Gratitude Journal" icon="arrow-forward" onPress={onStart} />
          {onHistory ? <TextLink label="View journal" onPress={onHistory} /> : null}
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

function GratitudeCard({
  index,
  promptKey,
  label,
  question,
  hint,
  value,
  maxLength,
  expanded,
  focused,
  delayMs,
  onToggle,
  onChange,
  onFocus,
  onBlur,
}: {
  index: number;
  promptKey: string;
  label: string;
  question: string | null;
  hint: string | null;
  value: string;
  maxLength: number;
  expanded: boolean;
  focused: boolean;
  delayMs: number;
  onToggle: () => void;
  onChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const completed = Boolean(value.trim());
  const visual = CARD_VISUAL[promptKey] ?? CARD_VISUAL['something-good-today']!;

  useEffect(() => {
    if (reduceMotion) {
      scale.value = completed || focused ? 1.01 : 1;
      return;
    }
    scale.value = withSpring(completed || focused ? 1.015 : 1, motion.spring.soft);
  }, [completed, focused, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <FadeInView delayMs={delayMs} offsetY={10} style={styles.cardWrap}>
      <Animated.View
        style={[
          styles.card,
          completed && styles.cardDone,
          focused && styles.cardFocus,
          animatedStyle,
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded }}
          onPress={onToggle}
          style={styles.cardHeader}
        >
          <View style={styles.numberBadge}>
            <Text style={styles.numberText}>{index}</Text>
          </View>
          <View style={styles.grow}>
            <Text style={styles.cardLabel}>{label}</Text>
            {question ? (
              <Text style={styles.cardQuestion} numberOfLines={expanded ? 3 : 2}>
                {question}
              </Text>
            ) : null}
          </View>
          {completed ? (
            <Ionicons name="checkmark-circle" size={22} color={toolPalette.teal} />
          ) : (
            <View style={[styles.cardIcon, { backgroundColor: visual.tint }]}>
              <Ionicons name={visual.icon} size={18} color={visual.ink} />
            </View>
          )}
        </Pressable>
        {expanded ? (
          <View style={styles.cardBody}>
            {hint ? <Text style={styles.cardHint}>{hint}</Text> : null}
            <TextInput
              value={value}
              onChangeText={onChange}
              maxLength={maxLength}
              placeholder="Write here, or leave blank to skip"
              placeholderTextColor={toolPalette.muted}
              multiline
              textAlignVertical="top"
              accessibilityLabel={`${label} answer`}
              style={styles.cardInput}
              onFocus={onFocus}
              onBlur={onBlur}
            />
            <Text style={styles.counter}>
              {value.length}/{maxLength}
            </Text>
          </View>
        ) : null}
      </Animated.View>
    </FadeInView>
  );
}

function SuccessPanel({
  answers,
  created,
  onAgain,
  onHistory,
}: {
  answers: { key: string; label: string; excerpt: string }[];
  created: boolean;
  onAgain: () => void;
  onHistory: () => void;
}) {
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

  const artStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 12 }, { scale: 0.96 + progress.value * 0.04 }],
  }));

  return (
    <FadeInView style={styles.step}>
      <Text style={styles.screenTitle}>Entry Saved</Text>
      <Animated.View style={[styles.banner, animatedStyle]}>
        <View style={styles.bannerCheck}>
          <Ionicons name="checkmark" size={28} color={toolPalette.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerEyebrow}>Saved to your account</Text>
          <Text style={styles.bannerTitle}>Your gratitude is saved!</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.successArtWrap, artStyle]}>
        <Image
          source={SUCCESS_ART}
          style={styles.successArt}
          resizeMode="contain"
          accessibilityLabel="Open gratitude journal illustration"
        />
      </Animated.View>

      <Text style={styles.successBody}>
        Beautiful! You&apos;ve taken a moment to appreciate the good things in your life.
      </Text>

      <View style={styles.reflectionCard}>
        <View style={styles.reflectionHead}>
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={toolPalette.lavenderInk} />
          <Text style={styles.reflectionTitle}>Today&apos;s Reflection</Text>
        </View>
        <Text style={styles.reflectionText}>
          {created
            ? 'Practicing gratitude regularly can improve your mood, reduce stress and bring more balance to your life.'
            : 'This entry was already saved — nothing was duplicated.'}
        </Text>
        {answers.slice(0, 3).map((item) => (
          <Text key={item.key} style={styles.successMeta} numberOfLines={2}>
            {item.label}: {item.excerpt}
          </Text>
        ))}
      </View>

      <View style={styles.actionRow}>
        <SecondaryAction label="View Journal" icon="bookmark-outline" onPress={onHistory} />
        <PrimaryAction label="Write Again" icon="create-outline" compact onPress={onAgain} />
      </View>
      <TextLink label="Back to Tools" onPress={() => router.replace('/(tabs)/tools')} />
    </FadeInView>
  );
}

function HistoryCard({ entry }: { entry: GratitudeEntry }) {
  const first = entry.answers[0];
  const visual = CARD_VISUAL[first?.key ?? ''] ?? CARD_VISUAL['something-good-today']!;
  return (
    <View style={styles.historyCard}>
      <View style={[styles.historyIcon, { backgroundColor: visual.tint }]}>
        <Ionicons name={visual.icon} size={18} color={visual.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.historyTop}>
          <Text style={styles.historyTitle} numberOfLines={1}>
            {first?.label ?? 'Gratitude entry'}
          </Text>
          <Text style={styles.historyDate}>{formatStamp(entry.written_at)}</Text>
        </View>
        {first?.excerpt ? (
          <Text style={styles.historyNote} numberOfLines={2}>
            {first.excerpt}
          </Text>
        ) : null}
        {entry.answers.length > 1 ? (
          <Text style={styles.historyMeta}>{entry.answers.length} reflections</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={toolPalette.muted} />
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
      {!loading && icon ? <Ionicons name={icon} size={18} color={toolPalette.white} /> : null}
      {!loading ? <Text style={styles.primaryText}>{label}</Text> : null}
    </PressableScale>
  );
}

function SecondaryAction({
  label,
  onPress,
  icon,
}: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.secondary}>
      {icon ? <Ionicons name={icon} size={16} color={toolPalette.teal} /> : null}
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

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 14 },
  step: { gap: 14, marginTop: 4, paddingBottom: 12 },
  footerStack: { gap: 10 },
  footerHint: {
    fontFamily: customerFonts.medium,
    fontSize: 12,
    color: toolPalette.muted,
    textAlign: 'center',
  },
  grow: { flex: 1, gap: 2 },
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

  cardList: { gap: 12 },
  cardWrap: { width: '100%' },
  card: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    overflow: 'hidden',
    ...shadows.sm,
  },
  cardDone: {
    borderColor: toolPalette.teal,
    backgroundColor: toolPalette.cream,
  },
  cardFocus: {
    borderColor: toolPalette.teal,
    ...shadows.md,
  },
  cardHeader: {
    minHeight: 78,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  numberBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: toolPalette.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontFamily: customerFonts.bold, fontSize: 14, color: toolPalette.white },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    fontFamily: customerFonts.bold,
    fontSize: 16,
    color: toolPalette.navy,
  },
  cardQuestion: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: toolPalette.body,
  },
  cardBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 8,
  },
  cardHint: {
    fontFamily: customerFonts.regular,
    fontSize: 12.5,
    lineHeight: 17,
    color: toolPalette.muted,
  },
  cardInput: {
    minHeight: 96,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: customerFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: toolPalette.navy,
  },
  counter: {
    alignSelf: 'flex-end',
    fontFamily: customerFonts.medium,
    fontSize: 12,
    color: toolPalette.muted,
  },

  reviewCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    padding: 14,
    gap: 8,
    ...shadows.sm,
  },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  reviewIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewLabel: {
    flex: 1,
    fontFamily: customerFonts.bold,
    fontSize: 14,
    color: toolPalette.navy,
  },
  editLink: {
    fontFamily: customerFonts.bold,
    fontSize: 13,
    color: toolPalette.teal,
  },
  reviewBody: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: toolPalette.body,
  },

  errorBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FDECEE',
  },
  errorText: {
    flex: 1,
    fontFamily: customerFonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: toolPalette.danger,
  },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    padding: 16,
    backgroundColor: toolPalette.teal,
    ...shadows.md,
  },
  bannerCheck: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerEyebrow: { fontFamily: customerFonts.medium, fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  bannerTitle: { fontFamily: customerFonts.bold, fontSize: 20, color: toolPalette.white, marginTop: 2 },

  successArtWrap: { alignItems: 'center', justifyContent: 'center' },
  successArt: { width: 180, height: 150 },
  successBody: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: toolPalette.body,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  reflectionCard: {
    borderRadius: 18,
    padding: 16,
    gap: 8,
    backgroundColor: toolPalette.lavender,
  },
  reflectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reflectionTitle: { fontFamily: customerFonts.bold, fontSize: 14, color: toolPalette.lavenderInk },
  reflectionText: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    fontStyle: 'italic',
    color: toolPalette.body,
  },
  successMeta: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: toolPalette.muted,
    lineHeight: 18,
  },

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
    flexDirection: 'row',
    gap: 6,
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
    alignItems: 'center',
    ...shadows.sm,
  },
  historyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
  stateBody: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: toolPalette.body,
    marginBottom: 8,
  },
});

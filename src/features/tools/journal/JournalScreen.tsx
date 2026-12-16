import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { FadeInView, PressableScale } from '@/components/motion';
import {
  formatStamp,
  newCompletionKey,
  useAccountScope,
  useJournalEntry,
  useJournalHistory,
  usePsychologyOptions,
  useSaveEntry,
} from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { ToolProgress } from '@/features/tools/chrome/ToolProgress';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { saveJournalEntry, type JournalEntry } from '@/services/api/mySpace';
import { customerFonts, motion, shadows, toolPalette } from '@/theme';

const HERO = require('../../../../assets/illustrations/tools/digital-journal-hero-3d.jpg');
const SUCCESS_ART = require('../../../../assets/illustrations/tools/digital-journal-success-3d.jpg');

type Step = 'welcome' | 'prompt' | 'write' | 'success' | 'history';
type HistoryMode = 'all' | 'month' | 'prompt';

const FLOW_STEPS = [
  { id: 'prompt', label: 'Prompt' },
  { id: 'write', label: 'Write' },
  { id: 'success', label: 'Done' },
] as const;

/** Soft accent pairs for the six website prompts — icons only, no emoji. */
const PROMPT_VISUAL: Record<string, { icon: keyof typeof Ionicons.glyphMap; tint: string; ink: string }> = {
  'my-thoughts': { icon: 'chatbubble-ellipses-outline', tint: toolPalette.mint, ink: toolPalette.tealDark },
  'personal-growth': { icon: 'trending-up-outline', tint: toolPalette.lavender, ink: toolPalette.lavenderInk },
  'work-career': { icon: 'briefcase-outline', tint: '#E4EEF8', ink: '#2F5F8A' },
  relationships: { icon: 'heart-outline', tint: '#F8E4EC', ink: '#9B3A55' },
  'difficult-moments': { icon: 'rainy-outline', tint: '#F6E9C8', ink: '#8A6A1F' },
  'my-aspirations': { icon: 'sparkles-outline', tint: '#F8E8DE', ink: '#A45A2A' },
};

function goBackHome(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/tools');
}

function progressId(step: Step): (typeof FLOW_STEPS)[number]['id'] {
  if (step === 'welcome' || step === 'history') return 'prompt';
  if (step === 'write') return 'write';
  return 'success';
}

export function JournalScreen() {
  const account = useAccountScope();
  const options = usePsychologyOptions();
  const save = useSaveEntry(saveJournalEntry);
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();

  const [key, setKey] = useState(newCompletionKey);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [step, setStep] = useState<Step>('welcome');
  const [focused, setFocused] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [historyMode, setHistoryMode] = useState<HistoryMode>('all');
  const [historyMonth, setHistoryMonth] = useState<string | undefined>();
  const [historyPrompt, setHistoryPrompt] = useState<string | undefined>();
  const [selectedEntryId, setSelectedEntryId] = useState<number | null>(null);

  const history = useJournalHistory(
    {
      month: historyMode === 'month' ? historyMonth : undefined,
      prompt: historyMode === 'prompt' ? historyPrompt : undefined,
    },
    20,
  );
  const selectedEntry = useJournalEntry(selectedEntryId);

  const config = options.data?.journal;
  const selected = useMemo(
    () => config?.prompts.find((item) => item.key === prompt) ?? null,
    [config, prompt],
  );

  const dirty = Boolean(title.trim() || body.trim() || prompt);
  const activeStep: Step = save.data && step !== 'history' ? 'success' : step;

  const historyEntries = useMemo(
    () => history.data?.pages.flatMap((page) => page.entries) ?? [],
    [history.data?.pages],
  );
  const historyGroups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; entries: JournalEntry[] }>();
    for (const entry of historyEntries) {
      const key = entry.month_key ?? entry.written_at.slice(0, 7);
      const label =
        entry.month_label ??
        new Date(entry.written_at).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
      const group = map.get(key) ?? { key, label, entries: [] };
      group.entries.push(entry);
      map.set(key, group);
    }
    return [...map.values()];
  }, [historyEntries]);
  const availableMonths = history.data?.pages[0]?.months ?? [];

  const restart = () => {
    setKey(newCompletionKey());
    setPrompt(null);
    setTitle('');
    setBody('');
    setStep('prompt');
    setFocused(false);
    setErrorMessage(null);
    save.reset();
  };

  const leaveSafely = () => {
    if (activeStep === 'welcome' || activeStep === 'success' || activeStep === 'history' || !dirty || save.isPending) {
      if (activeStep === 'welcome') goBackHome();
      else if (activeStep === 'success' || activeStep === 'history') setStep('welcome');
      else goBackHome();
      return;
    }
    if (activeStep === 'write') {
      Alert.alert('Leave without saving?', 'Your unfinished writing stays only on this screen until you save.', [
        { text: 'Keep writing', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () => setStep('prompt'),
        },
      ]);
      return;
    }
    if (activeStep === 'prompt') {
      setStep('welcome');
      return;
    }
    goBackHome();
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeStep === 'welcome') {
        goBackHome();
        return true;
      }
      if (activeStep === 'prompt') {
        setStep('welcome');
        return true;
      }
      if (activeStep === 'write') {
        if (dirty && !save.isPending) {
          Alert.alert('Leave without saving?', 'Your unfinished writing stays only on this screen until you save.', [
            { text: 'Keep writing', style: 'cancel' },
            { text: 'Leave', style: 'destructive', onPress: () => setStep('prompt') },
          ]);
        } else {
          setStep('prompt');
        }
        return true;
      }
      if (activeStep === 'history') {
        if (selectedEntryId != null) {
          setSelectedEntryId(null);
          return true;
        }
        setStep('welcome');
        return true;
      }
      if (activeStep === 'success') {
        setStep('welcome');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeStep, dirty, save.isPending, selectedEntryId]);

  const onSave = () => {
    if (!prompt || !config || save.isPending) return;
    const trimmed = body.trim();
    if (!trimmed) {
      setErrorMessage('Write a few words before saving.');
      return;
    }
    setErrorMessage(null);
    save.mutate(
      {
        completion_key: key,
        prompt_key: prompt,
        title: title.trim() || undefined,
        body: trimmed,
      },
      {
        onError: (error) => {
          setErrorMessage(error.message || 'Nothing was saved. You can try again.');
        },
      },
    );
  };

  if (!account.enabled) {
    return (
      <CustomerPage onBack={goBackHome}>
        <WaveDecor />
        <WelcomePanel onStart={() => undefined} showCta={false} compact={width < 360} />
        <SignInToSave what="journal entry" />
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

  const hideChrome = activeStep === 'write' && focused;
  const footer =
    activeStep === 'prompt' ? (
      <View style={styles.footerStack}>
        <PrimaryAction label="Continue" disabled={!prompt} onPress={() => setStep('write')} />
        <TextLink label="Back" onPress={() => setStep('welcome')} />
      </View>
    ) : activeStep === 'write' ? (
      <View style={styles.footerStack}>
        <PrimaryAction
          label={save.isPending ? 'Saving…' : 'Save Entry'}
          disabled={save.isPending || !prompt || !body.trim()}
          loading={save.isPending}
          onPress={onSave}
        />
        <TextLink
          label="Back"
          onPress={() => {
            if (!save.isPending) {
              setFocused(false);
              setStep('prompt');
            }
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
          <IconButton icon="time-outline" label="Journal history" onPress={() => setStep('history')} />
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
                setStep('prompt');
              }}
              onHistory={() => setStep('history')}
            />
          </FadeInView>
        ) : null}

        {activeStep !== 'welcome' && activeStep !== 'history' && !hideChrome ? (
          <ToolProgress
            steps={[...FLOW_STEPS]}
            current={progressId(activeStep)}
            accent={toolPalette.teal}
            accentSoft={toolPalette.mintDeep}
            ink={toolPalette.navy}
          />
        ) : null}

        {activeStep === 'prompt' ? (
          <FadeInView key="prompt" style={styles.step}>
            <Text style={styles.screenTitle}>What&apos;s on your mind?</Text>
            <Text style={styles.screenLead}>Choose one of the six YuktiOne writing prompts to guide your entry.</Text>
            <View style={styles.promptList}>
              {config.prompts.map((item, index) => (
                <PromptCard
                  key={item.key}
                  label={item.label}
                  question={item.question}
                  promptKey={item.key}
                  selected={prompt === item.key}
                  delayMs={reduceMotion ? 0 : index * 35}
                  onPress={() => setPrompt(item.key)}
                />
              ))}
            </View>
          </FadeInView>
        ) : null}

        {activeStep === 'write' ? (
          <FadeInView key="write" style={styles.step}>
            {!hideChrome ? (
              <>
                <Text style={styles.screenTitle}>New Journal Entry</Text>
                <Text style={styles.screenLead}>Write freely. Title is optional.</Text>
              </>
            ) : null}
            {selected ? (
              <View style={styles.promptBanner}>
                <View
                  style={[
                    styles.promptBannerIcon,
                    { backgroundColor: (PROMPT_VISUAL[selected.key] ?? PROMPT_VISUAL['my-thoughts']!).tint },
                  ]}
                >
                  <Ionicons
                    name={(PROMPT_VISUAL[selected.key] ?? PROMPT_VISUAL['my-thoughts']!).icon}
                    size={16}
                    color={(PROMPT_VISUAL[selected.key] ?? PROMPT_VISUAL['my-thoughts']!).ink}
                  />
                </View>
                <View style={styles.grow}>
                  <Text style={styles.promptBannerLabel}>{selected.label}</Text>
                  {selected.question ? (
                    <Text style={styles.promptBannerQuestion} numberOfLines={hideChrome ? 1 : 3}>
                      {selected.question}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}
            <View style={[styles.paper, focused && styles.paperFocus]}>
              <Text style={styles.fieldLabel}>Title (optional)</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                maxLength={config.title_max}
                placeholder="Give this entry a short title"
                placeholderTextColor={toolPalette.muted}
                accessibilityLabel="Journal title, optional"
                style={styles.titleInput}
                onFocus={() => setFocused(true)}
              />
              <View style={styles.paperRule} />
              <Text style={styles.fieldLabel}>What&apos;s on your mind?</Text>
              <TextInput
                value={body}
                onChangeText={setBody}
                maxLength={config.body_max}
                placeholder="Start writing…"
                placeholderTextColor={toolPalette.muted}
                multiline
                textAlignVertical="top"
                accessibilityLabel="Journal body"
                style={[styles.bodyInput, hideChrome && styles.bodyInputFocus]}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
              />
              <View style={styles.counters}>
                <Text style={styles.counter}>
                  Title {title.length}/{config.title_max}
                </Text>
                <Text style={styles.counter}>
                  {body.length}/{config.body_max}
                </Text>
              </View>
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
            title={save.data.entry.title}
            promptLabel={save.data.entry.prompt_label}
            created={save.data.created}
            onAgain={restart}
            onHistory={() => setStep('history')}
          />
        ) : null}

        {activeStep === 'history' ? (
          <FadeInView key="history" style={styles.step}>
            <Text style={styles.screenTitle}>My Journal</Text>
            <Text style={styles.screenLead}>Private entries from the website and this app, newest first.</Text>

            <View style={styles.filterRow}>
              {([
                ['all', 'All'],
                ['month', 'By month'],
                ['prompt', 'By prompt'],
              ] as const).map(([mode, label]) => {
                const on = historyMode === mode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      setHistoryMode(mode);
                      if (mode === 'all') {
                        setHistoryMonth(undefined);
                        setHistoryPrompt(undefined);
                      }
                    }}
                    style={[styles.filterChip, on && styles.filterChipOn]}
                  >
                    <Text style={[styles.filterChipText, on && styles.filterChipTextOn]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>

            {historyMode === 'month' ? (
              <View style={styles.filterRow}>
                <Pressable
                  onPress={() => setHistoryMonth(undefined)}
                  style={[styles.filterChip, !historyMonth && styles.filterChipOn]}
                >
                  <Text style={[styles.filterChipText, !historyMonth && styles.filterChipTextOn]}>All months</Text>
                </Pressable>
                {availableMonths.map((month) => {
                  const on = historyMonth === month;
                  const label = new Date(`${month}-01T12:00:00+05:30`).toLocaleString('en-IN', {
                    month: 'short',
                    year: 'numeric',
                  });
                  return (
                    <Pressable
                      key={month}
                      onPress={() => setHistoryMonth(month)}
                      style={[styles.filterChip, on && styles.filterChipOn]}
                    >
                      <Text style={[styles.filterChipText, on && styles.filterChipTextOn]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {historyMode === 'prompt' ? (
              <View style={styles.filterRow}>
                <Pressable
                  onPress={() => setHistoryPrompt(undefined)}
                  style={[styles.filterChip, !historyPrompt && styles.filterChipOn]}
                >
                  <Text style={[styles.filterChipText, !historyPrompt && styles.filterChipTextOn]}>All prompts</Text>
                </Pressable>
                {config.prompts.map((item) => {
                  const on = historyPrompt === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => setHistoryPrompt(item.key)}
                      style={[styles.filterChip, on && styles.filterChipOn]}
                    >
                      <Text style={[styles.filterChipText, on && styles.filterChipTextOn]}>{item.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {selectedEntryId != null ? (
              <View style={styles.detailCard}>
                {selectedEntry.isLoading ? (
                  <ActivityIndicator color={toolPalette.teal} />
                ) : selectedEntry.isError || !selectedEntry.data ? (
                  <Text style={styles.empty}>Could not open this entry.</Text>
                ) : (
                  <>
                    <Text style={styles.historyTitle}>
                      {selectedEntry.data.title?.trim() || 'Untitled entry'}
                    </Text>
                    {selectedEntry.data.prompt_label ? (
                      <Text style={styles.historyMeta}>{selectedEntry.data.prompt_label}</Text>
                    ) : null}
                    <Text style={styles.historyDate}>{formatStamp(selectedEntry.data.written_at)}</Text>
                    <Text style={styles.detailBody}>{selectedEntry.data.body ?? selectedEntry.data.excerpt}</Text>
                  </>
                )}
                <TextLink label="Back to list" onPress={() => setSelectedEntryId(null)} />
              </View>
            ) : history.isLoading ? (
              <ActivityIndicator color={toolPalette.teal} />
            ) : history.isError ? (
              <Text style={styles.empty}>Could not load history. Try again later.</Text>
            ) : historyEntries.length === 0 ? (
              <Text style={styles.empty}>No journal entries yet.</Text>
            ) : (
              <>
                {historyGroups.map((group) => (
                  <View key={group.key} style={styles.monthBlock}>
                    <View style={styles.monthHeader}>
                      <Text style={styles.monthLabel}>{group.label}</Text>
                      <Text style={styles.monthCount}>{group.entries.length}</Text>
                    </View>
                    {group.entries.map((entry) => (
                      <HistoryCard key={entry.id} entry={entry} onPress={() => setSelectedEntryId(entry.id)} />
                    ))}
                  </View>
                ))}
                {history.hasNextPage ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void history.fetchNextPage()}
                    disabled={history.isFetchingNextPage}
                    style={styles.loadMore}
                  >
                    {history.isFetchingNextPage ? (
                      <ActivityIndicator color={toolPalette.teal} />
                    ) : (
                      <Text style={styles.loadMoreText}>Load older entries</Text>
                    )}
                  </Pressable>
                ) : null}
              </>
            )}
            <TextLink
              label="Back"
              onPress={() => {
                setSelectedEntryId(null);
                setStep('welcome');
              }}
            />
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
          accessibilityLabel="Digital Journal illustration"
        />
      </Animated.View>
      <Text style={styles.kicker}>YUKTIONE · WELLNESS</Text>
      <Text style={styles.heroTitle}>Digital Journal</Text>
      <Text style={styles.heroBody}>
        A safe space to reflect, release thoughts and understand yourself better.
      </Text>
      <View style={styles.featureCard}>
        <FeatureRow icon="book-outline" title="Write freely and privately" body="Your words stay on your YuktiOne account." />
        <FeatureRow icon="leaf-outline" title="Reflect on your thoughts" body="Six guided prompts from the website." />
        <FeatureRow icon="analytics-outline" title="Build self-awareness" body="Revisit saved entries anytime in history." />
      </View>
      {showCta ? (
        <>
          <PrimaryAction label="Start Journaling" icon="arrow-forward" onPress={onStart} />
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

function PromptCard({
  label,
  question,
  promptKey,
  selected,
  delayMs,
  onPress,
}: {
  label: string;
  question: string | null;
  promptKey: string;
  selected: boolean;
  delayMs: number;
  onPress: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const visual = PROMPT_VISUAL[promptKey] ?? PROMPT_VISUAL['my-thoughts']!;

  useEffect(() => {
    if (reduceMotion) {
      scale.value = selected ? 1.02 : 1;
      return;
    }
    scale.value = withSpring(selected ? 1.03 : 1, motion.spring.soft);
  }, [reduceMotion, scale, selected]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <FadeInView delayMs={delayMs} offsetY={10} style={styles.promptWrap}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${label}${question ? `. ${question}` : ''}`}
        accessibilityState={{ selected }}
        onPress={onPress}
        scaleTo={0.97}
        style={[styles.promptCard, selected && styles.promptCardOn]}
      >
        <Animated.View style={[styles.promptInner, animatedStyle]}>
          <View style={[styles.promptIcon, { backgroundColor: visual.tint }]}>
            <Ionicons name={visual.icon} size={22} color={visual.ink} />
          </View>
          <View style={styles.grow}>
            <Text style={[styles.promptLabel, selected && styles.promptLabelOn]}>{label}</Text>
            {question ? (
              <Text style={styles.promptQuestion} numberOfLines={2}>
                {question}
              </Text>
            ) : null}
          </View>
          {selected ? (
            <Ionicons name="checkmark-circle" size={22} color={toolPalette.teal} />
          ) : (
            <View style={styles.radio} />
          )}
        </Animated.View>
      </PressableScale>
    </FadeInView>
  );
}

function SuccessPanel({
  title,
  promptLabel,
  created,
  onAgain,
  onHistory,
}: {
  title: string | null;
  promptLabel: string | null;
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
      <Text style={styles.screenTitle}>Journal Saved</Text>
      <Animated.View style={[styles.banner, animatedStyle]}>
        <View style={styles.bannerCheck}>
          <Ionicons name="checkmark" size={28} color={toolPalette.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerEyebrow}>Saved to your account</Text>
          <Text style={styles.bannerTitle}>Your entry is saved!</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.successArtWrap, artStyle]}>
        <Image
          source={SUCCESS_ART}
          style={styles.successArt}
          resizeMode="contain"
          accessibilityLabel="Open journal illustration"
        />
      </Animated.View>

      <Text style={styles.successBody}>
        Your thoughts have been saved to your journal. Journaling helps you process your thoughts and gain
        perspective.
      </Text>

      <View style={styles.reflectionCard}>
        <View style={styles.reflectionHead}>
          <Ionicons name="sparkles-outline" size={16} color={toolPalette.lavenderInk} />
          <Text style={styles.reflectionTitle}>Today&apos;s Reflection</Text>
        </View>
        <Text style={styles.reflectionText}>
          {created
            ? 'You took time for yourself today. That’s a meaningful step towards emotional well-being.'
            : 'This entry was already saved — nothing was duplicated.'}
        </Text>
        {title ? <Text style={styles.successMetaTitle}>{title}</Text> : null}
        {promptLabel ? <Text style={styles.successMeta}>{promptLabel}</Text> : null}
      </View>

      <View style={styles.actionRow}>
        <SecondaryAction label="View Journal" icon="book-outline" onPress={onHistory} />
        <PrimaryAction label="Write Again" icon="create-outline" compact onPress={onAgain} />
      </View>
      <TextLink label="Back to Tools" onPress={() => router.replace('/(tabs)/tools')} />
    </FadeInView>
  );
}

function HistoryCard({ entry, onPress }: { entry: JournalEntry; onPress: () => void }) {
  const visual = PROMPT_VISUAL[entry.prompt_key ?? ''] ?? PROMPT_VISUAL['my-thoughts']!;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open journal entry" onPress={onPress} style={styles.historyCard}>
      <View style={[styles.historyIcon, { backgroundColor: visual.tint }]}>
        <Ionicons name={visual.icon} size={18} color={visual.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.historyTop}>
          <Text style={styles.historyTitle} numberOfLines={1}>
            {entry.title?.trim() || 'Untitled entry'}
          </Text>
          <Text style={styles.historyDate}>{formatStamp(entry.written_at)}</Text>
        </View>
        {entry.prompt_label ? (
          <Text style={styles.historyMeta} numberOfLines={1}>
            {entry.prompt_label}
          </Text>
        ) : null}
        {entry.excerpt ? (
          <Text style={styles.historyNote} numberOfLines={2}>
            {entry.excerpt}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={toolPalette.muted} />
    </Pressable>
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

  promptList: { gap: 10 },
  promptWrap: { width: '100%' },
  promptCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    ...shadows.sm,
  },
  promptCardOn: {
    borderColor: toolPalette.teal,
    borderWidth: 2,
    backgroundColor: toolPalette.mint,
    ...shadows.md,
  },
  promptInner: {
    minHeight: 78,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  promptIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptLabel: {
    fontFamily: customerFonts.bold,
    fontSize: 16,
    color: toolPalette.navy,
  },
  promptLabelOn: { color: toolPalette.tealDark },
  promptQuestion: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: toolPalette.body,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: toolPalette.line,
  },

  promptBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: toolPalette.lavender,
  },
  promptBannerIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptBannerLabel: {
    fontFamily: customerFonts.bold,
    fontSize: 13,
    color: toolPalette.tealDark,
  },
  promptBannerQuestion: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: toolPalette.body,
  },

  paper: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    padding: 16,
    gap: 8,
    ...shadows.sm,
  },
  paperFocus: {
    borderColor: toolPalette.teal,
    ...shadows.md,
  },
  fieldLabel: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: toolPalette.navy,
  },
  titleInput: {
    fontFamily: customerFonts.bold,
    fontSize: 17,
    color: toolPalette.navy,
    paddingVertical: 4,
    minHeight: 44,
  },
  paperRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: toolPalette.line,
    marginVertical: 4,
  },
  bodyInput: {
    minHeight: 180,
    fontFamily: customerFonts.regular,
    fontSize: 16,
    lineHeight: 26,
    color: toolPalette.navy,
  },
  bodyInputFocus: { minHeight: 240 },
  counters: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  counter: {
    fontFamily: customerFonts.medium,
    fontSize: 12,
    color: toolPalette.muted,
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
  successMetaTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 15,
    color: toolPalette.navy,
    marginTop: 4,
  },
  successMeta: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: toolPalette.muted,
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

  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: toolPalette.line,
    backgroundColor: toolPalette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipOn: { borderColor: toolPalette.teal, backgroundColor: toolPalette.mint },
  filterChipText: { fontFamily: customerFonts.medium, fontSize: 12, color: toolPalette.muted },
  filterChipTextOn: { color: toolPalette.tealDark, fontFamily: customerFonts.bold },
  monthBlock: { gap: 10 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthLabel: { fontFamily: customerFonts.bold, fontSize: 15, color: toolPalette.navy },
  monthCount: { fontFamily: customerFonts.medium, fontSize: 12, color: toolPalette.muted },
  detailCard: {
    gap: 10,
    padding: 16,
    borderRadius: 18,
    backgroundColor: toolPalette.white,
    borderWidth: 1,
    borderColor: toolPalette.line,
    ...shadows.sm,
  },
  detailBody: { fontFamily: customerFonts.regular, fontSize: 15, color: toolPalette.body, lineHeight: 22 },
  loadMore: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: toolPalette.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: toolPalette.white,
  },
  loadMoreText: { fontFamily: customerFonts.bold, fontSize: 14, color: toolPalette.tealDark },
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

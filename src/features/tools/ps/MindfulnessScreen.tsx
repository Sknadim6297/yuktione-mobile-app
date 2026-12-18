import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { PrimaryButton, SecondaryButton } from '@/components/brand';
import { FadeInView, PressableScale } from '@/components/motion';
import { newCompletionKey, useAccountScope } from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { AccessNote } from '@/features/tools/ToolDetailParts';
import { MindfulnessTimerRing } from '@/features/tools/chrome/MindfulnessTimerRing';
import { ToolResultHero } from '@/features/tools/chrome/ToolResultHero';
import { ToolStepHeader } from '@/features/tools/chrome/ToolStepHeader';
import { MindfulnessMedia } from '@/features/tools/ps/MindfulnessMedia';
import { useSavedToolDeepLink } from '@/features/tools/useSavedToolDeepLink';
import { ErrorBox, PsHistoryPanel, PsOptionsGate, goBackHome, psStyles } from '@/features/tools/ps/psShared';
import {
  calculatePs,
  deletePsResult,
  fetchPsHistory,
  fetchPsOptions,
  fetchPsResult,
  postMindfulnessSessionProgress,
  savePs,
  type PsCalculateResponse,
  type PsMindfulnessOptions,
  type PsMindfulnessPractice,
  websiteSlugToRouteSlug,
} from '@/services/api/psTools';
import { toolPalette } from '@/theme';

const WEBSITE_SLUG = 'daily-mindfulness-calm' as const;

type Phase = 'pick' | 'session' | 'summary' | 'history' | 'detail';

function speakHtml(text: string, speak: boolean): string {
  const safe = text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return `<!DOCTYPE html><html><body><script>
const text=${JSON.stringify(safe)};
const speak=${speak ? 'true' : 'false'};
if (window.speechSynthesis) { window.speechSynthesis.cancel(); if (speak && text) { const u=new SpeechSynthesisUtterance(text); u.rate=0.95; window.speechSynthesis.speak(u);} }
</script></body></html>`;
}

export function MindfulnessScreen() {
  const routeSlug = websiteSlugToRouteSlug(WEBSITE_SLUG)!;
  const account = useAccountScope();
  const queryClient = useQueryClient();

  const [phase, setPhase] = useState<Phase>('pick');
  const [practice, setPractice] = useState<PsMindfulnessPractice | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [completionKey, setCompletionKey] = useState(newCompletionKey);
  const [calc, setCalc] = useState<PsCalculateResponse | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('all');
  const [voiceOn, setVoiceOn] = useState(false);

  const openSaved = useCallback((id: number) => {
    setDetailId(id);
    setPhase('detail');
  }, []);
  useSavedToolDeepLink(openSaved);

  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const reportedRef = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const optionsQuery = useQuery({
    queryKey: ['v1', 'ps', routeSlug, 'options'],
    queryFn: () => fetchPsOptions(routeSlug),
  });

  const historyQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug],
    queryFn: () => fetchPsHistory(routeSlug),
    enabled: account.enabled && phase === 'history',
  });

  const detailQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'ps-result', routeSlug, detailId],
    queryFn: () => fetchPsResult(routeSlug, detailId!),
    enabled: account.enabled && phase === 'detail' && detailId !== null,
  });

  const startMutation = useMutation({
    mutationFn: () =>
      calculatePs(routeSlug, {
        completion_key: completionKey,
        practice_id: practice!.id,
        duration: duration!,
      }),
    onSuccess: (data) => {
      setCalc(data);
      setCompletionKey(data.completion_key);
      setElapsed(0);
      setStepIndex(0);
      reportedRef.current = false;
      setPhase('session');
      setTimerRunning(true);
    },
    onError: (caught: Error) => setError(caught.message || 'Could not start this practice.'),
  });

  const progressMutation = useMutation({
    mutationFn: (args: { completed_seconds: number; completion_status: 'completed' | 'ended_early' }) => {
      const body = {
        completion_key: completionKey,
        practice_id: practice?.id,
        duration: duration ?? undefined,
        completed_seconds: args.completed_seconds,
        completion_status: args.completion_status,
      };
      if (account.enabled) {
        return postMindfulnessSessionProgress(body);
      }
      return calculatePs(routeSlug, body);
    },
    onSuccess: async (data) => {
      setCalc(data);
      setCompletionKey(data.completion_key);
      setPhase('summary');
      setTimerRunning(false);
      if (account.enabled && !savedId && !reportedRef.current) {
        reportedRef.current = true;
        try {
          const saved = await savePs(routeSlug, {
            ...data.inputs,
            completion_key: data.completion_key,
          });
          setSavedId(saved.saved_result.id);
          await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug] });
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : 'Could not save session.');
        }
      }
    },
    onError: (caught: Error) => setError(caught.message || 'Could not record session progress.'),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      savePs(routeSlug, {
        ...(calc?.inputs ?? {}),
        completion_key: completionKey,
      }),
    onSuccess: async (data) => {
      setSavedId(data.saved_result.id);
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug] });
    },
    onError: (caught: Error) => setError(caught.message || 'Could not save.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deletePsResult(routeSlug, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug] });
      setPhase('history');
    },
  });

  const steps = (calc?.result?.steps as string[]) ?? practice?.steps ?? [];
  const targetSeconds = duration ? duration * 60 : Number(calc?.result?.target_seconds ?? 0);
  const sessionMedia = useMemo(() => {
    const fromResult = calc?.result?.media as { type?: string; url?: string } | null | undefined;
    if (fromResult?.url && (fromResult.type === 'video' || fromResult.type === 'audio')) {
      return { type: fromResult.type as 'video' | 'audio', url: fromResult.url };
    }
    return practice?.media?.url ? practice.media : null;
  }, [calc?.result?.media, practice?.media]);

  useEffect(() => {
    if (!timerRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 1;
        if (steps.length > 0 && targetSeconds > 0) {
          const perStep = targetSeconds / steps.length;
          setStepIndex(Math.min(steps.length - 1, Math.floor(next / perStep)));
        }
        if (next >= targetSeconds && targetSeconds > 0) {
          setTimerRunning(false);
          if (!reportedRef.current) {
            reportedRef.current = true;
            void progressMutation.mutateAsync({
              completed_seconds: targetSeconds,
              completion_status: 'completed',
            });
          }
        }
        return next;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [timerRunning, steps.length, targetSeconds]);

  const formatClock = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const endEarly = () => {
    if (reportedRef.current) return;
    reportedRef.current = true;
    setTimerRunning(false);
    void progressMutation.mutateAsync({
      completed_seconds: elapsed,
      completion_status: 'ended_early',
    });
  };

  const resetAll = () => {
    setPractice(null);
    setDuration(null);
    setCalc(null);
    setSavedId(null);
    setDetailId(null);
    setCompletionKey(newCompletionKey());
    setElapsed(0);
    setStepIndex(0);
    setVoiceOn(false);
    reportedRef.current = false;
    setError(null);
    setPhase('pick');
  };

  const summaryResult =
    phase === 'detail' && detailQuery.data ? detailQuery.data.result : calc?.result ?? null;

  return (
    <PsOptionsGate
      loading={optionsQuery.isLoading}
      error={optionsQuery.error}
      options={optionsQuery.data}
      onRetry={() => void optionsQuery.refetch()}
    >
      {(options) => {
        const mindful = options as PsMindfulnessOptions;
        const filteredPractices =
          category === 'all'
            ? mindful.mindfulness_catalogue
            : mindful.mindfulness_catalogue.filter((item) => item.category === category);
        return (
          <CustomerPage
            onBack={() => {
              if (phase === 'detail') setPhase('history');
              else if (phase === 'history') setPhase('pick');
              else if (phase === 'session') {
                Alert.alert('End session?', 'Your progress will be saved.', [
                  { text: 'Keep going', style: 'cancel' },
                  { text: 'End', style: 'destructive', onPress: endEarly },
                ]);
              } else if (phase === 'summary') setPhase('pick');
              else goBackHome();
            }}
            right={
              phase === 'pick' || phase === 'summary' ? (
                <IconButton icon="time-outline" label="History" onPress={() => setPhase('history')} />
              ) : undefined
            }
          >
            <ToolStepHeader
              title={options.name}
              body={options.description}
              accent={toolPalette.teal}
              ink={toolPalette.navy}
              heroWash="mint"
            />
            <AccessNote slug={WEBSITE_SLUG} />

            {phase === 'history' ? (
              <PsHistoryPanel
                enabled={account.enabled}
                loading={historyQuery.isLoading}
                error={historyQuery.error}
                rows={historyQuery.data?.results ?? []}
                onRetry={() => void historyQuery.refetch()}
                onOpen={(row) => {
                  setDetailId(row.id);
                  setPhase('detail');
                }}
                onDelete={(row) =>
                  Alert.alert('Delete?', 'Remove this session?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => void deleteMutation.mutateAsync(row.id) },
                  ])
                }
                onSignIn={() => router.push('/auth')}
                onBack={() => setPhase('pick')}
                toolLabel="mindfulness sessions"
              />
            ) : null}

            {phase === 'pick' ? (
              <View style={psStyles.panel}>
                <Text style={psStyles.sectionTitle}>Choose a practice</Text>
                <View style={psStyles.chipRow}>
                  <PressableScale
                    style={[psStyles.chip, category === 'all' && psStyles.chipOn]}
                    onPress={() => setCategory('all')}
                  >
                    <Text style={[psStyles.chipText, category === 'all' && psStyles.chipTextOn]}>All</Text>
                  </PressableScale>
                  {Object.entries(mindful.mindfulness_categories).map(([key, label]) => (
                    <PressableScale
                      key={key}
                      style={[psStyles.chip, category === key && psStyles.chipOn]}
                      onPress={() => setCategory(key)}
                    >
                      <Text style={[psStyles.chipText, category === key && psStyles.chipTextOn]}>{label}</Text>
                    </PressableScale>
                  ))}
                </View>
                {filteredPractices.map((item) => (
                  <PressableScale
                    key={item.id}
                    style={[psStyles.card, practice?.id === item.id && { borderColor: toolPalette.teal, backgroundColor: toolPalette.mint }]}
                    onPress={() => {
                      setPractice(item);
                      setDuration(item.durations[0] ?? 3);
                    }}
                  >
                    <Text style={psStyles.cardTitle}>{item.name}</Text>
                    <Text style={psStyles.cardBody}>{item.description}</Text>
                    {item.media?.url ? (
                      <Text style={psStyles.label}>Includes guided {item.media.type}</Text>
                    ) : null}
                  </PressableScale>
                ))}
                {practice ? (
                  <>
                    <Text style={psStyles.label}>Duration</Text>
                    <View style={psStyles.chipRow}>
                      {practice.durations.map((d) => (
                        <PressableScale
                          key={d}
                          style={[psStyles.chip, duration === d && psStyles.chipOn]}
                          onPress={() => setDuration(d)}
                        >
                          <Text style={[psStyles.chipText, duration === d && psStyles.chipTextOn]}>
                            {mindful.duration_labels[String(d)] ?? `${d} min`}
                          </Text>
                        </PressableScale>
                      ))}
                    </View>
                  </>
                ) : null}
                {error ? <ErrorBox message={error} /> : null}
                <PrimaryButton
                  label={startMutation.isPending ? 'Loading…' : 'Begin practice'}
                  disabled={!practice || duration === null}
                  loading={startMutation.isPending}
                  onPress={() => void startMutation.mutateAsync()}
                />
              </View>
            ) : null}

            {phase === 'session' && calc ? (
              <FadeInView style={psStyles.panel}>
                <MindfulnessTimerRing
                  elapsed={elapsed}
                  targetSeconds={targetSeconds}
                  label={formatClock(elapsed)}
                />
                <Text style={psStyles.label}>
                  {String(calc.result.practice_name ?? practice?.name)} · {formatClock(elapsed)} /{' '}
                  {formatClock(targetSeconds)}
                </Text>
                {sessionMedia ? <MindfulnessMedia media={sessionMedia} playing={timerRunning} /> : null}
                <View style={[psStyles.card, { borderColor: toolPalette.mintDeep, backgroundColor: toolPalette.mint }]}>
                  <Text style={psStyles.cardTitle}>
                    Guidance · Step {Math.min(stepIndex + 1, Math.max(steps.length, 1))} of{' '}
                    {Math.max(steps.length, 1)}
                  </Text>
                  <Text style={psStyles.cardBody}>{steps[stepIndex] ?? steps[0] ?? ''}</Text>
                </View>
                <View style={psStyles.row}>
                  <SecondaryButton
                    label="Previous"
                    onPress={() => setStepIndex((i) => Math.max(0, i - 1))}
                    compact
                    disabled={stepIndex <= 0}
                  />
                  <SecondaryButton
                    label="Next"
                    onPress={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
                    compact
                    disabled={stepIndex >= steps.length - 1}
                  />
                </View>
                <View style={psStyles.row}>
                  <SecondaryButton
                    label={timerRunning ? 'Pause' : 'Resume'}
                    onPress={() => setTimerRunning((v) => !v)}
                    compact
                  />
                  <SecondaryButton
                    label={voiceOn ? 'Voiceover on' : 'Voiceover'}
                    onPress={() => setVoiceOn((v) => !v)}
                    compact
                  />
                  <SecondaryButton label="End session" onPress={endEarly} compact />
                </View>
                {voiceOn ? (
                  <View style={{ height: 1, opacity: 0 }} pointerEvents="none">
                    <WebView
                      originWhitelist={['*']}
                      source={{ html: speakHtml(String(steps[stepIndex] ?? ''), timerRunning) }}
                    />
                  </View>
                ) : null}
                {progressMutation.isPending ? <Text style={psStyles.label}>Saving progress…</Text> : null}
              </FadeInView>
            ) : null}

            {(phase === 'summary' || phase === 'detail') && summaryResult ? (
              <View style={psStyles.panel}>
                <ToolResultHero summary={String(summaryResult.summary ?? 'Session complete')}>
                  <View style={[psStyles.card, { borderColor: toolPalette.line }]}>
                    <Text style={psStyles.cardTitle}>Session</Text>
                    <Text style={psStyles.cardBody}>
                      Status: {String(summaryResult.completion_status ?? 'completed')} ·{' '}
                      {String(summaryResult.completed_seconds ?? 0)}s of{' '}
                      {String(summaryResult.target_seconds ?? targetSeconds)}s
                    </Text>
                  </View>
                </ToolResultHero>
                {error ? <ErrorBox message={error} /> : null}
                {account.enabled ? (
                  <PrimaryButton
                    label={saveMutation.isPending ? 'Saving…' : savedId ? 'Saved to account' : 'Save to my account'}
                    onPress={() => void saveMutation.mutateAsync()}
                    loading={saveMutation.isPending}
                    disabled={Boolean(savedId)}
                  />
                ) : (
                  <SignInToSave what="mindfulness sessions" />
                )}
                <SecondaryButton label="Choose another practice" onPress={resetAll} compact />
                <Text style={psStyles.disclaimer}>{options.disclaimer}</Text>
              </View>
            ) : null}
          </CustomerPage>
        );
      }}
    </PsOptionsGate>
  );
}
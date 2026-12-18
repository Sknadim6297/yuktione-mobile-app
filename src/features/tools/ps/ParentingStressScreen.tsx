import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/brand';
import { PressableScale } from '@/components/motion';
import { formatStamp, newCompletionKey, useAccountScope } from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { AccessNote } from '@/features/tools/ToolDetailParts';
import { ToolResultCard, ToolResultHero } from '@/features/tools/chrome/ToolResultHero';
import { ToolStepHeader } from '@/features/tools/chrome/ToolStepHeader';
import { useSavedToolDeepLink } from '@/features/tools/useSavedToolDeepLink';
import { ErrorBox, PsHistoryPanel, PsOptionsGate, goBackHome, psStyles } from '@/features/tools/ps/psShared';
import { MySpaceRequestError } from '@/services/api/mySpace';
import {
  calculatePs,
  deletePsResult,
  fetchPsHistory,
  fetchPsOptions,
  fetchPsResult,
  savePs,
  type PsCalculateResponse,
  type PsStressOptions,
  websiteSlugToRouteSlug,
} from '@/services/api/psTools';
import { brand, toolPalette } from '@/theme';

const WEBSITE_SLUG = 'parenting-stress-check' as const;
const LIKERT_LABELS = ['Never', 'Rarely', 'Sometimes', 'Often', 'Almost always'];

type Step = 'questions' | 'results' | 'history' | 'detail';

export function ParentingStressScreen() {
  const routeSlug = websiteSlugToRouteSlug(WEBSITE_SLUG)!;
  const account = useAccountScope();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>('questions');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [completionKey, setCompletionKey] = useState(newCompletionKey);
  const [calc, setCalc] = useState<PsCalculateResponse | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openSaved = useCallback((id: number) => {
    setDetailId(id);
    setStep('detail');
  }, []);
  useSavedToolDeepLink(openSaved);

  const optionsQuery = useQuery({
    queryKey: ['v1', 'ps', routeSlug, 'options'],
    queryFn: () => fetchPsOptions(routeSlug),
    retry: (count, err) =>
      !(err instanceof MySpaceRequestError && err.status >= 400 && err.status < 500) && count < 2,
  });

  const historyQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug],
    queryFn: () => fetchPsHistory(routeSlug),
    enabled: account.enabled && step === 'history',
  });

  const detailQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'ps-result', routeSlug, detailId],
    queryFn: () => fetchPsResult(routeSlug, detailId!),
    enabled: account.enabled && step === 'detail' && detailId !== null,
  });

  const stressOptions = optionsQuery.data as PsStressOptions | undefined;
  const questions = stressOptions?.stress_questions ?? [];
  const current = questions[questionIndex];

  const payload = useMemo(() => {
    const body: Record<string, unknown> = { completion_key: completionKey };
    for (const q of questions) {
      body[`q${q.id}`] = answers[`q${q.id}`];
    }
    return body;
  }, [answers, completionKey, questions]);

  const calculateMutation = useMutation({
    mutationFn: () => calculatePs(routeSlug, payload),
    onSuccess: (data) => {
      setError(null);
      setCalc(data);
      setCompletionKey(data.completion_key);
      setStep('results');
    },
    onError: (caught: Error) => setError(caught.message || 'Could not score this check.'),
  });

  const saveMutation = useMutation({
    mutationFn: () => savePs(routeSlug, { ...payload, completion_key: completionKey }),
    onSuccess: async (data) => {
      setError(null);
      setSavedId(data.saved_result.id);
      setCalc({
        completion_key: data.saved_result.completion_key,
        tool_key: data.saved_result.tool_key,
        inputs: data.saved_result.inputs,
        result: data.saved_result.result,
      });
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug] });
    },
    onError: (caught: Error) => setError(caught.message || 'Could not save.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deletePsResult(routeSlug, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug] });
      if (step === 'detail') setStep('history');
    },
  });

  const result = step === 'detail' && detailQuery.data ? detailQuery.data.result : calc?.result;
  const allAnswered = questions.every((q) => answers[`q${q.id}`] !== undefined);

  const restart = () => {
    setAnswers({});
    setQuestionIndex(0);
    setCalc(null);
    setSavedId(null);
    setDetailId(null);
    setCompletionKey(newCompletionKey());
    setError(null);
    setStep('questions');
  };

  const confirmDelete = (id: number) => {
    Alert.alert('Delete saved result?', 'This removes it from your YuktiOne account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteMutation.mutateAsync(id) },
    ]);
  };

  return (
    <PsOptionsGate
      loading={optionsQuery.isLoading}
      error={optionsQuery.error}
      options={optionsQuery.data}
      onRetry={() => void optionsQuery.refetch()}
    >
      {(options) => (
        <CustomerPage
          onBack={() => {
            if (step === 'detail') setStep('history');
            else if (step === 'history') setStep('questions');
            else if (step === 'results') setStep('questions');
            else goBackHome();
          }}
          right={
            step === 'questions' || step === 'results' ? (
              <IconButton icon="time-outline" label="History" onPress={() => setStep('history')} />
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

          {step === 'history' ? (
            <PsHistoryPanel
              enabled={account.enabled}
              loading={historyQuery.isLoading}
              error={historyQuery.error}
              rows={historyQuery.data?.results ?? []}
              onRetry={() => void historyQuery.refetch()}
              onOpen={(row) => {
                setDetailId(row.id);
                setStep('detail');
              }}
              onDelete={(row) => confirmDelete(row.id)}
              onSignIn={() => router.push('/auth')}
              onBack={() => setStep('questions')}
              toolLabel="stress check"
            />
          ) : null}

          {step === 'detail' && detailQuery.data ? (
            <View style={psStyles.panel}>
              <StressResultView
                result={detailQuery.data.result}
                disclaimer={options.disclaimer}
                savedAt={
                  detailQuery.data.updated_at ? formatStamp(detailQuery.data.updated_at) : null
                }
              />
              <SecondaryButton label="Back to history" onPress={() => setStep('history')} compact />
              <SecondaryButton
                label="Delete"
                icon="trash-outline"
                onPress={() => confirmDelete(detailQuery.data!.id)}
                compact
              />
            </View>
          ) : null}

          {step === 'questions' && current ? (
            <View style={psStyles.panel}>
              <Text style={psStyles.label}>
                Question {questionIndex + 1} of {questions.length} · {current.area}
              </Text>
              <ToolStepHeader title={current.question} accent={toolPalette.tealDark} ink={toolPalette.navy} />
              <View style={psStyles.bulletList}>
                {[1, 2, 3, 4, 5].map((value) => {
                  const key = `q${current.id}`;
                  const selected = answers[key] === value;
                  return (
                    <PressableScale
                      key={value}
                      onPress={() => setAnswers((prev) => ({ ...prev, [key]: value }))}
                      style={[psStyles.card, selected && { borderColor: toolPalette.teal, backgroundColor: toolPalette.mint }]}
                    >
                      <View style={psStyles.row}>
                        <Text style={psStyles.cardTitle}>{value}</Text>
                        <Text style={psStyles.cardBody}>{LIKERT_LABELS[value - 1]}</Text>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
              {error ? <ErrorBox message={error} /> : null}
              <View style={psStyles.row}>
                <SecondaryButton
                  label="Back"
                  onPress={() => {
                    if (questionIndex > 0) setQuestionIndex((i) => i - 1);
                  }}
                  compact
                  disabled={questionIndex === 0}
                />
                <PrimaryButton
                  label={questionIndex >= questions.length - 1 ? 'See results' : 'Next'}
                  onPress={() => {
                    if (answers[`q${current.id}`] === undefined) {
                      setError('Choose an answer to continue.');
                      return;
                    }
                    setError(null);
                    if (questionIndex < questions.length - 1) setQuestionIndex((i) => i + 1);
                    else if (allAnswered) void calculateMutation.mutateAsync();
                    else setError('Answer every question before continuing.');
                  }}
                  loading={calculateMutation.isPending}
                />
              </View>
            </View>
          ) : null}

          {step === 'results' && result ? (
            <View style={psStyles.panel}>
              <StressResultView result={result} disclaimer={options.disclaimer} />
              {error ? <ErrorBox message={error} /> : null}
              {account.enabled ? (
                <PrimaryButton
                  label={saveMutation.isPending ? 'Saving…' : savedId ? 'Saved' : 'Save to my account'}
                  onPress={() => void saveMutation.mutateAsync()}
                  loading={saveMutation.isPending}
                  disabled={Boolean(savedId)}
                />
              ) : (
                <SignInToSave what="stress check results" />
              )}
              <SecondaryButton label="Start again" onPress={restart} compact />
            </View>
          ) : null}
        </CustomerPage>
      )}
    </PsOptionsGate>
  );
}

function StressResultView({
  result,
  disclaimer,
  savedAt,
}: {
  result: Record<string, unknown>;
  disclaimer: string;
  savedAt?: string | null;
}) {
  const level = String(result.level ?? '');
  const levelKey = level.toLowerCase();
  const score = result.score;
  const pressureAreas = (result.pressure_areas as Record<string, unknown>[]) ?? [];
  const attention = (result.attention_areas as Record<string, unknown>[]) ?? [];

  const summary =
    typeof result.summary === 'string' ? result.summary : level ? `Stress level: ${level}` : undefined;

  return (
  <ToolResultHero summary={summary}>
      {score !== undefined ? (
        <ToolResultCard title="Score" accent="mint">
          <View style={psStyles.historyTop}>
            <Text
              style={[
                psStyles.cardBody,
                levelKey === 'moderate' && psStyles.historyLevelModerate,
              ]}
            >
              {String(score)}/100 · {level}
            </Text>
            {savedAt ? <Text style={psStyles.historyDateRight}>{savedAt}</Text> : null}
          </View>
        </ToolResultCard>
      ) : null}
      {pressureAreas.length > 0 ? (
        <>
          <Text style={psStyles.sectionTitle}>Areas needing a little more care</Text>
          {pressureAreas.map((area) => (
            <View key={String(area.group)} style={psStyles.card}>
              <Text style={psStyles.cardTitle}>{String(area.label ?? area.group)}</Text>
              {area.action_title ? <Text style={psStyles.label}>{String(area.action_title)}</Text> : null}
              {area.action_content ? <Text style={psStyles.cardBody}>{String(area.action_content)}</Text> : null}
            </View>
          ))}
        </>
      ) : null}
      {attention.length > 0 ? (
        <>
          <Text style={psStyles.sectionTitle}>Areas needing attention</Text>
          {attention.map((row) => (
            <Text key={String(row.question_id)} style={psStyles.bullet}>
              · {String(row.area)} ({String(row.label ?? row.adjusted)})
            </Text>
          ))}
        </>
      ) : null}
      {result.show_support_option ? (
        <View style={[psStyles.card, { borderColor: brand.plum }]}>
          <Text style={psStyles.cardTitle}>Consider extra support</Text>
          <Text style={psStyles.cardBody}>
            Your answers suggest support could help. Speaking with someone you trust may ease the load.
          </Text>
        </View>
      ) : null}
      <Text style={psStyles.disclaimer}>{disclaimer}</Text>
  </ToolResultHero>
  );
}
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/brand';
import { PressableScale } from '@/components/motion';
import { newCompletionKey, useAccountScope } from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { AccessNote } from '@/features/tools/ToolDetailParts';
import { ToolResultCard, ToolResultHero } from '@/features/tools/chrome/ToolResultHero';
import { ToolStepHeader } from '@/features/tools/chrome/ToolStepHeader';
import { useSavedToolDeepLink } from '@/features/tools/useSavedToolDeepLink';
import { ErrorBox, PsHistoryPanel, PsOptionsGate, goBackHome, psStyles } from '@/features/tools/ps/psShared';
import {
  calculatePs,
  deletePsResult,
  fetchPsHistory,
  fetchPsOptions,
  fetchPsResult,
  savePs,
  updateValuesFinderPlans,
  type PsCalculateResponse,
  type PsUserPlan,
  type PsValuePair,
  type PsValuesOptions,
  websiteSlugToRouteSlug,
} from '@/services/api/psTools';
import { brand, customer, customerFonts, toolPalette } from '@/theme';

const WEBSITE_SLUG = 'purpose-values-finder' as const;

type Step = 'pairs' | 'more' | 'results' | 'history' | 'detail';

export function ValuesFinderScreen() {
  const routeSlug = websiteSlugToRouteSlug(WEBSITE_SLUG)!;
  const account = useAccountScope();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>('pairs');
  const [pairIndex, setPairIndex] = useState(0);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [wantMore, setWantMore] = useState('');
  const [completionKey, setCompletionKey] = useState(newCompletionKey);
  const [calc, setCalc] = useState<PsCalculateResponse | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [plans, setPlans] = useState<PsUserPlan[]>([]);
  const [newPlanText, setNewPlanText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const openSaved = useCallback((id: number) => {
    setDetailId(id);
    setStep('detail');
  }, []);
  useSavedToolDeepLink(openSaved);

  const optionsQuery = useQuery({
    queryKey: ['v1', 'ps', routeSlug, 'options'],
    queryFn: () => fetchPsOptions(routeSlug),
  });

  const valuesOptions = optionsQuery.data as PsValuesOptions | undefined;
  const pairs = valuesOptions?.value_pairs ?? [];
  const currentPair = pairs[pairIndex];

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

  const buildBody = (withWantMore = true): Record<string, unknown> => {
    const body: Record<string, unknown> = { completion_key: completionKey };
    for (const [key, value] of Object.entries(choices)) body[key] = value;
    if (withWantMore && wantMore.trim()) body.want_more = wantMore.trim();
    return body;
  };

  const calculateMutation = useMutation({
    mutationFn: () => calculatePs(routeSlug, buildBody()),
    onSuccess: (data) => {
      setError(null);
      setCalc(data);
      setCompletionKey(data.completion_key);
      const userPlans = data.result.user_plans as PsUserPlan[] | undefined;
      if (userPlans) setPlans(userPlans);
      setStep('results');
    },
    onError: (caught: Error) => setError(caught.message || 'Could not calculate values.'),
  });

  const saveMutation = useMutation({
    mutationFn: () => savePs(routeSlug, buildBody() as { completion_key: string }),
    onSuccess: async (data) => {
      setSavedId(data.saved_result.id);
      const userPlans = data.saved_result.result.user_plans as PsUserPlan[] | undefined;
      if (userPlans) setPlans(userPlans);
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

  const planMutation = useMutation({
    mutationFn: (body: Parameters<typeof updateValuesFinderPlans>[0]) => updateValuesFinderPlans(body),
    onSuccess: (saved) => {
      const userPlans = saved.result.user_plans as PsUserPlan[] | undefined;
      if (userPlans) setPlans(userPlans);
      setNewPlanText('');
    },
    onError: (caught: Error) => setError(caught.message || 'Could not update action plan.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deletePsResult(routeSlug, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug] });
      setStep('history');
    },
  });

  const result =
    step === 'detail' && detailQuery.data
      ? detailQuery.data.result
      : calc?.result ?? null;

  const displayPlans =
    step === 'detail' && detailQuery.data
      ? ((detailQuery.data.result.user_plans as PsUserPlan[]) ?? [])
      : plans;

  const resultId: number | null =
    savedId ?? (step === 'detail' && detailQuery.data ? (detailQuery.data.id ?? null) : null);

  const restart = () => {
    setChoices({});
    setPairIndex(0);
    setWantMore('');
    setCalc(null);
    setSavedId(null);
    setDetailId(null);
    setPlans([]);
    setCompletionKey(newCompletionKey());
    setError(null);
    setStep('pairs');
  };

  const openHistoryDetail = async (id: number) => {
    setDetailId(id);
    setStep('detail');
    try {
      const saved = await fetchPsResult(routeSlug, id);
      setSavedId(saved.id);
      const userPlans = saved.result.user_plans as PsUserPlan[] | undefined;
      if (userPlans) setPlans(userPlans);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load saved result.');
    }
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
            else if (step === 'history') setStep('pairs');
            else if (step === 'results' || step === 'more') setStep('pairs');
            else goBackHome();
          }}
          right={
            step === 'pairs' || step === 'results' ? (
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
              onOpen={(row) => void openHistoryDetail(row.id)}
              onDelete={(row) =>
                Alert.alert('Delete?', 'Remove this values result?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => void deleteMutation.mutateAsync(row.id) },
                ])
              }
              onSignIn={() => router.push('/auth')}
              onBack={() => setStep('pairs')}
              toolLabel="values results"
            />
          ) : null}

          {step === 'pairs' && currentPair ? (
            <PairStep
              pair={currentPair}
              index={pairIndex}
              total={pairs.length}
              selected={choices[`q${currentPair.q}`]}
              onSelect={(value) => setChoices((prev) => ({ ...prev, [`q${currentPair.q}`]: value }))}
              onBack={() => pairIndex > 0 && setPairIndex((i) => i - 1)}
              onNext={() => {
                if (!choices[`q${currentPair.q}`]) {
                  setError('Choose one value to continue.');
                  return;
                }
                setError(null);
                if (pairIndex < pairs.length - 1) setPairIndex((i) => i + 1);
                else setStep('more');
              }}
              error={error}
            />
          ) : null}

          {step === 'more' ? (
            <View style={psStyles.panel}>
              <ToolStepHeader
                title="Anything you want more of?"
                body="Optional — up to 500 characters."
                accent={toolPalette.tealDark}
                ink={toolPalette.navy}
              />
              <TextInput
                style={planInputStyle}
                value={wantMore}
                onChangeText={setWantMore}
                multiline
                placeholder="Optional reflection"
                maxLength={500}
              />
              {error ? <ErrorBox message={error} /> : null}
              <PrimaryButton
                label={calculateMutation.isPending ? 'Scoring…' : 'See my values'}
                loading={calculateMutation.isPending}
                onPress={() => void calculateMutation.mutateAsync()}
              />
              <SecondaryButton label="Back to pairs" onPress={() => setStep('pairs')} compact />
            </View>
          ) : null}

          {(step === 'results' || step === 'detail') && result ? (
            <ValuesResult
              result={result}
              disclaimer={options.disclaimer}
              error={error}
              savedId={savedId}
              accountEnabled={account.enabled}
              savePending={saveMutation.isPending}
              onSave={() => void saveMutation.mutateAsync()}
              plans={displayPlans}
              resultId={resultId}
              topValues={(result.top_values as string[]) ?? []}
              onAddPlan={() => {
                if (!resultId) {
                  setError('Save your result before adding action plans.');
                  return;
                }
                if (!newPlanText.trim()) {
                  setError('Write a short action plan.');
                  return;
                }
                void planMutation.mutateAsync({
                  result_id: resultId,
                  plan_action: 'add',
                  plan_text: newPlanText.trim(),
                });
              }}
              onTogglePlan={(plan) => {
                if (!resultId) return;
                void planMutation.mutateAsync({
                  result_id: resultId,
                  plan_action: plan.completed ? 'reopen' : 'complete',
                  plan_id: plan.id,
                });
              }}
              onDeletePlan={(plan) => {
                if (!resultId) return;
                void planMutation.mutateAsync({
                  result_id: resultId,
                  plan_action: 'delete',
                  plan_id: plan.id,
                });
              }}
              newPlanText={newPlanText}
              onPlanTextChange={setNewPlanText}
              planPending={planMutation.isPending}
              onRestart={restart}
            />
          ) : null}
        </CustomerPage>
      )}
    </PsOptionsGate>
  );
}

function PairStep({
  pair,
  index,
  total,
  selected,
  onSelect,
  onBack,
  onNext,
  error,
}: {
  pair: PsValuePair;
  index: number;
  total: number;
  selected?: string;
  onSelect: (value: string) => void;
  onBack: () => void;
  onNext: () => void;
  error: string | null;
}) {
  return (
    <View style={psStyles.panel}>
      <Text style={psStyles.label}>
        {index + 1} of {total}
      </Text>
      <ToolStepHeader title={pair.prompt} accent={toolPalette.tealDark} ink={toolPalette.navy} />
      <PressableScale
        style={[psStyles.card, selected === pair.a && { borderColor: toolPalette.teal, backgroundColor: toolPalette.mint }]}
        onPress={() => onSelect(pair.a)}
      >
        <Text style={psStyles.cardTitle}>{pair.a}</Text>
      </PressableScale>
      <PressableScale
        style={[psStyles.card, selected === pair.b && { borderColor: toolPalette.teal, backgroundColor: toolPalette.mint }]}
        onPress={() => onSelect(pair.b)}
      >
        <Text style={psStyles.cardTitle}>{pair.b}</Text>
      </PressableScale>
      {error ? <ErrorBox message={error} /> : null}
      <View style={psStyles.row}>
        <SecondaryButton label="Back" onPress={onBack} compact disabled={index === 0} />
        <PrimaryButton label={index >= total - 1 ? 'Continue' : 'Next'} onPress={onNext} />
      </View>
    </View>
  );
}

function ValuesResult({
  result,
  disclaimer,
  error,
  savedId,
  accountEnabled,
  savePending,
  onSave,
  plans,
  resultId,
  topValues,
  onAddPlan,
  onTogglePlan,
  onDeletePlan,
  newPlanText,
  onPlanTextChange,
  planPending,
  onRestart,
}: {
  result: Record<string, unknown>;
  disclaimer: string;
  error: string | null;
  savedId: number | null;
  accountEnabled: boolean;
  savePending: boolean;
  onSave: () => void;
  plans: PsUserPlan[];
  resultId: number | null;
  topValues: string[];
  onAddPlan: () => void;
  onTogglePlan: (plan: PsUserPlan) => void;
  onDeletePlan: (plan: PsUserPlan) => void;
  newPlanText: string;
  onPlanTextChange: (text: string) => void;
  planPending: boolean;
  onRestart: () => void;
}) {
  const themes = (result.themes as string[]) ?? [];
  const actions = (result.actions as { value: string; action: string }[]) ?? [];

  const summary = typeof result.summary === 'string' ? result.summary : undefined;

  return (
    <View style={psStyles.panel}>
      <ToolResultHero summary={summary}>
        {topValues.length > 0 ? (
          <ToolResultCard title="Top values" accent="mint">
            <Text style={psStyles.cardBody}>{topValues.join(' · ')}</Text>
          </ToolResultCard>
        ) : null}
        {themes.length > 0 ? (
          <ToolResultCard title="Themes">
            <Text style={psStyles.cardBody}>{themes.join(' · ')}</Text>
          </ToolResultCard>
        ) : null}
        {actions.map((row) => (
          <ToolResultCard key={row.value} title={row.value}>
            <Text style={psStyles.cardBody}>{row.action}</Text>
          </ToolResultCard>
        ))}
        {typeof result.reflection === 'string' ? <Text style={psStyles.bullet}>{result.reflection}</Text> : null}
      </ToolResultHero>
      {error ? <ErrorBox message={error} /> : null}
      {accountEnabled ? (
        <PrimaryButton
          label={savePending ? 'Saving…' : savedId ? 'Saved' : 'Save to my account'}
          onPress={onSave}
          loading={savePending}
          disabled={Boolean(savedId)}
        />
      ) : (
        <SignInToSave what="values results" />
      )}
      {accountEnabled && savedId ? (
        <View style={psStyles.panel}>
          <Text style={psStyles.sectionTitle}>Your action plans</Text>
          {plans.map((plan) => (
            <View key={plan.id} style={psStyles.card}>
              <Pressable onPress={() => onTogglePlan(plan)} style={psStyles.row}>
                <Ionicons
                  name={plan.completed ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={plan.completed ? toolPalette.teal : customer.muted}
                />
                <Text style={[psStyles.cardBody, plan.completed && { textDecorationLine: 'line-through' }]}>
                  {plan.text}
                </Text>
              </Pressable>
              <Pressable onPress={() => onDeletePlan(plan)} accessibilityLabel="Delete plan">
                <Ionicons name="trash-outline" size={18} color={toolPalette.danger} />
              </Pressable>
            </View>
          ))}
          <TextInput
            style={planInputStyle}
            value={newPlanText}
            onChangeText={onPlanTextChange}
            placeholder="Add an action plan (500 chars max)"
            maxLength={500}
          />
          <PrimaryButton
            label={planPending ? 'Saving…' : 'Add action plan'}
            onPress={onAddPlan}
            loading={planPending}
            disabled={!resultId}
          />
        </View>
      ) : null}
      <SecondaryButton label="Start again" onPress={onRestart} compact />
      <Text style={psStyles.disclaimer}>{disclaimer}</Text>
    </View>
  );
}

const planInputStyle = {
  borderWidth: 1,
  borderColor: customer.line,
  borderRadius: 12,
  padding: 12,
  minHeight: 80,
  fontFamily: customerFonts.regular,
  fontSize: 15,
  color: brand.charcoal,
  backgroundColor: brand.white,
};
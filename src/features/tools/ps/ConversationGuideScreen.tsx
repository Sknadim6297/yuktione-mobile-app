import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Text, View as RnView } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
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
  type PsCalculateResponse,
  type PsConversationOptions,
  websiteSlugToRouteSlug,
} from '@/services/api/psTools';
import { toolPalette } from '@/theme';

const WEBSITE_SLUG = 'parent-child-conversation-guide' as const;

type ScreenView = 'form' | 'results' | 'history' | 'detail';

export function ConversationGuideScreen() {
  const routeSlug = websiteSlugToRouteSlug(WEBSITE_SLUG)!;
  const account = useAccountScope();
  const queryClient = useQueryClient();

  const [view, setView] = useState<ScreenView>('form');
  const [situation, setSituation] = useState('');
  const [ageBand, setAgeBand] = useState('');
  const [goal, setGoal] = useState('');
  const [context, setContext] = useState('');
  const [completionKey, setCompletionKey] = useState(newCompletionKey);
  const [calc, setCalc] = useState<PsCalculateResponse | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openSaved = useCallback((id: number) => {
    setDetailId(id);
    setView('detail');
  }, []);
  useSavedToolDeepLink(openSaved);

  const optionsQuery = useQuery({
    queryKey: ['v1', 'ps', routeSlug, 'options'],
    queryFn: () => fetchPsOptions(routeSlug),
  });

  const historyQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug],
    queryFn: () => fetchPsHistory(routeSlug),
    enabled: account.enabled && view === 'history',
  });

  const detailQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'ps-result', routeSlug, detailId],
    queryFn: () => fetchPsResult(routeSlug, detailId!),
    enabled: account.enabled && view === 'detail' && detailId !== null,
  });

  const body = {
    completion_key: completionKey,
    situation,
    age_band: ageBand,
    goal,
    context: context.trim(),
  };

  const calculateMutation = useMutation({
    mutationFn: () => calculatePs(routeSlug, body),
    onSuccess: (data) => {
      setError(null);
      setCalc(data);
      setCompletionKey(data.completion_key);
      setView('results');
    },
    onError: (caught: Error) => setError(caught.message || 'Could not build this guide.'),
  });

  const saveMutation = useMutation({
    mutationFn: () => savePs(routeSlug, body),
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
      setView('history');
    },
  });

  const result =
    view === 'detail' && detailQuery.data ? detailQuery.data.result : calc?.result ?? null;

  function SelectRow({
    label,
    options,
    value,
    onChange,
  }: {
    label: string;
    options: { value: string; label: string }[];
    value: string;
    onChange: (v: string) => void;
  }) {
    return (
      <RnView style={psStyles.panel}>
        <Text style={psStyles.label}>{label}</Text>
        <RnView style={psStyles.chipRow}>
          {options.map((opt) => (
            <PressableScale
              key={opt.value}
              style={[psStyles.chip, value === opt.value && psStyles.chipOn]}
              onPress={() => onChange(opt.value)}
            >
              <Text style={[psStyles.chipText, value === opt.value && psStyles.chipTextOn]}>{opt.label}</Text>
            </PressableScale>
          ))}
        </RnView>
      </RnView>
    );
  }

  return (
    <PsOptionsGate
      loading={optionsQuery.isLoading}
      error={optionsQuery.error}
      options={optionsQuery.data}
      onRetry={() => void optionsQuery.refetch()}
    >
      {(options) => {
        const convo = options as PsConversationOptions;
        return (
          <CustomerPage
            onBack={() => {
              if (view === 'detail') setView('history');
              else if (view === 'history' || view === 'results') setView('form');
              else goBackHome();
            }}
            right={
              view === 'form' || view === 'results' ? (
                <IconButton icon="time-outline" label="History" onPress={() => setView('history')} />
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

            {view === 'history' ? (
              <PsHistoryPanel
                enabled={account.enabled}
                loading={historyQuery.isLoading}
                error={historyQuery.error}
                rows={historyQuery.data?.results ?? []}
                onRetry={() => void historyQuery.refetch()}
                onOpen={(row) => {
                  setDetailId(row.id);
                  setView('detail');
                }}
                onDelete={(row) =>
                  Alert.alert('Delete?', 'Remove this guide?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => void deleteMutation.mutateAsync(row.id) },
                  ])
                }
                onSignIn={() => router.push('/auth')}
                onBack={() => setView('form')}
                toolLabel="conversation guides"
              />
            ) : null}

            {view === 'form' ? (
              <RnView style={psStyles.panel}>
                <SelectRow label="Situation" options={convo.situations} value={situation} onChange={setSituation} />
                <SelectRow label="Child age" options={convo.age_bands} value={ageBand} onChange={setAgeBand} />
                <SelectRow label="Your goal" options={convo.goals} value={goal} onChange={setGoal} />
                <FormInput
                  label="What is going on? (10–1000 characters)"
                  value={context}
                  onChangeText={setContext}
                  multiline
                  numberOfLines={5}
                />
                {error ? <ErrorBox message={error} /> : null}
                <PrimaryButton
                  label={calculateMutation.isPending ? 'Preparing…' : 'Get conversation guide'}
                  onPress={() => {
                    if (!situation || !ageBand || !goal || context.trim().length < 10) {
                      setError('Choose all fields and write at least 10 characters of context.');
                      return;
                    }
                    void calculateMutation.mutateAsync();
                  }}
                  loading={calculateMutation.isPending}
                />
              </RnView>
            ) : null}

            {(view === 'results' || view === 'detail') && result ? (
              <GuideResult
                result={result}
                disclaimer={options.disclaimer}
                error={error}
                savedId={savedId}
                accountEnabled={account.enabled}
                savePending={saveMutation.isPending}
                onSave={() => void saveMutation.mutateAsync()}
              />
            ) : null}
          </CustomerPage>
        );
      }}
    </PsOptionsGate>
  );
}

function GuideResult({
  result,
  disclaimer,
  error,
  savedId,
  accountEnabled,
  savePending,
  onSave,
}: {
  result: Record<string, unknown>;
  disclaimer: string;
  error: string | null;
  savedId: number | null;
  accountEnabled: boolean;
  savePending: boolean;
  onSave: () => void;
}) {
  const sections: { key: string; title: string }[] = [
    { key: 'opening', title: 'Opening' },
    { key: 'say', title: 'Phrases to try' },
    { key: 'avoid', title: 'Phrases to avoid' },
    { key: 'shutdown', title: 'If they shut down' },
    { key: 'next', title: 'Next steps' },
  ];

  const summary = typeof result.summary === 'string' ? result.summary : undefined;

  return (
    <RnView style={psStyles.panel}>
      <ToolResultHero summary={summary}>
        {result.urgent_support ? (
          <ToolResultCard title="Urgent support">
            <Text style={psStyles.cardBody}>
              Your context may need immediate help. Reach out to a trusted adult, helpline, or emergency services if
              anyone is at risk.
            </Text>
          </ToolResultCard>
        ) : null}
        {sections.map((section) => {
          const value = result[section.key];
          if (!value) return null;
          const lines = Array.isArray(value) ? value.map(String) : [String(value)];
          return (
            <ToolResultCard key={section.key} title={section.title} accent="mint">
              {lines.map((line) => (
                <Text key={line.slice(0, 40)} style={psStyles.cardBody}>
                  {line}
                </Text>
              ))}
            </ToolResultCard>
          );
        })}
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
        <SignInToSave what="conversation guides" />
      )}
      <Text style={psStyles.disclaimer}>{disclaimer}</Text>
    </RnView>
  );
}
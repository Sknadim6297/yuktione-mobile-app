import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, Text, View as RnView } from 'react-native';

import { FormInput, PrimaryButton } from '@/components/brand';
import { newCompletionKey, useAccountScope } from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { AccessNote } from '@/features/tools/ToolDetailParts';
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
  updateRoutineSchedule,
  type PsCalculateResponse,
  type PsRoutineOptions,
  websiteSlugToRouteSlug,
} from '@/services/api/psTools';
import { FadeInView } from '@/components/motion';
import { toolPalette } from '@/theme';

const WEBSITE_SLUG = 'child-routine-planner' as const;

type ScreenView = 'form' | 'results' | 'history' | 'detail';

type FormState = {
  child_age: string;
  day_type: string;
  wake_time: string;
  bed_time: string;
  school_start: string;
  school_end: string;
  study_minutes: string;
  play_minutes: string;
  screen_minutes: string;
  family_minutes: string;
};

function emptyForm(presets: PsRoutineOptions['routine_age_presets']): FormState {
  const first = Object.values(presets)[0];
  return {
    child_age: '8',
    day_type: 'school',
    wake_time: first?.wake ?? '07:00',
    bed_time: first?.bed ?? '21:00',
    school_start: first?.school_start ?? '08:30',
    school_end: first?.school_end ?? '14:30',
    study_minutes: String(first?.study ?? 40),
    play_minutes: String(first?.play ?? 60),
    screen_minutes: String(first?.screen ?? 30),
    family_minutes: String(first?.family ?? 45),
  };
}

function buildBody(form: FormState, completionKey: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    completion_key: completionKey,
    planner_mode: 'auto',
    day_type: form.day_type,
    child_age: Number(form.child_age),
    wake_time: form.wake_time,
    bed_time: form.bed_time,
    study_minutes: Number(form.study_minutes),
    play_minutes: Number(form.play_minutes),
    screen_minutes: Number(form.screen_minutes),
    family_minutes: Number(form.family_minutes),
  };
  if (form.day_type === 'school') {
    body.school_start = form.school_start;
    body.school_end = form.school_end;
  }
  return body;
}

export function ChildRoutineScreen() {
  const routeSlug = websiteSlugToRouteSlug(WEBSITE_SLUG)!;
  const account = useAccountScope();
  const queryClient = useQueryClient();

  const [view, setView] = useState<ScreenView>('form');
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

  const routineOptions = optionsQuery.data as PsRoutineOptions | undefined;
  const [form, setForm] = useState<FormState>(() =>
    routineOptions ? emptyForm(routineOptions.routine_age_presets) : emptyForm({}),
  );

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

  const body = useMemo(() => buildBody(form, completionKey), [form, completionKey]);

  const calculateMutation = useMutation({
    mutationFn: () => calculatePs(routeSlug, body),
    onSuccess: (data) => {
      setError(null);
      setCalc(data);
      setCompletionKey(data.completion_key);
      setView('results');
    },
    onError: (caught: Error) => setError(caught.message || 'Could not build this routine.'),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const inputs = calc?.inputs ?? body;
      return savePs(routeSlug, {
        ...(inputs as Record<string, unknown>),
        completion_key: completionKey,
      } as { completion_key: string });
    },
    networkMode: 'always',
    onSuccess: async (data) => {
      setSavedId(data.saved_result.id);
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'ps-history', routeSlug] });
    },
    onError: (caught: Error) => setError(caught.message || 'Could not save.'),
  });

  const scheduleMutation = useMutation({
    mutationFn: (blocks: Record<string, unknown>[]) =>
      updateRoutineSchedule({
        completion_key: completionKey,
        inputs: (calc?.inputs as Record<string, unknown>) ?? body,
        blocks,
      }),
    onSuccess: (data) => {
      setError(null);
      setCalc(data);
      setCompletionKey(data.completion_key);
      setSavedId(null);
    },
    onError: (caught: Error) => setError(caught.message || 'Could not update the schedule.'),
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

  const update = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
  };

  const applyAgePreset = (age: number) => {
    if (!routineOptions) return;
    for (const preset of Object.values(routineOptions.routine_age_presets)) {
      if (age >= preset.min && age <= preset.max) {
        setForm((prev) => ({
          ...prev,
          child_age: String(age),
          wake_time: preset.wake,
          bed_time: preset.bed,
          school_start: preset.school_start,
          school_end: preset.school_end,
          study_minutes: String(preset.study),
          play_minutes: String(preset.play),
          screen_minutes: String(preset.screen),
          family_minutes: String(preset.family),
        }));
        return;
      }
    }
    update('child_age', String(age));
  };

  return (
    <PsOptionsGate
      loading={optionsQuery.isLoading}
      error={optionsQuery.error}
      options={optionsQuery.data}
      onRetry={() => void optionsQuery.refetch()}
    >
      {(options) => {
        const routine = options as PsRoutineOptions;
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
            <ToolStepHeader title={options.name} body={options.description} accent={toolPalette.teal} ink={toolPalette.navy} />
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
                  Alert.alert('Delete?', 'Remove this saved routine?', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => void deleteMutation.mutateAsync(row.id) },
                  ])
                }
                onSignIn={() => router.push('/auth')}
                onBack={() => setView('form')}
                toolLabel="routines"
              />
            ) : null}

            {view === 'form' ? (
              <RnView style={psStyles.panel}>
                <FormInput
                  label="Child age (3–18)"
                  value={form.child_age}
                  onChangeText={(v) => applyAgePreset(Number(v.replace(/\D/g, '')) || 0)}
                  keyboardType="number-pad"
                />
                <Text style={psStyles.label}>Day type</Text>
                <RnView style={psStyles.chipRow}>
                  {routine.day_types.map((day) => (
                    <Pressable
                      key={day}
                      style={[psStyles.chip, form.day_type === day && psStyles.chipOn]}
                      onPress={() => update('day_type', day)}
                    >
                      <Text style={[psStyles.chipText, form.day_type === day && psStyles.chipTextOn]}>
                        {day === 'school' ? 'School day' : 'Holiday'}
                      </Text>
                    </Pressable>
                  ))}
                </RnView>
                <FormInput label="Wake time (HH:MM)" value={form.wake_time} onChangeText={(v) => update('wake_time', v)} />
                <FormInput label="Bedtime (HH:MM)" value={form.bed_time} onChangeText={(v) => update('bed_time', v)} />
                {form.day_type === 'school' ? (
                  <>
                    <FormInput
                      label="School start"
                      value={form.school_start}
                      onChangeText={(v) => update('school_start', v)}
                    />
                    <FormInput label="School end" value={form.school_end} onChangeText={(v) => update('school_end', v)} />
                  </>
                ) : null}
                <FormInput label="Study minutes" value={form.study_minutes} onChangeText={(v) => update('study_minutes', v)} keyboardType="number-pad" />
                <FormInput label="Play minutes" value={form.play_minutes} onChangeText={(v) => update('play_minutes', v)} keyboardType="number-pad" />
                <FormInput label="Screen minutes" value={form.screen_minutes} onChangeText={(v) => update('screen_minutes', v)} keyboardType="number-pad" />
                <FormInput label="Family minutes" value={form.family_minutes} onChangeText={(v) => update('family_minutes', v)} keyboardType="number-pad" />
                {error ? <ErrorBox message={error} /> : null}
                <PrimaryButton
                  label={calculateMutation.isPending ? 'Building…' : 'Generate routine'}
                  onPress={() => void calculateMutation.mutateAsync()}
                  loading={calculateMutation.isPending}
                />
              </RnView>
            ) : null}

            {(view === 'results' || view === 'detail') && result ? (
              <RoutineResult
                result={result}
                disclaimer={options.disclaimer}
                error={error}
                savedId={savedId}
                accountEnabled={account.enabled}
                savePending={saveMutation.isPending}
                schedulePending={scheduleMutation.isPending}
                editable={view === 'results'}
                onSave={() => void saveMutation.mutateAsync()}
                onApplyBlocks={(blocks) => void scheduleMutation.mutateAsync(blocks)}
              />
            ) : null}
          </CustomerPage>
        );
      }}
    </PsOptionsGate>
  );
}

function RoutineResult({
  result,
  disclaimer,
  error,
  savedId,
  accountEnabled,
  savePending,
  schedulePending,
  editable,
  onSave,
  onApplyBlocks,
}: {
  result: Record<string, unknown>;
  disclaimer: string;
  error: string | null;
  savedId: number | null;
  accountEnabled: boolean;
  savePending: boolean;
  schedulePending: boolean;
  editable: boolean;
  onSave: () => void;
  onApplyBlocks: (blocks: Record<string, unknown>[]) => void;
}) {
  const sourceBlocks = (result.blocks as Record<string, unknown>[]) ?? [];
  const blocksSignature = JSON.stringify(
    sourceBlocks.map((b) => [b.id, b.label, b.start, b.end, b.duration]),
  );
  const [draft, setDraft] = useState(() => ({
    signature: blocksSignature,
    blocks: sourceBlocks,
  }));
  if (draft.signature !== blocksSignature) {
    setDraft({ signature: blocksSignature, blocks: sourceBlocks });
  }
  const draftBlocks = draft.blocks;
  const tips = (result.tips as string[]) ?? [];
  const balance = result.balance as Record<string, unknown> | undefined;

  const updateBlock = (index: number, patch: Record<string, string>) => {
    setDraft((current) => ({
      ...current,
      blocks: current.blocks.map((block, i) => (i === index ? { ...block, ...patch } : block)),
    }));
  };

  return (
    <FadeInView delayMs={40} style={psStyles.panel}>
      {typeof result.summary === 'string' ? <Text style={psStyles.summary}>{result.summary}</Text> : null}
      {balance ? (
        <RnView style={psStyles.card}>
          <Text style={psStyles.cardTitle}>Balance snapshot</Text>
          <Text style={psStyles.cardBody}>
            Sleep {String(balance.sleep_hours)}h · Study {String(balance.study_minutes)}m · Play{' '}
            {String(balance.play_minutes)}m
          </Text>
        </RnView>
      ) : null}
      <Text style={psStyles.sectionTitle}>Schedule{editable ? ' · edit times' : ''}</Text>
      {draftBlocks.map((block, index) => (
        <RnView key={String(block.id ?? index)} style={psStyles.card}>
          {editable ? (
            <>
              <FormInput
                label="Activity"
                value={String(block.label ?? '')}
                onChangeText={(v) => updateBlock(index, { label: v })}
              />
              <FormInput
                label="Start (HH:MM)"
                value={String(block.start ?? '')}
                onChangeText={(v) => updateBlock(index, { start: v })}
              />
              <FormInput
                label="End (HH:MM)"
                value={String(block.end ?? '')}
                onChangeText={(v) => updateBlock(index, { end: v })}
              />
            </>
          ) : (
            <>
              <Text style={psStyles.cardTitle}>{String(block.label)}</Text>
              <Text style={psStyles.cardBody}>
                {String(block.start)} – {String(block.end)}
                {block.duration ? ` · ${String(block.duration)} min` : ''}
              </Text>
            </>
          )}
        </RnView>
      ))}
      {editable ? (
        <PrimaryButton
          label={schedulePending ? 'Updating…' : 'Apply schedule changes'}
          onPress={() => onApplyBlocks(draftBlocks)}
          loading={schedulePending}
          disabled={schedulePending}
        />
      ) : null}
      {tips.length > 0 ? (
        <>
          <Text style={psStyles.sectionTitle}>Tips</Text>
          {tips.map((tip) => (
            <Text key={tip} style={psStyles.bullet}>
              · {tip}
            </Text>
          ))}
        </>
      ) : null}
      {error ? <ErrorBox message={error} /> : null}
      {accountEnabled ? (
        <PrimaryButton
          label={savePending ? 'Saving…' : savedId ? 'Saved' : 'Save to my account'}
          onPress={onSave}
          loading={savePending}
          disabled={Boolean(savedId)}
        />
      ) : (
        <SignInToSave what="routine plans" />
      )}
      <Text style={psStyles.disclaimer}>{disclaimer}</Text>
    </FadeInView>
  );
}
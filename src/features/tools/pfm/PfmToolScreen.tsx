import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { FormInput, PrimaryButton, SecondaryButton } from '@/components/brand';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { formatInr } from '@/features/customer/content';
import { formatStamp, newCompletionKey, useAccountScope } from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { AccessNote } from '@/features/tools/ToolDetailParts';
import { ToolSkeleton } from '@/features/tools/chrome/ToolSkeleton';
import { ToolStepHeader } from '@/features/tools/chrome/ToolStepHeader';
import { useSavedToolDeepLink } from '@/features/tools/useSavedToolDeepLink';
import {
  emptyFormState,
  GOAL_TYPE_OPTIONS,
  groupedFields,
  INVESTMENT_FREQUENCY_OPTIONS,
  pfmResultMetricsFor,
  type PfmFieldDef,
} from '@/features/tools/pfm/pfmToolConfig';
import { PfmResultVisual } from '@/features/tools/pfm/PfmResultVisual';
import { FadeInView } from '@/components/motion';
import { MySpaceRequestError } from '@/services/api/mySpace';
import {
  calculatePfm,
  deletePfmCalculation,
  fetchPfmCalculation,
  fetchPfmHistory,
  fetchPfmOptions,
  savePfm,
  websiteSlugToRouteSlug,
  type PfmCalculationDetail,
  type PfmCalculateResponse,
  type PfmHistoryItem,
  type PfmWebsiteSlug,
} from '@/services/api/pfm';
import { brand, customerFonts, toolPalette } from '@/theme';

type ViewMode = 'form' | 'history' | 'detail';

function goBackHome(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/tools');
}

function formatMetric(value: unknown, format: 'inr' | 'percent' | 'number' | 'text' | 'months'): string {
  if (value === null || value === undefined || value === '') return '—';
  if (format === 'text') return String(value);
  const num = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(num)) return String(value);
  if (format === 'inr') return formatInr(num);
  if (format === 'percent') return `${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}%`;
  if (format === 'months') return `${num.toLocaleString('en-IN', { maximumFractionDigits: 1 })} mo`;
  return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function buildPayload(
  websiteSlug: PfmWebsiteSlug,
  values: Record<string, string>,
  completionKey?: string,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (completionKey) body.completion_key = completionKey;

  for (const [key, raw] of Object.entries(values)) {
    const trimmed = raw.trim();
    if (trimmed === '') continue;
    if (key === 'goal_name') {
      body[key] = trimmed;
      continue;
    }
    if (key === 'goal_type' || key === 'investment_frequency') {
      body[key] = trimmed;
      continue;
    }
    const num = Number(trimmed);
    if (!Number.isNaN(num)) body[key] = num;
  }

  if (websiteSlug === 'savings-investment-calculator' && body.contribution_amount !== undefined) {
    body.monthly_contribution = body.contribution_amount;
  }

  return body;
}

function inputsToForm(values: Record<string, unknown>): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) continue;
    next[key] = String(value);
  }
  return next;
}

export function PfmToolScreen({ websiteSlug }: { websiteSlug: PfmWebsiteSlug }) {
  const routeSlug = websiteSlugToRouteSlug(websiteSlug)!;
  const account = useAccountScope();
  const queryClient = useQueryClient();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [view, setView] = useState<ViewMode>('form');
  const [form, setForm] = useState(() => emptyFormState(websiteSlug));
  const [completionKey, setCompletionKey] = useState(newCompletionKey);
  const [error, setError] = useState<string | null>(null);
  const [calc, setCalc] = useState<PfmCalculateResponse | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  const openSaved = useCallback((id: number) => {
    setDetailId(id);
    setView('detail');
  }, []);
  useSavedToolDeepLink(openSaved);

  const optionsQuery = useQuery({
    queryKey: ['v1', 'pfm', routeSlug, 'options'],
    queryFn: () => fetchPfmOptions(routeSlug),
    retry: (count, err) =>
      !(err instanceof MySpaceRequestError && err.status >= 400 && err.status < 500) && count < 2,
  });

  const historyQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'pfm-history', routeSlug],
    queryFn: () => fetchPfmHistory(routeSlug),
    enabled: account.enabled && view === 'history',
  });

  const detailQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'pfm-calculation', routeSlug, detailId],
    queryFn: () => fetchPfmCalculation(routeSlug, detailId!),
    enabled: account.enabled && view === 'detail' && detailId !== null,
  });

  const calculateMutation = useMutation({
    mutationFn: () => calculatePfm(routeSlug, buildPayload(websiteSlug, form, completionKey)),
    onSuccess: (data) => {
      setError(null);
      setCalc(data);
      if (!savedId) {
        setCompletionKey(data.completion_key);
      }
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    },
    onError: (caught: Error) => {
      setCalc(null);
      setError(caught.message || 'Could not calculate. Check your inputs.');
    },
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      savePfm(routeSlug, {
        ...buildPayload(websiteSlug, form),
        completion_key: completionKey,
      }),
    networkMode: 'always',
    onSuccess: async (data) => {
      setError(null);
      setSavedId(data.calculation.id);
      setCalc({
        completion_key: data.calculation.completion_key,
        tool_key: data.calculation.tool_key ?? optionsQuery.data?.tool_key ?? '',
        inputs: data.calculation.inputs,
        result: data.calculation.result,
      });
      await queryClient.invalidateQueries({
        queryKey: ['v1', 'my', account.userId, 'pfm-history', routeSlug],
      });
    },
    onError: (caught: Error) => {
      setError(caught.message || 'Could not save. You can retry safely.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deletePfmCalculation(routeSlug, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['v1', 'my', account.userId, 'pfm-history', routeSlug],
      });
      if (detailId !== null) {
        setDetailId(null);
        setView('history');
      }
    },
  });

  const goalTypes = useMemo(
    () => optionsQuery.data?.goal_types ?? GOAL_TYPE_OPTIONS,
    [optionsQuery.data?.goal_types],
  );

  const frequencies = useMemo(
    () => optionsQuery.data?.investment_frequencies ?? INVESTMENT_FREQUENCY_OPTIONS,
    [optionsQuery.data?.investment_frequencies],
  );

  const sections = useMemo(() => groupedFields(websiteSlug), [websiteSlug]);
  const metrics = useMemo(() => pfmResultMetricsFor(websiteSlug), [websiteSlug]);

  const options = optionsQuery.data;
  const displayResult =
    view === 'detail' && detailQuery.data ? detailQuery.data.result : calc?.result ?? null;
  const displaySummary =
    view === 'detail' && detailQuery.data
      ? detailQuery.data.summary ?? String(detailQuery.data.result.summary ?? '')
      : calc?.result?.summary
        ? String(calc.result.summary)
        : '';

  const updateField = (key: string, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const resetCalculation = () => {
    setForm(emptyFormState(websiteSlug));
    setCalc(null);
    setSavedId(null);
    setDetailId(null);
    setCompletionKey(newCompletionKey());
    setError(null);
    setView('form');
    calculateMutation.reset();
    saveMutation.reset();
  };

  const loadFromInputs = (inputs: Record<string, unknown>, id?: number) => {
    const base = emptyFormState(websiteSlug);
    const merged = { ...base, ...inputsToForm(inputs) };
    setForm(merged);
    setCalc(null);
    setSavedId(id ?? null);
    setDetailId(null);
    setCompletionKey(newCompletionKey());
    setView('form');
    setError(null);
  };

  const confirmDelete = (row: PfmHistoryItem) => {
    Alert.alert('Delete calculation?', 'This removes the saved record from your YuktiOne account.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void deleteMutation.mutateAsync(row.id),
      },
    ]);
  };

  if (optionsQuery.isLoading) {
    return (
      <CustomerPage onBack={goBackHome}>
        <ToolSkeleton rows={5} />
      </CustomerPage>
    );
  }

  if (optionsQuery.isError || !options) {
    const closed =
      optionsQuery.error instanceof MySpaceRequestError && optionsQuery.error.status === 403;
    return (
      <CustomerPage onBack={goBackHome}>
        <StateCard
          title={closed ? 'Not available right now' : 'Could not load this tool'}
          body={
            closed
              ? 'This calculator has been paused on YuktiOne. Please check back later.'
              : optionsQuery.error instanceof Error
                ? optionsQuery.error.message
                : 'Check your connection and try again.'
          }
          action={closed ? 'Back to tools' : 'Try again'}
          onAction={closed ? goBackHome : () => void optionsQuery.refetch()}
        />
      </CustomerPage>
    );
  }

  if (!options.open) {
    return (
      <CustomerPage onBack={goBackHome}>
        <StateCard
          title="Not available right now"
          body="This financial tool is temporarily closed on YuktiOne. Please check back later."
          action="Back to tools"
          onAction={goBackHome}
        />
      </CustomerPage>
    );
  }

  return (
    <CustomerPage
      onBack={() => {
        if (view === 'detail') setView('history');
        else if (view === 'history') setView('form');
        else goBackHome();
      }}
      scrollRef={scrollRef}
      dismissKeyboardOnDrag
      right={
        view === 'form' ? (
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
      <AccessNote slug={websiteSlug} />

      {view === 'history' ? (
        <HistoryPanel
          enabled={account.enabled}
          loading={historyQuery.isLoading}
          error={historyQuery.error}
          rows={historyQuery.data?.calculations ?? []}
          onRetry={() => void historyQuery.refetch()}
          onOpen={(row) => {
            setDetailId(row.id);
            setView('detail');
          }}
          onEdit={(row) => {
            void (async () => {
              try {
                const detail = await fetchPfmCalculation(routeSlug, row.id);
                loadFromInputs(detail.inputs, detail.id);
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : 'Could not open this record.');
              }
            })();
          }}
          onDelete={confirmDelete}
          onSignIn={() => router.push('/auth')}
          onBack={() => setView('form')}
        />
      ) : null}

      {view === 'detail' ? (
        <DetailPanel
          loading={detailQuery.isLoading}
          error={detailQuery.error}
          detail={detailQuery.data}
          summary={displaySummary}
          metrics={metrics}
          result={displayResult}
          onRetry={() => void detailQuery.refetch()}
          onEdit={(detail) => loadFromInputs(detail.inputs, detail.id)}
          onDelete={(detail) => confirmDelete({ id: detail.id, title: detail.title, is_draft: detail.is_draft, summary: displaySummary, updated_at: detail.updated_at })}
        />
      ) : null}

      {view === 'form' ? (
        <>
          {sections.map((group) => (
            <View key={group.section} style={styles.section}>
              <Text style={styles.sectionTitle}>{group.section}</Text>
              {group.fields.map((field) => (
                <FieldControl
                  key={field.key}
                  field={field}
                  value={form[field.key] ?? ''}
                  hint={options.fields?.[field.key]}
                  goalTypes={goalTypes}
                  frequencies={frequencies}
                  onChange={(value) => updateField(field.key, value)}
                />
              ))}
            </View>
          ))}

          {error ? (
            <OfflineBanner
              message={error}
              onRetry={() => {
                if (calc && account.enabled && !savedId) void saveMutation.mutateAsync();
                else void calculateMutation.mutateAsync();
              }}
            />
          ) : null}

          <PrimaryButton
            label={calculateMutation.isPending ? 'Calculating…' : 'Calculate'}
            icon="calculator-outline"
            onPress={() => void calculateMutation.mutateAsync()}
            disabled={calculateMutation.isPending}
          />

          {calc ? (
            <FadeInView delayMs={60} style={styles.resultCard}>
              <Text style={styles.resultTitle}>Result</Text>
              {displaySummary ? <Text style={styles.summary}>{displaySummary}</Text> : null}
              <View style={styles.metricGrid}>
                {metrics.map((metric) => {
                  const raw = calc.result[metric.key];
                  if (raw === undefined || raw === null) return null;
                  const tones =
                    (calc.result.metric_tones as Record<string, string> | undefined) ?? {};
                  const toneKey =
                    metric.key === 'savings_rate_percent'
                      ? 'savings_rate'
                      : metric.key === 'total_outflow'
                        ? 'total_outflow'
                        : metric.key === 'monthly_income'
                          ? 'income'
                          : '';
                  const tone =
                    metric.key === 'free_cash' && Number(raw) < 0
                      ? 'bad'
                      : toneKey
                        ? tones[toneKey]
                        : undefined;
                  return (
                    <View
                      key={metric.key}
                      style={[
                        styles.metricCell,
                        tone === 'good' && styles.metricGood,
                        tone === 'warn' && styles.metricWarn,
                        tone === 'bad' && styles.metricBad,
                      ]}
                    >
                      <Text style={styles.metricLabel}>{metric.label}</Text>
                      <Text style={styles.metricValue}>{formatMetric(raw, metric.format)}</Text>
                    </View>
                  );
                })}
              </View>
              {Array.isArray(calc.result.guidances)
                ? (calc.result.guidances as { text?: string; tone?: string }[]).map((tip, index) => (
                    <View
                      key={`${tip.text ?? 'tip'}-${index}`}
                      style={[
                        styles.guidanceCard,
                        tip.tone === 'good' && styles.metricGood,
                        tip.tone === 'caution' && styles.metricWarn,
                      ]}
                    >
                      <Text style={styles.guidanceText}>{String(tip.text ?? '')}</Text>
                      <Text style={styles.guidanceLink}>Connect to a financial advisor</Text>
                    </View>
                  ))
                : null}
              <PfmResultVisual websiteSlug={websiteSlug} result={calc.result} inputs={calc.inputs} />
              {options.disclaimer ? <Text style={styles.disclaimer}>{options.disclaimer}</Text> : null}
            </FadeInView>
          ) : null}

          {calc ? (
            account.enabled ? (
              <PrimaryButton
                label={saveMutation.isPending ? 'Saving…' : savedId ? 'Saved to account' : 'Save calculation'}
                icon="bookmark-outline"
                onPress={() => void saveMutation.mutateAsync()}
                disabled={saveMutation.isPending || Boolean(savedId)}
              />
            ) : (
              <SignInToSave what="calculation" />
            )
          ) : null}

          {calc ? (
            <SecondaryButton label="New calculation" icon="refresh-outline" onPress={resetCalculation} compact />
          ) : null}
        </>
      ) : null}
    </CustomerPage>
  );
}

function FieldControl({
  field,
  value,
  hint,
  goalTypes,
  frequencies,
  onChange,
}: {
  field: PfmFieldDef;
  value: string;
  hint?: string;
  goalTypes: Record<string, string>;
  frequencies: Record<string, string>;
  onChange: (value: string) => void;
}) {
  if (field.kind === 'select') {
    const options = field.selectSource === 'goal_types' ? goalTypes : frequencies;
    return (
      <View style={styles.selectBlock}>
        <Text style={styles.selectLabel}>{field.label}</Text>
        <View style={styles.chipRow}>
          {Object.entries(options).map(([key, label]) => {
            const active = value === key;
            return (
              <Pressable
                key={key}
                onPress={() => onChange(key)}
                style={[styles.chip, active && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
    );
  }

  return (
    <FormInput
      label={field.label}
      value={value}
      onChangeText={onChange}
      keyboardType={field.kind === 'numeric' ? 'decimal-pad' : 'default'}
      placeholder={field.placeholder}
      hint={hint}
      autoCapitalize={field.kind === 'text' ? 'sentences' : 'none'}
    />
  );
}

function HistoryPanel({
  enabled,
  loading,
  error,
  rows,
  onRetry,
  onOpen,
  onEdit,
  onDelete,
  onSignIn,
  onBack,
}: {
  enabled: boolean;
  loading: boolean;
  error: unknown;
  rows: PfmHistoryItem[];
  onRetry: () => void;
  onOpen: (row: PfmHistoryItem) => void;
  onEdit: (row: PfmHistoryItem) => void;
  onDelete: (row: PfmHistoryItem) => void;
  onSignIn: () => void;
  onBack: () => void;
}) {
  if (!enabled) {
    return (
      <View style={styles.panel}>
        <ToolStepHeader title="History" body="Saved calculations on your account" accent={toolPalette.teal} />
        <SignInToSave what="calculation history" />
        <SecondaryButton label="Back to calculator" onPress={onBack} compact />
      </View>
    );
  }

  if (loading) {
    return <ActivityIndicator color={toolPalette.teal} style={{ marginVertical: 24 }} />;
  }

  if (error) {
    return (
      <StateCard
        title="Could not load history"
        body={error instanceof Error ? error.message : 'Try again.'}
        action="Retry"
        onAction={onRetry}
      />
    );
  }

  if (rows.length === 0) {
    return (
      <View style={styles.panel}>
        <ToolStepHeader title="History" body="No saved calculations yet" accent={toolPalette.teal} />
        <Text style={styles.empty}>Run a calculation and save it to build your history.</Text>
        <SecondaryButton label="Back to calculator" onPress={onBack} compact />
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <ToolStepHeader title="History" body="Tap a row to view details" accent={toolPalette.teal} />
      {rows.map((row) => (
        <Pressable key={row.id} style={styles.historyRow} onPress={() => onOpen(row)}>
          <View style={styles.historyMain}>
            <Text style={styles.historyTitle}>{row.title?.trim() || row.summary || `Calculation #${row.id}`}</Text>
            {row.summary ? <Text style={styles.historySummary}>{row.summary}</Text> : null}
            {row.updated_at ? <Text style={styles.historyMeta}>{formatStamp(row.updated_at)}</Text> : null}
          </View>
          <View style={styles.historyActions}>
            <Pressable onPress={() => onEdit(row)} accessibilityLabel="Edit" hitSlop={8}>
              <Ionicons name="create-outline" size={20} color={brand.plum} />
            </Pressable>
            <Pressable onPress={() => onDelete(row)} accessibilityLabel="Delete" hitSlop={8}>
              <Ionicons name="trash-outline" size={20} color={toolPalette.danger} />
            </Pressable>
          </View>
        </Pressable>
      ))}
      <SecondaryButton label="Back to calculator" onPress={onBack} compact />
    </View>
  );
}

function DetailPanel({
  loading,
  error,
  detail,
  summary,
  metrics,
  result,
  onRetry,
  onEdit,
  onDelete,
}: {
  loading: boolean;
  error: unknown;
  detail: PfmCalculationDetail | undefined;
  summary: string;
  metrics: ReturnType<typeof pfmResultMetricsFor>;
  result: Record<string, unknown> | null;
  onRetry: () => void;
  onEdit: (detail: PfmCalculationDetail) => void;
  onDelete: (detail: PfmCalculationDetail) => void;
}) {
  if (loading) {
    return <ActivityIndicator color={toolPalette.teal} style={{ marginVertical: 24 }} />;
  }

  if (error || !detail || !result) {
    return (
      <StateCard
        title="Could not load details"
        body={error instanceof Error ? error.message : 'Try again.'}
        action="Retry"
        onAction={onRetry}
      />
    );
  }

  return (
    <View style={styles.panel}>
      <ToolStepHeader
        title={detail.title?.trim() || 'Saved calculation'}
        body={detail.updated_at ? formatStamp(detail.updated_at) : undefined}
        accent={toolPalette.teal}
      />
      {summary ? <Text style={styles.summary}>{summary}</Text> : null}
      <View style={styles.metricGrid}>
        {metrics.map((metric) => {
          const raw = result[metric.key];
          if (raw === undefined || raw === null) return null;
          return (
            <View key={metric.key} style={styles.metricCell}>
              <Text style={styles.metricLabel}>{metric.label}</Text>
              <Text style={styles.metricValue}>{formatMetric(raw, metric.format)}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.detailActions}>
        <SecondaryButton label="Edit inputs" icon="create-outline" onPress={() => onEdit(detail)} compact />
        <SecondaryButton
          label="Delete"
          icon="trash-outline"
          onPress={() => onDelete(detail)}
          compact
        />
      </View>
    </View>
  );
}

function StateCard({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.stateCard}>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateBody}>{body}</Text>
      <PrimaryButton label={action} onPress={onAction} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 10,
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 16,
    color: toolPalette.navy,
    marginTop: 4,
  },
  selectBlock: {
    gap: 8,
  },
  selectLabel: {
    fontFamily: customerFonts.medium,
    fontSize: 14,
    color: brand.charcoal,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: brand.silver,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: brand.white,
  },
  chipActive: {
    borderColor: brand.plum,
    backgroundColor: '#F8EAF1',
  },
  chipText: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: brand.charcoal,
  },
  chipTextActive: {
    color: brand.plum,
    fontFamily: customerFonts.medium,
  },
  fieldHint: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: brand.grey,
  },
  error: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: toolPalette.danger,
    textAlign: 'center',
  },
  resultCard: {
    gap: 10,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#F8F0E6',
    borderWidth: 1,
    borderColor: '#EAD9C8',
  },
  resultTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 17,
    color: toolPalette.navy,
  },
  summary: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.charcoal,
    lineHeight: 20,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCell: {
    minWidth: '46%',
    flexGrow: 1,
    padding: 10,
    borderRadius: 12,
    backgroundColor: brand.white,
  },
  metricGood: {
    backgroundColor: '#EEF9F3',
    borderWidth: 1,
    borderColor: '#BFE3D2',
  },
  metricWarn: {
    backgroundColor: '#FDF6E3',
    borderWidth: 1,
    borderColor: '#ECD6A0',
  },
  metricBad: {
    backgroundColor: '#FDECEB',
    borderWidth: 1,
    borderColor: '#F0C4BE',
  },
  guidanceCard: {
    gap: 6,
    padding: 12,
    borderRadius: 12,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.silver,
  },
  guidanceText: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: brand.charcoal,
    lineHeight: 18,
  },
  guidanceLink: {
    fontFamily: customerFonts.medium,
    fontSize: 13,
    color: brand.plum,
  },
  metricLabel: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: brand.grey,
  },
  metricValue: {
    fontFamily: customerFonts.medium,
    fontSize: 15,
    color: toolPalette.navy,
    marginTop: 2,
  },
  disclaimer: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: brand.grey,
    lineHeight: 17,
  },
  panel: {
    gap: 12,
  },
  empty: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.grey,
    textAlign: 'center',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: brand.silver,
    backgroundColor: brand.white,
  },
  historyMain: {
    flex: 1,
    gap: 4,
  },
  historyTitle: {
    fontFamily: customerFonts.medium,
    fontSize: 15,
    color: toolPalette.navy,
  },
  historySummary: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: brand.charcoal,
  },
  historyMeta: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: brand.grey,
  },
  historyActions: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 2,
  },
  detailActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  stateCard: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.silver,
  },
  stateTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 18,
    color: toolPalette.navy,
    textAlign: 'center',
  },
  stateBody: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.grey,
    textAlign: 'center',
    lineHeight: 20,
  },
});
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { FormInput, PrimaryButton, SecondaryButton } from '@/components/brand';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import {
  formatStamp,
  newCompletionKey,
  useAccountScope,
} from '@/features/customer/myspace/accountData';
import { CustomerPage } from '@/features/customer/ui';
import {
  ACTIVITIES,
  BmiInputError,
  calculateBmiBmr,
  FORMULA_VERSION,
  RESULT_BLURBS,
  SEX_OPTIONS,
  type BmiResult,
  type RawBmiInput,
  type Sex,
} from '@/features/tools/bmiBmr';
import {
  AccessNote,
  backToTools,
  ToolHeroCard,
} from '@/features/tools/ToolDetailParts';
import type { ApiTool } from '@/services/api/catalog';
import {
  deleteBmiCalculation,
  fetchBmiHistory,
  fetchBmiOptions,
  saveBmiCalculation,
  type BmiCalculationSummary,
  type BmiConnectTab,
} from '@/services/api/bmiBmr';
import { FadeInView } from '@/components/motion';
import { brand, customerFonts, toolPalette } from '@/theme';

const DEFAULT_CONNECT_TABS: BmiConnectTab[] = [
  {
    key: 'nutritionist',
    label: 'Nutritionist',
    cta: 'Connect with a Nutritionist',
    category: 'nutrition-fitness',
    url: '',
  },
  {
    key: 'fitness_trainer',
    label: 'Fitness trainer',
    cta: 'Connect with a Fitness Trainer',
    category: 'nutrition-fitness',
    url: '',
  },
];

/** Website Task 58 — new calculations accept Male/Female only. */
const FORM_SEX_OPTIONS = SEX_OPTIONS.filter((option) => option.key === 'female' || option.key === 'male');

const EMPTY: RawBmiInput = {
  age: '',
  sex: '',
  activity: '',
  heightUnit: 'cm',
  weightUnit: 'kg',
  heightCm: '',
  heightFt: '',
  heightIn: '',
  weightKg: '',
  weightLb: '',
  excluded: false,
};

function toApiPayload(input: RawBmiInput, completionKey: string, editId?: number) {
  return {
    completion_key: completionKey,
    age: input.age,
    height_unit: input.heightUnit,
    weight_unit: input.weightUnit,
    sex: input.sex,
    activity: input.activity,
    excluded_population: input.excluded,
    height_cm: input.heightCm || undefined,
    height_ft: input.heightFt || undefined,
    height_in: input.heightIn || undefined,
    weight_kg: input.weightKg || undefined,
    weight_lb: input.weightLb || undefined,
    edit_calculation_id: editId,
  };
}

/** BMI, BMR & TDEE Calculator — same inputs, validation and maths as website tools/bmi-bmr. */
export function BmiBmrScreen({ tool }: { tool: ApiTool }) {
  const account = useAccountScope();
  const queryClient = useQueryClient();
  const [input, setInput] = useState<RawBmiInput>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BmiResult | null>(null);
  const [completionKey, setCompletionKey] = useState(newCompletionKey);
  const [editId, setEditId] = useState<number | undefined>();
  const [savedId, setSavedId] = useState<number | null>(null);
  const [view, setView] = useState<'form' | 'history'>('form');
  const scrollRef = useRef<ScrollViewInstance>(null);

  const historyQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'bmi-history'],
    queryFn: () => fetchBmiHistory(1),
    enabled: account.enabled && view === 'history',
  });

  const saveMutation = useMutation({
    mutationFn: () => saveBmiCalculation(toApiPayload(input, completionKey, editId)),
    networkMode: 'always',
    onSuccess: async (data) => {
      setSavedId(data.calculation.id);
      setEditId(data.calculation.id);
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'bmi-history'] });
    },
    onError: (caught: Error) => {
      setError(caught.message || 'Could not save. You can retry safely.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteBmiCalculation(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['v1', 'my', account.userId, 'bmi-history'] });
    },
  });

  const update = <K extends keyof RawBmiInput>(key: K, value: RawBmiInput[K]) => {
    setInput((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const calculate = () => {
    try {
      setResult(calculateBmiBmr(input));
      setError(null);
      if (!editId) {
        setCompletionKey(newCompletionKey());
        setSavedId(null);
      }
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (caught) {
      setResult(null);
      setError(caught instanceof BmiInputError ? caught.message : 'Please check your details and try again.');
    }
  };

  const loadForEdit = (row: BmiCalculationSummary) => {
    setInput({
      ...EMPTY,
      age: String(row.age),
      sex: (row.sex === 'female' || row.sex === 'male' ? row.sex : '') as Sex | '',
      activity: (ACTIVITIES.some((item) => item.key === row.activity) ? row.activity : '') as RawBmiInput['activity'],
      heightUnit: 'cm',
      weightUnit: 'kg',
      heightCm: String(row.height_cm),
      weightKg: String(row.weight_kg),
      excluded: row.excluded_population,
    });
    setEditId(row.id);
    setSavedId(row.id);
    setCompletionKey(newCompletionKey());
    setResult(null);
    setView('form');
    setError(null);
  };

  const confirmDelete = (row: BmiCalculationSummary) => {
    Alert.alert('Delete calculation?', 'This removes the saved record from your YuktiOne account.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void deleteMutation.mutateAsync(row.id),
      },
    ]);
  };

  return (
    <CustomerPage onBack={backToTools} scrollRef={scrollRef} dismissKeyboardOnDrag>
      <ToolHeroCard tool={tool} />
      <AccessNote slug={tool.slug} />

      <View style={styles.actions}>
        <SecondaryButton
          label={view === 'form' ? 'History' : 'Calculator'}
          icon={view === 'form' ? 'time-outline' : 'calculator-outline'}
          onPress={() => setView(view === 'form' ? 'history' : 'form')}
          compact
        />
      </View>

      {view === 'history' ? (
        <HistoryPanel
          enabled={account.enabled}
          loading={historyQuery.isLoading}
          error={historyQuery.error}
          rows={historyQuery.data?.calculations ?? []}
          onRetry={() => void historyQuery.refetch()}
          onEdit={loadForEdit}
          onDelete={confirmDelete}
          onSignIn={() => router.push('/auth')}
        />
      ) : null}

      {view === 'form' ? (
      <View style={styles.form}>
        <Text style={styles.formTitle}>BMI, BMR &amp; TDEE Calculator</Text>
        <Text style={styles.formLead}>Educational screening estimates from your measurements—not medical advice.</Text>
        {editId ? (
          <Text style={styles.small}>Editing saved calculation #{editId}. Recalculate, then save to update.</Text>
        ) : null}

        <Field label="Gender" hint="Used only for Mifflin–St Jeor BMR.">
          <Segmented
            options={FORM_SEX_OPTIONS.map((option) => ({ id: option.key, label: option.label }))}
            value={input.sex}
            onChange={(value) => update('sex', value)}
          />
        </Field>

        <FormInput
          label="Age (yrs)"
          hint="Adult categories from age 18+."
          keyboardType="number-pad"
          value={input.age}
          onChangeText={(value) => update('age', value)}
          maxLength={3}
        />
        <ValueScroller
          min={1}
          max={120}
          step={1}
          value={input.age}
          fallback={30}
          onChange={(value) => update('age', value)}
          accessibilityLabel="Age scroller"
        />

        <Field label="Weight">
          <Segmented
            options={[
              { id: 'kg', label: 'kg' },
              { id: 'lb', label: 'lb' },
            ]}
            value={input.weightUnit}
            onChange={(value) => update('weightUnit', value)}
          />
          {input.weightUnit === 'kg' ? (
            <>
              <FormInput
                keyboardType="decimal-pad"
                value={input.weightKg}
                onChangeText={(value) => update('weightKg', value)}
                placeholder="e.g. 70"
                accessibilityLabel="Weight in kilograms"
              />
              <ValueScroller
                min={10}
                max={400}
                step={0.1}
                value={input.weightKg}
                fallback={70}
                onChange={(value) => update('weightKg', value)}
                accessibilityLabel="Weight scroller kilograms"
              />
            </>
          ) : (
            <>
              <FormInput
                keyboardType="decimal-pad"
                value={input.weightLb}
                onChangeText={(value) => update('weightLb', value)}
                placeholder="e.g. 154"
                accessibilityLabel="Weight in pounds"
              />
              <ValueScroller
                min={22}
                max={880}
                step={0.1}
                value={input.weightLb}
                fallback={154}
                onChange={(value) => update('weightLb', value)}
                accessibilityLabel="Weight scroller pounds"
              />
            </>
          )}
        </Field>

        <Field label="Height">
          <Segmented
            options={[
              { id: 'cm', label: 'cm' },
              { id: 'ft_in', label: 'ft/in' },
            ]}
            value={input.heightUnit}
            onChange={(value) => update('heightUnit', value)}
          />
          {input.heightUnit === 'cm' ? (
            <>
              <FormInput
                keyboardType="decimal-pad"
                value={input.heightCm}
                onChangeText={(value) => update('heightCm', value)}
                placeholder="e.g. 170"
                accessibilityLabel="Height in centimetres"
              />
              <ValueScroller
                min={50}
                max={250}
                step={0.1}
                value={input.heightCm}
                fallback={170}
                onChange={(value) => update('heightCm', value)}
                accessibilityLabel="Height scroller centimetres"
              />
            </>
          ) : (
            <>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <FormInput
                    keyboardType="decimal-pad"
                    value={input.heightFt}
                    onChangeText={(value) => update('heightFt', value)}
                    placeholder="ft"
                    accessibilityLabel="Height, feet"
                  />
                </View>
                <View style={styles.flex}>
                  <FormInput
                    keyboardType="decimal-pad"
                    value={input.heightIn}
                    onChangeText={(value) => update('heightIn', value)}
                    placeholder="in"
                    accessibilityLabel="Height, inches"
                  />
                </View>
              </View>
              <ValueScroller
                min={1}
                max={8}
                step={1}
                value={input.heightFt}
                fallback={5}
                onChange={(value) => update('heightFt', value)}
                accessibilityLabel="Height feet scroller"
              />
              <ValueScroller
                min={0}
                max={11.99}
                step={0.01}
                value={input.heightIn}
                fallback={7}
                onChange={(value) => update('heightIn', value)}
                accessibilityLabel="Height inches scroller"
              />
            </>
          )}
        </Field>

        <Field label="Physical activity">
          <View style={styles.activities} accessibilityRole="radiogroup">
            {ACTIVITIES.map((activity) => {
              const on = input.activity === activity.key;
              return (
                <Pressable
                  key={activity.key}
                  accessibilityRole="radio"
                  aria-checked={on}
                  accessibilityLabel={`${activity.label}, ${activity.description}`}
                  onPress={() => update('activity', activity.key)}
                  style={[styles.activity, on && styles.activityOn]}
                >
                  <Text style={styles.activityEmoji}>{activity.emoji}</Text>
                  <View style={styles.flex}>
                    <Text style={styles.activityLabel}>{activity.label}</Text>
                    <Text style={styles.activityDesc}>{activity.description}</Text>
                  </View>
                  <Ionicons
                    name={on ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={on ? brand.plum : brand.silver}
                  />
                </Pressable>
              );
            })}
          </View>
        </Field>

        <Pressable
          accessibilityRole="checkbox"
          aria-checked={input.excluded}
          onPress={() => update('excluded', !input.excluded)}
          style={styles.check}
        >
          <Ionicons
            name={input.excluded ? 'checkbox' : 'square-outline'}
            size={22}
            color={input.excluded ? brand.plum : brand.grey}
          />
          <Text style={styles.checkText}>Pregnant, breastfeeding, or outside adult equation use</Text>
        </Pressable>

        {error ? (
          <OfflineBanner
            message={error}
            onRetry={() => {
              if (result && account.enabled && !savedId) void saveMutation.mutateAsync();
              else calculate();
            }}
          />
        ) : null}

        <PrimaryButton label="Calculate" onPress={calculate} />
      </View>
      ) : null}

      {view === 'form' && result ? (
        <FadeInView>
          <Results
            result={result}
            input={input}
            accountEnabled={account.enabled}
            saving={saveMutation.isPending}
            savedId={savedId}
            onReset={() => {
              setResult(null);
              setSavedId(null);
              setEditId(undefined);
              setCompletionKey(newCompletionKey());
            }}
            onSave={() => {
              if (!account.enabled) {
                router.push('/auth');
                return;
              }
              void saveMutation.mutateAsync();
            }}
            onHistory={() => setView('history')}
          />
        </FadeInView>
      ) : null}
    </CustomerPage>
  );
}

function HistoryPanel({
  enabled,
  loading,
  error,
  rows,
  onRetry,
  onEdit,
  onDelete,
  onSignIn,
}: {
  enabled: boolean;
  loading: boolean;
  error: Error | null;
  rows: BmiCalculationSummary[];
  onRetry: () => void;
  onEdit: (row: BmiCalculationSummary) => void;
  onDelete: (row: BmiCalculationSummary) => void;
  onSignIn: () => void;
}) {
  if (!enabled) {
    return (
      <View style={styles.form}>
        <Text style={styles.formTitle}>Saved history</Text>
        <Text style={styles.formLead}>Sign in to save calculations and see the same history as the website.</Text>
        <PrimaryButton label="Sign in" onPress={onSignIn} />
      </View>
    );
  }
  if (loading) {
    return (
      <View style={styles.form}>
        <ActivityIndicator color={brand.plum} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.form}>
        <Text style={styles.errorText}>{error.message || 'Could not load history.'}</Text>
        <SecondaryButton label="Retry" icon="refresh" onPress={onRetry} compact />
      </View>
    );
  }
  if (!rows.length) {
    return (
      <View style={styles.form}>
        <Text style={styles.formTitle}>Saved history</Text>
        <Text style={styles.formLead}>No saved BMI/BMR calculations yet.</Text>
      </View>
    );
  }
  return (
    <View style={styles.form}>
      <Text style={styles.formTitle}>Saved history</Text>
      <Text style={styles.formLead}>Same records as My BMI/BMR History on the website · Asia/Kolkata</Text>
      {rows.map((row) => (
        <View key={row.id} style={styles.historyRow}>
          <View style={styles.flex}>
            <Text style={styles.activityLabel}>
              BMI {row.bmi_display.toFixed(1)}
              {row.bmi_category_label ? ` · ${row.bmi_category_label}` : ''}
            </Text>
            <Text style={styles.small}>
              {formatStamp(row.calculated_at)} · BMR {row.bmr_kcal ?? '—'} · TDEE {row.tdee_kcal ?? '—'}
            </Text>
            <View style={styles.historyInputs}>
              <View style={styles.historyInput}>
                <Text style={styles.historyInputValue}>{row.age} yrs</Text>
                <Text style={styles.historyInputLabel}>Age</Text>
              </View>
              <View style={styles.historyInput}>
                <Text style={styles.historyInputValue}>{row.height_cm.toFixed(1)} cm</Text>
                <Text style={styles.historyInputLabel}>Height</Text>
              </View>
              <View style={styles.historyInput}>
                <Text style={styles.historyInputValue}>{row.weight_kg.toFixed(1)} kg</Text>
                <Text style={styles.historyInputLabel}>Weight</Text>
              </View>
            </View>
          </View>
          <Pressable accessibilityRole="button" onPress={() => onEdit(row)} hitSlop={8}>
            <Ionicons name="create-outline" size={20} color={brand.plum} />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => onDelete(row)} hitSlop={8}>
            <Ionicons name="trash-outline" size={20} color={brand.magenta} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

function Results({
  result,
  input,
  accountEnabled,
  saving,
  savedId,
  onReset,
  onSave,
  onHistory,
}: {
  result: BmiResult;
  input: RawBmiInput;
  accountEnabled: boolean;
  saving: boolean;
  savedId: number | null;
  onReset: () => void;
  onSave: () => void;
  onHistory: () => void;
}) {
  const optionsQuery = useQuery({
    queryKey: ['v1', 'bmi-bmr', 'options'],
    queryFn: fetchBmiOptions,
    staleTime: 60_000,
  });
  const connectTabs = optionsQuery.data?.connect?.tabs?.length
    ? optionsQuery.data.connect.tabs
    : DEFAULT_CONNECT_TABS;
  const sexLabel = SEX_OPTIONS.find((option) => option.key === result.inputs.sex)?.label ?? result.inputs.sex;
  const heightLabel =
    input.heightUnit === 'ft_in'
      ? `${input.heightFt || '—'} ft ${input.heightIn || '0'} in`
      : `${result.inputs.heightCm.toFixed(1)} cm`;
  const weightLabel =
    input.weightUnit === 'lb' ? `${input.weightLb || '—'} lb` : `${result.inputs.weightKg.toFixed(1)} kg`;

  return (
    <View style={[styles.results, styles.resultsMint]} accessibilityLiveRegion="polite">
      <View style={styles.resultsHero}>
        <Text style={styles.formTitle}>Your results</Text>
        <Text style={styles.formLead}>Estimates only · {FORMULA_VERSION}</Text>
      </View>

      <Metric
        label="BMI"
        value={result.bmi.display.toFixed(1)}
        unit="kg/m²"
        caption={
          result.bmi.category
            ? result.bmi.category.label
            : result.flags.minor
              ? 'Under 18 — adult category not applied'
              : undefined
        }
        blurb={RESULT_BLURBS.bmi}
      />
      <Metric
        label="BMR"
        value={result.bmr.display === null ? '—' : formatKcal(result.bmr.display)}
        unit={result.bmr.display === null ? undefined : 'kcal/day'}
        caption={result.bmr.eligible ? 'Mifflin–St Jeor' : energyCaption(result)}
        blurb={RESULT_BLURBS.bmr}
      />
      <Metric
        label="TDEE"
        value={result.tdee.display === null ? '—' : formatKcal(result.tdee.display)}
        unit={result.tdee.display === null ? undefined : 'kcal/day'}
        caption={
          result.tdee.eligible ? `${result.inputs.activityLabel} ×${result.inputs.activityFactor}` : undefined
        }
        blurb={RESULT_BLURBS.tdee}
      />

      <View style={styles.storedInputs}>
        <Text style={styles.examplesTitle}>Stored inputs</Text>
        <View style={styles.historyInputs}>
          <View style={styles.historyInput}>
            <Text style={styles.historyInputValue}>{sexLabel}</Text>
            <Text style={styles.historyInputLabel}>Gender</Text>
          </View>
          <View style={styles.historyInput}>
            <Text style={styles.historyInputValue}>{result.inputs.age} years</Text>
            <Text style={styles.historyInputLabel}>Age</Text>
          </View>
          <View style={styles.historyInput}>
            <Text style={styles.historyInputValue}>{weightLabel}</Text>
            <Text style={styles.historyInputLabel}>Weight</Text>
          </View>
          <View style={styles.historyInput}>
            <Text style={styles.historyInputValue}>{heightLabel}</Text>
            <Text style={styles.historyInputLabel}>Height</Text>
          </View>
          <View style={styles.historyInput}>
            <Text style={styles.historyInputValue}>{result.inputs.activityLabel}</Text>
            <Text style={styles.historyInputLabel}>Activity</Text>
          </View>
        </View>
      </View>

      {result.guidance.excludedNotice ? <Notice text={result.guidance.excludedNotice} /> : null}
      {result.guidance.minorNotice ? <Notice text={result.guidance.minorNotice} /> : null}

      <View style={styles.examples}>
        <Text style={styles.examplesTitle}>Energy guidance</Text>
        {result.guidance.examples ? (
          <>
            <Text style={styles.small}>
              Estimated maintenance energy expenditure (TDEE):{' '}
              <Text style={styles.strong}>{formatKcal(result.guidance.examples.maintain)} kcal/day</Text>.
            </Text>
            <ExampleRow label="Maintain (estimate)" value={result.guidance.examples.maintain} />
            <ExampleRow label="Gentle deficit example" value={result.guidance.examples.gentleDeficit} />
            <ExampleRow label="Gentle surplus example" value={result.guidance.examples.gentleSurplus} />
            <Text style={styles.small}>{result.guidance.examples.disclaimer}</Text>
          </>
        ) : result.flags.sexUnspecified ? (
          <Text style={styles.small}>
            Without a sex-based equation input, adult calorie illustrations are not shown.
          </Text>
        ) : (
          <Text style={styles.small}>Adult calorie illustrations are not shown for this calculation.</Text>
        )}
      </View>

      <View style={styles.notes}>
        <Text style={styles.examplesTitle}>General tips</Text>
        {GENERAL_TIPS.concat(result.guidance.notes).map((note) => (
          <Text key={note} style={styles.small}>
            • {note}
          </Text>
        ))}
      </View>

      <ConnectExperts tabs={connectTabs} />

      {savedId ? (
        <View style={styles.saveNote}>
          <Ionicons name="checkmark-circle" size={18} color={brand.plum} />
          <Text style={styles.saveText}>Saved to your YuktiOne account (#{savedId}). Visible on website history too.</Text>
        </View>
      ) : (
        <View style={styles.saveNote}>
          <Ionicons name="bookmark-outline" size={18} color={brand.plum} />
          <Text style={styles.saveText}>
            {accountEnabled
              ? 'Save to store this calculation in the same history as the website.'
              : 'Guests can calculate freely. Sign in to save results to your account history.'}
          </Text>
        </View>
      )}
      <View style={styles.actions}>
        <SecondaryButton label="Recalculate" icon="refresh" onPress={onReset} compact />
        <PrimaryButton
          label={saving ? 'Saving…' : savedId ? 'Saved' : accountEnabled ? 'Save to history' : 'Sign in to save'}
          onPress={onSave}
          disabled={saving || Boolean(savedId)}
          compact
        />
        {accountEnabled ? (
          <SecondaryButton label="View history" icon="time-outline" onPress={onHistory} compact />
        ) : null}
      </View>
    </View>
  );
}

function ConnectExperts({ tabs }: { tabs: BmiConnectTab[] }) {
  const [active, setActive] = useState(tabs[0]?.key ?? 'nutritionist');
  const current = tabs.find((tab) => tab.key === active) ?? tabs[0];

  return (
    <View style={styles.connect}>
      <Text style={styles.examplesTitle}>Connect with an expert</Text>
      <Text style={styles.small}>Talk with a professional for personalised alignment. Educational estimates only.</Text>
      <View style={styles.connectTabs}>
        {tabs.map((tab) => {
          const on = tab.key === active;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              aria-selected={on}
              onPress={() => setActive(tab.key)}
              style={[styles.connectTab, on && styles.connectTabOn]}
            >
              <Text style={[styles.connectTabText, on && styles.connectTabTextOn]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {current ? (
        <View style={styles.connectPanel}>
          <Text style={styles.small}>
            {current.key === 'fitness_trainer'
              ? 'Build sustainable movement habits with support from a fitness professional.'
              : 'Get guidance on balanced eating patterns that fit your goals and lifestyle.'}
          </Text>
          <PrimaryButton
            label={current.cta}
            compact
            onPress={() =>
              router.push({
                pathname: '/experts/browse',
                params: { category: current.category || 'nutrition-fitness' },
              })
            }
          />
        </View>
      ) : null}
    </View>
  );
}

function ValueScroller({
  min,
  max,
  step,
  value,
  fallback,
  onChange,
  accessibilityLabel,
}: {
  min: number;
  max: number;
  step: number;
  value: string;
  fallback: number;
  onChange: (next: string) => void;
  accessibilityLabel: string;
}) {
  const widthRef = useRef(1);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const parsed = Number.parseFloat(value);
  const numeric = Number.isFinite(parsed) ? clamp(parsed, min, max) : clamp(fallback, min, max);
  const ratio = (numeric - min) / (max - min || 1);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const width = widthRef.current || 1;
          const nextRatio = clamp(event.nativeEvent.locationX / width, 0, 1);
          const raw = min + nextRatio * (max - min);
          const stepped = Math.round(raw / step) * step;
          const clamped = clamp(stepped, min, max);
          const decimals = step < 1 ? (String(step).split('.')[1]?.length ?? 1) : 0;
          onChangeRef.current(decimals > 0 ? clamped.toFixed(decimals) : String(Math.round(clamped)));
        },
        onPanResponderMove: (event) => {
          const width = widthRef.current || 1;
          const nextRatio = clamp(event.nativeEvent.locationX / width, 0, 1);
          const raw = min + nextRatio * (max - min);
          const stepped = Math.round(raw / step) * step;
          const clamped = clamp(stepped, min, max);
          const decimals = step < 1 ? (String(step).split('.')[1]?.length ?? 1) : 0;
          onChangeRef.current(decimals > 0 ? clamped.toFixed(decimals) : String(Math.round(clamped)));
        },
      }),
    [min, max, step],
  );

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: numeric }}
      onLayout={(event) => {
        widthRef.current = event.nativeEvent.layout.width || 1;
      }}
      style={styles.scrollerTrack}
      {...pan.panHandlers}
    >
      <View style={[styles.scrollerFill, { width: `${Math.max(0, Math.min(100, ratio * 100))}%` }]} />
      <View style={[styles.scrollerThumb, { left: `${Math.max(0, Math.min(100, ratio * 100))}%` }]} />
    </View>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const GENERAL_TIPS = [
  'Regular movement and balanced eating patterns support wellbeing for many people.',
  'Hydration, sleep and stress also influence how energy needs feel day to day.',
  'If you have health conditions or special dietary needs, seek professional guidance.',
];

/** PHP number_format(): comma thousands separators, no decimals. */
function formatKcal(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function energyCaption(result: BmiResult): string | undefined {
  if (result.flags.sexUnspecified) return 'Sex-based equation not used';
  if (result.flags.excluded) return 'Outside adult equation use';
  if (result.flags.minor) return 'Adult estimate not shown';
  return undefined;
}

function Metric({
  label,
  value,
  unit,
  caption,
  blurb,
}: {
  label: string;
  value: string;
  unit?: string;
  caption?: string;
  blurb: string;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>
        {value}
        {unit ? <Text style={styles.metricUnit}> {unit}</Text> : null}
      </Text>
      {caption ? <Text style={styles.metricCaption}>{caption}</Text> : null}
      <Text style={styles.small}>{blurb}</Text>
    </View>
  );
}

function ExampleRow({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.exampleRow}>
      <Text style={styles.exampleLabel}>{label}</Text>
      <Text style={styles.exampleValue}>{formatKcal(value)} kcal/day</Text>
    </View>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <View style={styles.saveNote}>
      <Ionicons name="information-circle-outline" size={18} color={brand.plum} />
      <Text style={styles.saveText}>{text}</Text>
    </View>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
      {hint ? <Text style={styles.small}>{hint}</Text> : null}
    </View>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T | '';
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup">
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            aria-checked={on}
            onPress={() => onChange(option.id)}
            style={[styles.segment, on && styles.segmentOn]}
          >
            <Text style={[styles.segmentText, on && styles.segmentTextOn]} numberOfLines={1}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10 },
  form: {
    gap: 16,
    padding: 18,
    borderRadius: 22,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.divider,
  },
  formTitle: { fontFamily: customerFonts.bold, fontSize: 19, color: brand.ink, letterSpacing: -0.3 },
  formLead: { fontFamily: customerFonts.regular, fontSize: 13.5, lineHeight: 19, color: brand.grey, marginTop: -10 },
  field: { gap: 8 },
  fieldLabel: { fontFamily: customerFonts.semibold, fontSize: 13.5, color: brand.ink },
  small: { fontFamily: customerFonts.regular, fontSize: 12.5, lineHeight: 18, color: brand.grey },
  segmented: {
    flexDirection: 'row',
    backgroundColor: brand.pearlDeep,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, minHeight: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segmentOn: { backgroundColor: brand.plum },
  segmentText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  segmentTextOn: { color: brand.white },
  activities: { gap: 8 },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: brand.silver,
    backgroundColor: brand.white,
  },
  activityOn: { borderColor: brand.plum, backgroundColor: brand.plumSoft },
  activityEmoji: { fontSize: 22 },
  activityLabel: { fontFamily: customerFonts.bold, fontSize: 14, color: brand.ink },
  activityDesc: { fontFamily: customerFonts.regular, fontSize: 12.5, color: brand.grey },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  checkText: { flex: 1, fontFamily: customerFonts.medium, fontSize: 13.5, color: brand.ink },
  error: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: brand.magentaSoft,
  },
  errorText: { flex: 1, fontFamily: customerFonts.semibold, fontSize: 13, color: brand.plumDark },
  results: {
    gap: 12,
    padding: 18,
    borderRadius: 22,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: brand.divider,
  },
  resultsMint: { borderColor: toolPalette.mintDeep },
  resultsHero: {
    padding: 12,
    marginHorizontal: -6,
    marginTop: -6,
    marginBottom: 4,
    borderRadius: 16,
    backgroundColor: toolPalette.mint,
    borderWidth: 1,
    borderColor: toolPalette.mintDeep,
    gap: 4,
  },
  metric: {
    gap: 4,
    padding: 16,
    borderRadius: 16,
    backgroundColor: toolPalette.white,
    borderWidth: 1,
    borderColor: toolPalette.line,
  },
  metricLabel: { fontFamily: customerFonts.bold, fontSize: 12, letterSpacing: 0.6, color: toolPalette.tealDark },
  metricValue: { fontFamily: customerFonts.bold, fontSize: 30, letterSpacing: -0.8, color: brand.ink },
  metricUnit: { fontFamily: customerFonts.medium, fontSize: 14, color: brand.grey, letterSpacing: 0 },
  metricCaption: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.ink },
  examples: { gap: 6 },
  strong: { fontFamily: customerFonts.bold, color: brand.ink },
  examplesTitle: { fontFamily: customerFonts.bold, fontSize: 15, color: brand.ink },
  exampleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: brand.divider },
  exampleLabel: { flex: 1, fontFamily: customerFonts.regular, fontSize: 13.5, color: brand.grey },
  exampleValue: { fontFamily: customerFonts.bold, fontSize: 13.5, color: brand.ink },
  notes: { gap: 4 },
  saveNote: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 14, backgroundColor: brand.plumSoft },
  saveText: { flex: 1, fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 19, color: brand.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: brand.divider,
  },
  historyInputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  historyInput: {
    minWidth: '30%',
    flexGrow: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: brand.pearlDeep,
  },
  historyInputValue: { fontFamily: customerFonts.bold, fontSize: 13.5, color: brand.ink },
  historyInputLabel: {
    fontFamily: customerFonts.semibold,
    fontSize: 11,
    color: brand.grey,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 2,
  },
  storedInputs: { gap: 8 },
  connect: {
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: brand.divider,
    backgroundColor: brand.pearlDeep,
  },
  connectTabs: { flexDirection: 'row', gap: 8 },
  connectTab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: brand.silver,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    backgroundColor: brand.white,
  },
  connectTabOn: { borderColor: brand.magenta, backgroundColor: brand.magentaSoft },
  connectTabText: { fontFamily: customerFonts.semibold, fontSize: 13, color: brand.ink },
  connectTabTextOn: { color: brand.magenta },
  connectPanel: { gap: 10 },
  scrollerTrack: {
    height: 28,
    borderRadius: 999,
    backgroundColor: brand.pearlDeep,
    justifyContent: 'center',
    overflow: 'visible',
    marginTop: 4,
  },
  scrollerFill: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    borderRadius: 999,
    backgroundColor: brand.magentaSoft,
  },
  scrollerThumb: {
    position: 'absolute',
    top: 4,
    width: 20,
    height: 20,
    marginLeft: -10,
    borderRadius: 10,
    backgroundColor: brand.magenta,
    borderWidth: 2,
    borderColor: brand.white,
  },
});

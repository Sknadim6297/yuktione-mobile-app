import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';

import { FadeInView, PressableScale } from '@/components/motion';
import { formatStamp, newCompletionKey, useAccountScope } from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage, IconButton } from '@/features/customer/ui';
import { useSavedToolDeepLink } from '@/features/tools/useSavedToolDeepLink';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { MySpaceRequestError } from '@/services/api/mySpace';
import {
  calculateDebtEmi,
  deleteDebtEmiCalculation,
  fetchDebtEmiHistory,
  fetchDebtEmiOptions,
  saveDebtEmi,
  type DebtEmiHistoryItem,
  type DebtEmiInputs,
  type DebtEmiResult,
} from '@/services/api/debtEmi';
import { customerFonts, shadows, toolPalette } from '@/theme';

const HERO = require('../../../../assets/illustrations/tools/debt-emi-hero-3d.jpg');

type Step = 'welcome' | 'inputs' | 'results' | 'history';

const TENURE_PRESETS = [1, 3, 5, 10, 15, 20, 30] as const;

function goBackHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/tools');
}

function formatInr(value: number): string {
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0, minimumFractionDigits: 0 })}`;
}

function formatInrExact(value: number): string {
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function DebtEmiScreen() {
  const account = useAccountScope();
  const queryClient = useQueryClient();
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();

  const [step, setStep] = useState<Step>('welcome');
  const [completionKey, setCompletionKey] = useState(newCompletionKey);
  const [principal, setPrincipal] = useState('2000000');
  const [rate, setRate] = useState('9');
  const [tenure, setTenure] = useState('5');
  const [extra, setExtra] = useState('0');
  const [result, setResult] = useState<DebtEmiResult | null>(null);
  const [savedInputs, setSavedInputs] = useState<DebtEmiInputs | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'saved' | 'all'>('saved');

  const openSaved = useCallback((_id: number) => {
    setStep('history');
  }, []);
  useSavedToolDeepLink(openSaved);

  const optionsQuery = useQuery({
    queryKey: ['v1', 'pfm', 'debt-emi', 'options'],
    queryFn: fetchDebtEmiOptions,
    retry: (count, error) =>
      !(error instanceof MySpaceRequestError && error.status >= 400 && error.status < 500) && count < 2,
  });

  const historyQuery = useQuery({
    queryKey: ['v1', 'my', account.userId, 'debt-emi-history'],
    queryFn: () => fetchDebtEmiHistory(),
    enabled: account.enabled && step === 'history',
  });

  const calculateMutation = useMutation({
    mutationFn: () => {
      const p = parseAmount(principal);
      const r = parseAmount(rate);
      const t = parseAmount(tenure);
      const e = parseAmount(extra) ?? 0;
      if (p === null || r === null || t === null) {
        throw new Error('Enter principal, interest rate and tenure.');
      }
      return calculateDebtEmi({
        principal: p,
        annual_rate_percent: r,
        tenure_years: t,
        extra_payment: e,
        completion_key: completionKey,
      });
    },
    onSuccess: (data) => {
      setErrorMessage(null);
      setCompletionKey(data.completion_key);
      setSavedInputs(data.inputs);
      setResult(data.result);
      setSavedId(null);
      setStep('results');
    },
    onError: (error: Error) => {
      setErrorMessage(error.message || 'Could not calculate EMI.');
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!savedInputs) throw new Error('Calculate first.');
      return saveDebtEmi({
        completion_key: completionKey,
        ...savedInputs,
      });
    },
    networkMode: 'always',
    onSuccess: async (data) => {
      setSavedId(data.id);
      setErrorMessage(null);
      await queryClient.invalidateQueries({
        queryKey: ['v1', 'my', account.userId, 'debt-emi-history'],
      });
    },
    onError: (error: Error) => {
      setErrorMessage(error.message || 'Could not save. You can retry safely.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteDebtEmiCalculation(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['v1', 'my', account.userId, 'debt-emi-history'],
      });
    },
  });

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'welcome') {
        goBackHome();
        return true;
      }
      if (step === 'inputs') {
        setStep('welcome');
        return true;
      }
      if (step === 'results') {
        setStep('inputs');
        return true;
      }
      if (step === 'history') {
        setStep('welcome');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step]);

  const goBack = () => {
    if (step === 'welcome') goBackHome();
    else if (step === 'inputs') setStep('welcome');
    else if (step === 'results') setStep('inputs');
    else setStep('welcome');
  };

  const historyItems = useMemo(() => {
    const rows = historyQuery.data?.calculations ?? [];
    if (historyFilter === 'all') return rows;
    return rows.filter((row) => !row.is_draft);
  }, [historyFilter, historyQuery.data?.calculations]);

  if (optionsQuery.isLoading) {
    return (
      <CustomerPage onBack={goBackHome}>
        <ActivityIndicator color={toolPalette.teal} style={{ marginTop: 40 }} />
      </CustomerPage>
    );
  }

  if (optionsQuery.isError || !optionsQuery.data || !optionsQuery.data.open) {
    const closed =
      !optionsQuery.data?.open ||
      (optionsQuery.error instanceof MySpaceRequestError && optionsQuery.error.status === 403);
    return (
      <CustomerPage onBack={goBackHome}>
        <View style={styles.stateCard}>
          <Ionicons name={closed ? 'pause-circle-outline' : 'cloud-offline-outline'} size={28} color={toolPalette.teal} />
          <Text style={styles.stateTitle}>{closed ? 'Not available right now' : 'Could not load this tool'}</Text>
          <Text style={styles.stateBody}>
            {closed
              ? 'Debt & EMI Calculator has been paused on YuktiOne.'
              : optionsQuery.error instanceof Error
                ? optionsQuery.error.message
                : 'Check your connection and try again.'}
          </Text>
          <PrimaryCta
            label={closed ? 'Back to tools' : 'Try again'}
            onPress={closed ? goBackHome : () => void optionsQuery.refetch()}
          />
        </View>
      </CustomerPage>
    );
  }

  const options = optionsQuery.data;
  const compact = width < 360;

  return (
    <CustomerPage
      onBack={goBack}
      right={
        account.enabled && step === 'welcome' ? (
          <IconButton icon="time-outline" label="History" onPress={() => setStep('history')} />
        ) : undefined
      }
    >
      {step === 'welcome' ? (
        <FadeInView key="welcome" style={styles.step}>
          <DecorBlobs />
          <View style={styles.heroWrap}>
            <View style={styles.heroGlow} />
            <Image source={HERO} style={[styles.heroImage, compact && styles.heroImageCompact]} resizeMode="contain" />
          </View>
          <Text style={styles.kicker}>YUKTIONE · MONEY</Text>
          <Text style={styles.heroTitle}>EMI Calculator</Text>
          <Text style={styles.heroLead}>Plan your loan with confidence</Text>
          <Text style={styles.heroBody}>{options.description}</Text>

          <View style={styles.featureCard}>
            <FeatureRow icon="calendar-outline" title="Clear monthly EMI" body="See what you would pay each month." />
            <FeatureRow icon="layers-outline" title="Interest breakdown" body="Principal versus interest at a glance." />
            <FeatureRow
              icon="bar-chart-outline"
              title="Extra payment insight"
              body="Optional top-ups show interest and months saved."
            />
          </View>

          <PrimaryCta label="Calculate Now" icon="arrow-forward" onPress={() => setStep('inputs')} />
          {account.enabled ? (
            <TextLink label="My calculations" onPress={() => setStep('history')} />
          ) : null}
        </FadeInView>
      ) : null}

      {step === 'inputs' ? (
        <FadeInView key="inputs" style={styles.step}>
          <DecorBlobs soft />
          <Text style={styles.screenTitle}>EMI Calculator</Text>
          <Text style={styles.screenLead}>Enter the same loan details used on YuktiOne’s website.</Text>

          <FieldCard label="Loan amount" hint="Principal (₹)">
            <View style={styles.inputRow}>
              <Text style={styles.prefix}>₹</Text>
              <TextInput
                accessibilityLabel="Loan principal"
                value={principal}
                onChangeText={(v) => {
                  setPrincipal(v.replace(/[^\d.]/g, ''));
                  setErrorMessage(null);
                }}
                keyboardType="decimal-pad"
                inputMode="decimal"
                style={styles.input}
                placeholder="20,00,000"
                placeholderTextColor={toolPalette.muted}
              />
            </View>
          </FieldCard>

          <FieldCard label="Interest rate" hint="Annual (%)">
            <View style={styles.inputRow}>
              <TextInput
                accessibilityLabel="Annual interest rate"
                value={rate}
                onChangeText={(v) => {
                  setRate(v.replace(/[^\d.]/g, ''));
                  setErrorMessage(null);
                }}
                keyboardType="decimal-pad"
                inputMode="decimal"
                style={styles.input}
                placeholder="9"
                placeholderTextColor={toolPalette.muted}
              />
              <Text style={styles.suffix}>%</Text>
            </View>
          </FieldCard>

          <FieldCard label="Loan tenure" hint="Years">
            <View style={styles.inputRow}>
              <TextInput
                accessibilityLabel="Tenure in years"
                value={tenure}
                onChangeText={(v) => {
                  setTenure(v.replace(/[^\d.]/g, ''));
                  setErrorMessage(null);
                }}
                keyboardType="decimal-pad"
                inputMode="decimal"
                style={styles.input}
                placeholder="5"
                placeholderTextColor={toolPalette.muted}
              />
              <Text style={styles.suffix}>Years</Text>
            </View>
            <View style={styles.chipRow}>
              {TENURE_PRESETS.map((years) => {
                const on = tenure === String(years);
                return (
                  <PressableScale
                    key={years}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      setTenure(String(years));
                      setErrorMessage(null);
                    }}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{years}y</Text>
                  </PressableScale>
                );
              })}
            </View>
          </FieldCard>

          <FieldCard label="Extra monthly payment" hint="Optional">
            <View style={styles.inputRow}>
              <Text style={styles.prefix}>₹</Text>
              <TextInput
                accessibilityLabel="Extra monthly payment"
                value={extra}
                onChangeText={(v) => {
                  setExtra(v.replace(/[^\d.]/g, ''));
                  setErrorMessage(null);
                }}
                keyboardType="decimal-pad"
                inputMode="decimal"
                style={styles.input}
                placeholder="0"
                placeholderTextColor={toolPalette.muted}
              />
            </View>
          </FieldCard>

          {errorMessage ? <ErrorBox message={errorMessage} /> : null}

          <PrimaryCta
            label={calculateMutation.isPending ? 'Calculating…' : 'Calculate EMI'}
            loading={calculateMutation.isPending}
            onPress={() => calculateMutation.mutate()}
          />

          <View style={styles.infoCard}>
            <Ionicons name="information-circle-outline" size={18} color={toolPalette.teal} />
            <Text style={styles.infoText}>{options.disclaimer}</Text>
          </View>
        </FadeInView>
      ) : null}

      {step === 'results' && result ? (
        <FadeInView key="results" style={styles.step}>
          <DecorBlobs soft />
          <Text style={styles.screenTitle}>Your results</Text>

          <ResultBanner emi={result.emi} reduceMotion={reduceMotion} />

          <View style={styles.metricRow}>
            <MetricCard
              icon="trending-up-outline"
              label="Total interest"
              value={formatInr(result.standard_interest)}
              tone="lavender"
            />
            <MetricCard
              icon="wallet-outline"
              label="Total payment"
              value={formatInr(result.standard_total)}
              tone="mint"
            />
            <MetricCard
              icon="time-outline"
              label="Tenure"
              value={`${Math.round(result.standard_months / 12)} yrs`}
              tone="cream"
            />
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Payment breakdown</Text>
            <View style={styles.donutRow}>
              <PrincipalInterestDonut
                principalPct={result.breakdown.principal_percent}
                interestPct={result.breakdown.interest_percent}
                total={result.standard_total}
                reduceMotion={reduceMotion}
              />
              <View style={styles.legend}>
                <LegendRow
                  color={toolPalette.teal}
                  label="Principal"
                  value={formatInr(result.breakdown.principal)}
                  pct={result.breakdown.principal_percent}
                />
                <LegendRow
                  color={toolPalette.lavenderInk}
                  label="Interest"
                  value={formatInr(result.breakdown.interest)}
                  pct={result.breakdown.interest_percent}
                />
              </View>
            </View>
          </View>

          {(result.interest_saved > 0 || result.months_saved > 0) && (
            <View style={styles.accelCard}>
              <Text style={styles.accelTitle}>With extra payments</Text>
              <Text style={styles.accelBody}>
                Interest saved {formatInrExact(result.interest_saved)} · Months saved {result.months_saved}
              </Text>
            </View>
          )}

          {errorMessage ? <ErrorBox message={errorMessage} /> : null}

          <View style={styles.actionRow}>
            {account.enabled ? (
              <SecondaryCta
                label={savedId ? 'Saved' : saveMutation.isPending ? 'Saving…' : 'Save'}
                icon="bookmark-outline"
                loading={saveMutation.isPending}
                disabled={savedId !== null}
                onPress={() => saveMutation.mutate()}
              />
            ) : (
              <View style={{ flex: 1 }}>
                <SignInToSave what="EMI calculation" />
              </View>
            )}
            <PrimaryCta
              label="Recalculate"
              compact
              onPress={() => {
                setCompletionKey(newCompletionKey());
                setResult(null);
                setSavedId(null);
                setStep('inputs');
              }}
            />
          </View>
          <TextLink label="Back to start" onPress={() => setStep('welcome')} />
        </FadeInView>
      ) : null}

      {step === 'history' ? (
        <FadeInView key="history" style={styles.step}>
          <Text style={styles.screenTitle}>My Calculations</Text>
          {!account.enabled ? (
            <SignInToSave what="EMI calculation history" />
          ) : (
            <>
              <View style={styles.tabs}>
                <PressableScale
                  accessibilityRole="tab"
                  accessibilityState={{ selected: historyFilter === 'saved' }}
                  onPress={() => setHistoryFilter('saved')}
                  style={[styles.tab, historyFilter === 'saved' && styles.tabOn]}
                >
                  <Text style={[styles.tabText, historyFilter === 'saved' && styles.tabTextOn]}>Saved</Text>
                </PressableScale>
                <PressableScale
                  accessibilityRole="tab"
                  accessibilityState={{ selected: historyFilter === 'all' }}
                  onPress={() => setHistoryFilter('all')}
                  style={[styles.tab, historyFilter === 'all' && styles.tabOn]}
                >
                  <Text style={[styles.tabText, historyFilter === 'all' && styles.tabTextOn]}>All</Text>
                </PressableScale>
              </View>

              {historyQuery.isLoading ? (
                <ActivityIndicator color={toolPalette.teal} />
              ) : historyQuery.isError ? (
                <ErrorBox
                  message={
                    historyQuery.error instanceof Error ? historyQuery.error.message : 'Could not load history.'
                  }
                />
              ) : historyItems.length === 0 ? (
                <Text style={styles.empty}>No saved calculations yet.</Text>
              ) : (
                historyItems.map((item) => (
                  <HistoryCard
                    key={item.id}
                    item={item}
                    onDelete={() => deleteMutation.mutate(item.id)}
                    deleting={deleteMutation.isPending}
                  />
                ))
              )}
            </>
          )}
          <TextLink label="Back" onPress={() => setStep('welcome')} />
        </FadeInView>
      ) : null}
    </CustomerPage>
  );
}

function DecorBlobs({ soft }: { soft?: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.blobTeal, soft && styles.blobSoft]} />
      <View style={[styles.blobLavender, soft && styles.blobSoft]} />
    </View>
  );
}

function FeatureRow({ icon, title, body }: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }) {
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

function FieldCard({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.fieldCard}>
      <View style={styles.fieldHead}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function ResultBanner({ emi, reduceMotion }: { emi: number; reduceMotion: boolean }) {
  const scale = useSharedValue(reduceMotion ? 1 : 0.92);
  useEffect(() => {
    scale.value = withTiming(1, { duration: reduceMotion ? 0 : 480, easing: Easing.out(Easing.cubic) });
  }, [emi, reduceMotion, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[styles.banner, style]}>
      <Text style={styles.bannerLabel}>Your Monthly EMI</Text>
      <Text style={styles.bannerValue}>{formatInrExact(emi)}</Text>
      <View style={styles.bannerSpark} />
    </Animated.View>
  );
}

function MetricCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  tone: 'lavender' | 'mint' | 'cream';
}) {
  const bg =
    tone === 'lavender' ? toolPalette.lavender : tone === 'mint' ? toolPalette.mint : toolPalette.cream;
  return (
    <View style={[styles.metricCard, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={16} color={toolPalette.tealDark} />
      <Text style={styles.metricValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function PrincipalInterestDonut({
  principalPct,
  interestPct,
  total,
  reduceMotion,
}: {
  principalPct: number;
  interestPct: number;
  total: number;
  reduceMotion: boolean;
}) {
  const size = 128;
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: reduceMotion ? 0 : 700, easing: Easing.out(Easing.cubic) });
  }, [principalPct, interestPct, progress, reduceMotion]);

  const principalLen = (Math.max(0, Math.min(100, principalPct)) / 100) * circumference;
  const interestLen = (Math.max(0, Math.min(100, interestPct)) / 100) * circumference;

  const principalProps = useAnimatedProps(() => ({
    strokeDasharray: `${principalLen * progress.value} ${circumference}`,
  }));
  const interestProps = useAnimatedProps(() => ({
    strokeDasharray: `${interestLen * progress.value} ${circumference}`,
    strokeDashoffset: -principalLen * progress.value,
  }));

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={toolPalette.line}
            strokeWidth={stroke}
            fill="none"
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={toolPalette.teal}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            animatedProps={principalProps}
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={toolPalette.lavenderInk}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            animatedProps={interestProps}
          />
        </G>
      </Svg>
      <View style={styles.donutCenter}>
        <Text style={styles.donutCenterLabel}>Total</Text>
        <Text style={styles.donutCenterValue}>{formatInr(total)}</Text>
      </View>
    </View>
  );
}

function LegendRow({
  color,
  label,
  value,
  pct,
}: {
  color: string;
  label: string;
  value: string;
  pct: number;
}) {
  return (
    <View style={styles.legendRow}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.legendLabel}>{label}</Text>
        <Text style={styles.legendValue}>
          {value} · {pct.toFixed(1)}%
        </Text>
      </View>
    </View>
  );
}

function HistoryCard({
  item,
  onDelete,
  deleting,
}: {
  item: DebtEmiHistoryItem;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <View style={styles.historyCard}>
      <View style={styles.historyIcon}>
        <Ionicons name="home-outline" size={18} color={toolPalette.teal} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.historyTitle}>{item.title}</Text>
        <Text style={styles.historyMeta}>
          {formatInr(item.principal)} · {item.annual_rate_percent}% · {item.tenure_years} yrs
        </Text>
        <Text style={styles.historyEmi}>{formatInrExact(item.emi)} / mo</Text>
        {item.updated_at ? <Text style={styles.historyDate}>{formatStamp(item.updated_at)}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Delete calculation"
        disabled={deleting}
        onPress={onDelete}
        hitSlop={8}
        style={styles.historyMenu}
      >
        <Ionicons name="trash-outline" size={18} color={toolPalette.muted} />
      </Pressable>
    </View>
  );
}

function PrimaryCta({
  label,
  onPress,
  loading,
  icon,
  compact,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  compact?: boolean;
  disabled?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={inactive}
      onPress={onPress}
      style={[styles.primary, compact && styles.primaryCompact, inactive && styles.disabled]}
    >
      {loading ? <ActivityIndicator color={toolPalette.white} /> : null}
      {!loading ? <Text style={styles.primaryText}>{label}</Text> : null}
      {!loading && icon ? <Ionicons name={icon} size={18} color={toolPalette.white} /> : null}
    </PressableScale>
  );
}

function SecondaryCta({
  label,
  onPress,
  loading,
  icon,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={inactive}
      onPress={onPress}
      style={[styles.secondary, inactive && styles.disabled]}
    >
      {loading ? <ActivityIndicator color={toolPalette.teal} /> : null}
      {!loading && icon ? <Ionicons name={icon} size={16} color={toolPalette.teal} /> : null}
      {!loading ? <Text style={styles.secondaryText}>{label}</Text> : null}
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

function ErrorBox({ message }: { message: string }) {
  return (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle" size={18} color={toolPalette.danger} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: 14, paddingBottom: 24 },
  kicker: {
    textAlign: 'center',
    fontFamily: customerFonts.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: toolPalette.teal,
  },
  heroWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 4, marginBottom: 4 },
  heroGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: toolPalette.lavender,
    opacity: 0.55,
  },
  heroImage: { width: 240, height: 200 },
  heroImageCompact: { width: 200, height: 168 },
  heroTitle: {
    textAlign: 'center',
    fontFamily: customerFonts.bold,
    fontSize: 28,
    letterSpacing: -0.6,
    color: toolPalette.navy,
  },
  heroLead: {
    textAlign: 'center',
    fontFamily: customerFonts.semibold,
    fontSize: 16,
    color: toolPalette.tealDark,
    marginTop: -4,
  },
  heroBody: {
    textAlign: 'center',
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: toolPalette.muted,
    paddingHorizontal: 8,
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
    marginTop: -4,
  },
  fieldCard: {
    backgroundColor: toolPalette.white,
    borderRadius: 18,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: toolPalette.line,
    ...shadows.sm,
  },
  fieldHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fieldLabel: { fontFamily: customerFonts.semibold, fontSize: 14, color: toolPalette.navy },
  fieldHint: { fontFamily: customerFonts.medium, fontSize: 12, color: toolPalette.muted },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  prefix: { fontFamily: customerFonts.bold, fontSize: 18, color: toolPalette.teal },
  suffix: { fontFamily: customerFonts.semibold, fontSize: 14, color: toolPalette.muted },
  input: {
    flex: 1,
    fontFamily: customerFonts.semibold,
    fontSize: 20,
    color: toolPalette.navy,
    paddingVertical: 4,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: toolPalette.cream,
    borderWidth: 1,
    borderColor: toolPalette.line,
  },
  chipOn: { backgroundColor: toolPalette.mint, borderColor: toolPalette.teal },
  chipText: { fontFamily: customerFonts.medium, fontSize: 12, color: toolPalette.muted },
  chipTextOn: { fontFamily: customerFonts.bold, color: toolPalette.tealDark },

  infoCard: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: toolPalette.cream,
  },
  infoText: { flex: 1, fontFamily: customerFonts.regular, fontSize: 12.5, lineHeight: 18, color: toolPalette.body },

  banner: {
    borderRadius: 22,
    paddingVertical: 22,
    paddingHorizontal: 18,
    backgroundColor: toolPalette.teal,
    alignItems: 'center',
    overflow: 'hidden',
    ...shadows.md,
  },
  bannerLabel: { fontFamily: customerFonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.85)' },
  bannerValue: { fontFamily: customerFonts.bold, fontSize: 34, color: toolPalette.white, marginTop: 4 },
  bannerSpark: {
    position: 'absolute',
    right: -20,
    top: -20,
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },

  metricRow: { flexDirection: 'row', gap: 8 },
  metricCard: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    gap: 6,
    minHeight: 96,
  },
  metricValue: { fontFamily: customerFonts.bold, fontSize: 13, color: toolPalette.navy },
  metricLabel: { fontFamily: customerFonts.medium, fontSize: 11, color: toolPalette.muted },

  panel: {
    backgroundColor: toolPalette.white,
    borderRadius: 20,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: toolPalette.line,
    ...shadows.sm,
  },
  panelTitle: { fontFamily: customerFonts.bold, fontSize: 16, color: toolPalette.navy },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutCenterLabel: { fontFamily: customerFonts.medium, fontSize: 11, color: toolPalette.muted },
  donutCenterValue: { fontFamily: customerFonts.bold, fontSize: 12, color: toolPalette.navy },
  legend: { flex: 1, gap: 12 },
  legendRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontFamily: customerFonts.semibold, fontSize: 13, color: toolPalette.navy },
  legendValue: { fontFamily: customerFonts.regular, fontSize: 12, color: toolPalette.muted },

  accelCard: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: toolPalette.mint,
    gap: 4,
  },
  accelTitle: { fontFamily: customerFonts.bold, fontSize: 14, color: toolPalette.navy },
  accelBody: { fontFamily: customerFonts.regular, fontSize: 13, color: toolPalette.body },

  actionRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: toolPalette.teal,
    borderRadius: 16,
    paddingVertical: 15,
    ...shadows.sm,
  },
  primaryCompact: { flex: 1, paddingVertical: 14 },
  primaryText: { fontFamily: customerFonts.bold, fontSize: 16, color: toolPalette.white },
  secondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: toolPalette.teal,
    backgroundColor: toolPalette.white,
  },
  secondaryText: { fontFamily: customerFonts.bold, fontSize: 15, color: toolPalette.teal },
  disabled: { opacity: 0.55 },
  linkBtn: { alignItems: 'center', paddingVertical: 8 },
  link: { fontFamily: customerFonts.semibold, fontSize: 14, color: toolPalette.tealDark },

  tabs: {
    flexDirection: 'row',
    backgroundColor: toolPalette.cream,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 11 },
  tabOn: { backgroundColor: toolPalette.teal },
  tabText: { fontFamily: customerFonts.semibold, fontSize: 14, color: toolPalette.muted },
  tabTextOn: { color: toolPalette.white },

  historyCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    backgroundColor: toolPalette.white,
    borderWidth: 1,
    borderColor: toolPalette.line,
    ...shadows.sm,
  },
  historyIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: toolPalette.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyTitle: { fontFamily: customerFonts.semibold, fontSize: 15, color: toolPalette.navy },
  historyMeta: { fontFamily: customerFonts.regular, fontSize: 12, color: toolPalette.muted },
  historyEmi: { fontFamily: customerFonts.bold, fontSize: 15, color: toolPalette.tealDark, marginTop: 2 },
  historyDate: { fontFamily: customerFonts.medium, fontSize: 11, color: toolPalette.muted },
  historyMenu: { padding: 6 },

  blobTeal: {
    position: 'absolute',
    bottom: -40,
    left: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: toolPalette.mint,
    opacity: 0.45,
  },
  blobLavender: {
    position: 'absolute',
    bottom: -20,
    right: -50,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: toolPalette.lavender,
    opacity: 0.5,
  },
  blobSoft: { opacity: 0.28 },

  errorBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FDECEC',
  },
  errorText: { flex: 1, fontFamily: customerFonts.medium, fontSize: 13, color: toolPalette.danger },
  empty: { fontFamily: customerFonts.medium, fontSize: 14, color: toolPalette.muted, textAlign: 'center' },
  stateCard: {
    alignItems: 'center',
    gap: 10,
    padding: 24,
    marginTop: 24,
    borderRadius: 20,
    backgroundColor: toolPalette.cream,
  },
  stateTitle: { fontFamily: customerFonts.bold, fontSize: 17, color: toolPalette.navy },
  stateBody: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: toolPalette.body,
    textAlign: 'center',
    lineHeight: 20,
  },
});

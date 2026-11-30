import { StyleSheet, Text, View } from 'react-native';

import { FadeInView } from '@/components/motion';
import { formatInr } from '@/features/customer/content';
import type { PfmWebsiteSlug } from '@/services/api/pfm';
import { brand, customerFonts, toolPalette } from '@/theme';

type Bar = { label: string; value: number; color: string };

function num(result: Record<string, unknown>, key: string): number {
  const raw = result[key];
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function barsFor(
  slug: PfmWebsiteSlug,
  result: Record<string, unknown>,
  inputs?: Record<string, unknown>,
): { title: string; bars: Bar[] } | null {
  switch (slug) {
    case 'monthly-money-planner': {
      const income =
        (inputs ? num(inputs, 'monthly_income') : 0) ||
        num(result, 'total_outflow') + num(result, 'free_cash');
      return {
        title: 'Income vs outflow',
        bars: [
          { label: 'Income', value: income, color: toolPalette.teal },
          { label: 'Outflow', value: num(result, 'total_outflow'), color: brand.plum },
          { label: 'Free cash', value: Math.max(num(result, 'free_cash'), 0), color: brand.copper },
        ],
      };
    }
    case 'net-worth-calculator':
      return {
        title: 'Assets vs liabilities',
        bars: [
          { label: 'Assets', value: num(result, 'total_assets'), color: toolPalette.teal },
          { label: 'Liabilities', value: num(result, 'total_liabilities'), color: brand.plum },
          { label: 'Net worth', value: Math.max(num(result, 'net_worth'), 0), color: brand.copper },
        ],
      };
    case 'emergency-fund-calculator': {
      const target = num(result, 'target_amount') || num(result, 'target');
      const shortfall = num(result, 'shortfall');
      const saved = Math.max(target - shortfall, 0);
      return {
        title: 'Emergency fund progress',
        bars: [
          { label: 'Target', value: target, color: brand.silver },
          { label: 'Saved', value: saved, color: toolPalette.teal },
        ],
      };
    }
    case 'financial-goal-calculator':
      return {
        title: 'Goal corpus',
        bars: [
          { label: 'Required', value: num(result, 'required_corpus') || num(result, 'target_corpus'), color: brand.plum },
          {
            label: 'Existing',
            value: num(result, 'existing_savings') || num(result, 'current_savings'),
            color: toolPalette.teal,
          },
        ],
      };
    case 'debt-emi-calculator':
      return {
        title: 'Loan breakdown',
        bars: [
          { label: 'Principal', value: num(result, 'financed_principal') || num(result, 'principal'), color: toolPalette.teal },
          { label: 'Interest', value: num(result, 'standard_interest'), color: brand.plum },
        ],
      };
    case 'retirement-calculator':
      return {
        title: 'Retirement picture',
        bars: [
          { label: 'Corpus needed', value: num(result, 'required_corpus') || num(result, 'target_corpus'), color: brand.plum },
          { label: 'Current assets', value: num(result, 'current_assets'), color: toolPalette.teal },
        ],
      };
    case 'inflation-calculator':
      return {
        title: 'Inflation impact',
        bars: [
          { label: 'Today', value: num(result, 'current_amount') || num(result, 'present_value'), color: toolPalette.teal },
          { label: 'Future cost', value: num(result, 'future_value') || num(result, 'future_amount'), color: brand.plum },
        ],
      };
    case 'savings-investment-calculator':
      return {
        title: 'Investment growth',
        bars: [
          {
            label: 'Invested',
            value: num(result, 'total_invested') || num(result, 'total_contribution'),
            color: toolPalette.teal,
          },
          {
            label: 'Maturity',
            value: num(result, 'maturity_amount') || num(result, 'future_value'),
            color: brand.copper,
          },
        ],
      };
    default:
      return null;
  }
}

function ProgressTrack({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.min(Math.max(value / safeMax, 0), 1);
  return (
    <View style={styles.barBlock} accessibilityLabel={`${label} ${formatInr(value)}`}>
      <View style={styles.barHeader}>
        <Text style={styles.barLabel}>{label}</Text>
        <Text style={styles.barValue}>{formatInr(value)}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

/** Charts built only from server result keys (+ inputs where income lives) — no invented projections. */
export function PfmResultVisual({
  websiteSlug,
  result,
  inputs,
}: {
  websiteSlug: PfmWebsiteSlug;
  result: Record<string, unknown>;
  inputs?: Record<string, unknown>;
}) {
  const config = barsFor(websiteSlug, result, inputs);
  if (!config) return null;

  const bars = config.bars.filter((bar) => bar.value > 0 || config.bars.every((b) => b.value <= 0));
  if (bars.length === 0) return null;
  const max = Math.max(...bars.map((bar) => Math.abs(bar.value)), 1);

  return (
    <FadeInView delayMs={80} style={styles.card}>
      <Text style={styles.title}>{config.title}</Text>
      {bars.map((bar) => (
        <ProgressTrack key={bar.label} label={bar.label} value={bar.value} max={max} color={bar.color} />
      ))}
    </FadeInView>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: brand.pearl,
    borderWidth: 1,
    borderColor: brand.divider,
  },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 15,
    color: toolPalette.navy,
  },
  barBlock: { gap: 6 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  barLabel: {
    fontFamily: customerFonts.medium,
    fontSize: 13,
    color: toolPalette.body,
  },
  barValue: {
    fontFamily: customerFonts.bold,
    fontSize: 13,
    color: toolPalette.navy,
  },
  track: {
    height: 10,
    borderRadius: 999,
    backgroundColor: brand.white,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: brand.divider,
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});

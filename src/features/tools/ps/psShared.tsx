import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OfflineBanner } from '@/components/common/OfflineBanner';
import { PrimaryButton, SecondaryButton } from '@/components/brand';
import { formatStamp } from '@/features/customer/myspace/accountData';
import { SignInToSave } from '@/features/customer/myspace/AccountTools';
import { CustomerPage } from '@/features/customer/ui';
import { ToolSkeleton } from '@/features/tools/chrome/ToolSkeleton';
import { ToolStepHeader } from '@/features/tools/chrome/ToolStepHeader';
import { MySpaceRequestError } from '@/services/api/mySpace';
import type { PsHistoryItem, PsOptions } from '@/services/api/psTools';
import { brand, customer, customerFonts, toolPalette } from '@/theme';

export function goBackHome(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/tools');
}

export function PsOptionsGate({
  loading,
  error,
  options,
  onRetry,
  children,
}: {
  loading: boolean;
  error: unknown;
  options: PsOptions | undefined;
  onRetry?: () => void;
  children: (options: PsOptions) => ReactNode;
}) {
  if (loading) {
    return (
      <CustomerPage onBack={goBackHome}>
        <ToolSkeleton rows={4} />
      </CustomerPage>
    );
  }

  if (error || !options) {
    const closed = error instanceof MySpaceRequestError && error.status === 403;
    return (
      <CustomerPage onBack={goBackHome}>
        <StateCard
          title={closed ? 'Not available right now' : 'Could not load this tool'}
          body={
            closed
              ? 'This tool has been paused on YuktiOne. Please check back later.'
              : error instanceof Error
                ? error.message
                : 'Check your connection and try again.'
          }
          action={closed ? 'Back to tools' : 'Try again'}
          onAction={closed ? goBackHome : () => onRetry?.()}
        />
      </CustomerPage>
    );
  }

  if (!options.open) {
    return (
      <CustomerPage onBack={goBackHome}>
        <StateCard
          title="Not available right now"
          body="This tool is temporarily closed on YuktiOne. Please check back later."
          action="Back to tools"
          onAction={goBackHome}
        />
      </CustomerPage>
    );
  }

  return <>{children(options)}</>;
}

export function StateCard({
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
    <View style={psStyles.stateCard}>
      <Text style={psStyles.stateTitle}>{title}</Text>
      <Text style={psStyles.stateBody}>{body}</Text>
      <PrimaryButton label={action} onPress={onAction} />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <OfflineBanner message={message} onRetry={onRetry} />;
}

export function PsHistoryPanel({
  enabled,
  loading,
  error,
  rows,
  onRetry,
  onOpen,
  onDelete,
  onSignIn,
  onBack,
  toolLabel,
}: {
  enabled: boolean;
  loading: boolean;
  error: unknown;
  rows: PsHistoryItem[];
  onRetry: () => void;
  onOpen: (row: PsHistoryItem) => void;
  onDelete: (row: PsHistoryItem) => void;
  onSignIn: () => void;
  onBack: () => void;
  toolLabel: string;
}) {
  if (!enabled) {
    return (
      <View style={psStyles.panel}>
        <ToolStepHeader title="History" body={`Saved ${toolLabel} on your account`} accent={toolPalette.teal} />
        <SignInToSave what={`${toolLabel} history`} />
        <SecondaryButton label="Back" onPress={onBack} compact />
        <Pressable onPress={onSignIn} accessibilityRole="link">
          <Text style={psStyles.signInLink}>Sign in</Text>
        </Pressable>
      </View>
    );
  }

  if (loading) {
    return <ToolSkeleton rows={3} />;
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
      <View style={psStyles.panel}>
        <ToolStepHeader title="History" body={`No saved ${toolLabel} yet`} accent={toolPalette.teal} />
        <Text style={psStyles.empty}>Complete the tool and save to build your history.</Text>
        <SecondaryButton label="Back" onPress={onBack} compact />
      </View>
    );
  }

  return (
    <View style={psStyles.panel}>
      <ToolStepHeader title="History" body="Tap a row to view details" accent={toolPalette.teal} />
      {rows.map((row) => {
        const isStress = Boolean(row.level) || row.tool_key === 'parenting-stress-check';
        const level = (row.level ?? '').trim();
        const levelKey = level.toLowerCase();
        const careAreas = row.care_areas?.filter((label) => label.trim() !== '') ?? [];

        return (
          <View key={row.id} style={psStyles.historyRow}>
            <Pressable style={psStyles.historyMain} onPress={() => onOpen(row)}>
              {isStress ? (
                <View style={psStyles.historyTop}>
                  <View style={psStyles.historyLevelWrap}>
                    <Text
                      style={[
                        psStyles.historyLevel,
                        levelKey === 'moderate' && psStyles.historyLevelModerate,
                      ]}
                    >
                      {level || 'Saved'}
                      {row.score != null ? ` · ${row.score}/100` : ''}
                    </Text>
                  </View>
                  {row.updated_at ? (
                    <Text style={psStyles.historyDateRight}>{formatStamp(row.updated_at)}</Text>
                  ) : null}
                </View>
              ) : (
                <Text style={psStyles.historyTitle}>
                  {row.practice_name?.trim() || row.title?.trim() || row.summary || `Record #${row.id}`}
                </Text>
              )}
              {row.summary ? <Text style={psStyles.historySummary}>{row.summary}</Text> : null}
              {isStress ? (
                <View style={psStyles.historyCare}>
                  <Text style={psStyles.historyCareLabel}>Areas needing more care</Text>
                  {careAreas.length === 0 ? (
                    <Text style={psStyles.historyMeta}>No standout pressure cluster on this check.</Text>
                  ) : (
                    careAreas.map((label) => (
                      <Text key={label} style={psStyles.historyCareChip}>
                        {label}
                      </Text>
                    ))
                  )}
                </View>
              ) : null}
              {row.completion_status || row.duration ? (
                <Text style={psStyles.historyMeta}>
                  {[
                    row.duration ? `${row.duration} min` : null,
                    row.completion_status ? row.completion_status.replace(/_/g, ' ') : null,
                    row.completed_seconds != null && row.target_seconds
                      ? `${row.completed_seconds}s / ${row.target_seconds}s`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
              {!isStress && row.updated_at ? (
                <Text style={psStyles.historyMeta}>{formatStamp(row.updated_at)}</Text>
              ) : null}
            </Pressable>
            <Pressable onPress={() => onDelete(row)} accessibilityLabel="Delete" hitSlop={8}>
              <Ionicons name="trash-outline" size={20} color={toolPalette.danger} />
            </Pressable>
          </View>
        );
      })}
      <SecondaryButton label="Back" onPress={onBack} compact />
    </View>
  );
}

export const psStyles = StyleSheet.create({
  panel: {
    gap: 12,
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: customer.line,
    backgroundColor: brand.white,
  },
  chipOn: {
    borderColor: toolPalette.teal,
    backgroundColor: toolPalette.mint,
  },
  chipText: {
    fontFamily: customerFonts.medium,
    fontSize: 14,
    color: brand.charcoal,
  },
  chipTextOn: {
    color: toolPalette.navy,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: customer.line,
    gap: 8,
  },
  cardTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 17,
    color: toolPalette.navy,
  },
  cardBody: {
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: brand.charcoal,
    lineHeight: 22,
  },
  summary: {
    fontFamily: customerFonts.medium,
    fontSize: 16,
    color: toolPalette.tealDark,
  },
  label: {
    fontFamily: customerFonts.medium,
    fontSize: 14,
    color: brand.charcoal,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  actions: {
    gap: 10,
    marginTop: 8,
  },
  bulletList: {
    gap: 8,
  },
  bullet: {
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: brand.charcoal,
    lineHeight: 22,
  },
  sectionTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 16,
    color: toolPalette.navy,
    marginTop: 8,
  },
  disclaimer: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: customer.muted,
    lineHeight: 18,
    marginTop: 12,
  },
  stateCard: {
    gap: 12,
    padding: 20,
    borderRadius: 16,
    backgroundColor: brand.white,
    borderWidth: 1,
    borderColor: customer.line,
    marginTop: 24,
  },
  stateTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 18,
    color: toolPalette.navy,
  },
  stateBody: {
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: brand.charcoal,
    lineHeight: 22,
  },
  errorBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    flex: 1,
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: toolPalette.danger,
    lineHeight: 20,
  },
  empty: {
    fontFamily: customerFonts.regular,
    fontSize: 15,
    color: customer.muted,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: customer.line,
  },
  historyMain: {
    flex: 1,
    gap: 4,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyLevelWrap: {
    flex: 1,
    minWidth: 0,
  },
  historyLevel: {
    fontFamily: customerFonts.bold,
    fontSize: 16,
    color: toolPalette.navy,
  },
  historyLevelModerate: {
    fontSize: 22,
    color: '#7a4a05',
  },
  historyDateRight: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: customer.muted,
    textAlign: 'right',
  },
  historyCare: {
    gap: 4,
    marginTop: 4,
  },
  historyCareLabel: {
    fontFamily: customerFonts.bold,
    fontSize: 11,
    color: toolPalette.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  historyCareChip: {
    fontFamily: customerFonts.medium,
    fontSize: 13,
    color: '#7a4a05',
  },
  historyTitle: {
    fontFamily: customerFonts.bold,
    fontSize: 16,
    color: toolPalette.navy,
  },
  historySummary: {
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.charcoal,
  },
  historyMeta: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: customer.muted,
  },
  signInLink: {
    fontFamily: customerFonts.medium,
    fontSize: 14,
    color: brand.plum,
    textAlign: 'center',
    marginTop: 8,
  },
});
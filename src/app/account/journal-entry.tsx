import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { formatStamp, useAccountScope, useJournalEntry } from '@/features/customer/myspace/accountData';
import { SpaceEmpty } from '@/features/customer/myspace/SpaceParts';
import { Card } from '@/features/customer/myspace/parts';
import { CustomerPage } from '@/features/customer/ui';
import { MySpaceRequestError } from '@/services/api/mySpace';
import { customerFonts, toolPalette } from '@/theme';

function backToHistory() {
  if (router.canGoBack()) router.back();
  else router.replace({ pathname: '/account/tool-history', params: { kind: 'journal' } });
}

export default function JournalEntryRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const entryId = typeof id === 'string' && /^[1-9]\d*$/.test(id) ? Number(id) : NaN;
  const validId = Number.isSafeInteger(entryId);
  const { enabled } = useAccountScope();
  const entry = useJournalEntry(validId ? entryId : null);
  const missing = !validId || (entry.error instanceof MySpaceRequestError && entry.error.status === 404);

  return (
    <CustomerPage onBack={backToHistory}>
      {missing ? (
        <SpaceEmpty icon="book-outline" title="Entry unavailable"
          body="This journal entry could not be found." actionLabel="Back to history" onAction={backToHistory} />
      ) : !enabled ? (
        <SpaceEmpty icon="lock-closed-outline" title="Entry unavailable"
          body="Connect to your YuktiOne account to open private journal entries." />
      ) : entry.isPending || entry.isFetching ? (
        <ActivityIndicator color={toolPalette.teal} accessibilityLabel="Loading journal entry" />
      ) : entry.isError ? (
        <SpaceEmpty icon="cloud-offline-outline" title="Could not open this entry"
          body="Check your connection and try again." actionLabel="Try again" onAction={() => void entry.refetch()} />
      ) : (
        <View style={styles.entry}>
          <Card>
            <View style={styles.heading}>
              {entry.data.prompt_label ? <Text style={styles.category}>{entry.data.prompt_label}</Text> : null}
              <Text style={styles.title} accessibilityRole="header">{entry.data.title?.trim() || 'Untitled entry'}</Text>
              <Text style={styles.meta}>{formatStamp(entry.data.written_at)}</Text>
            </View>
            <Text selectable style={styles.body}>{entry.data.body}</Text>
          </Card>
        </View>
      )}
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  entry: { width: '100%', maxWidth: 680, alignSelf: 'center' },
  heading: { gap: 4 },
  category: { fontFamily: customerFonts.semibold, fontSize: 13, color: toolPalette.teal },
  title: { fontFamily: customerFonts.bold, fontSize: 22, color: toolPalette.navy },
  meta: { fontFamily: customerFonts.medium, fontSize: 13, color: toolPalette.muted },
  body: { fontFamily: customerFonts.regular, fontSize: 15, lineHeight: 22, color: toolPalette.body },
});

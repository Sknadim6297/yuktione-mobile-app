import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  downloadProfessionalDocument,
  type ApplicationDocument,
} from '@/services/api/professionalRegistration';
import { brand, customerFonts } from '@/theme';

export function ApplicationDocuments({ documents }: { documents: ApplicationDocument[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const present = documents.filter((item) => item.present);

  if (present.length === 0) {
    return <Text style={styles.empty}>No documents are on file yet.</Text>;
  }

  return (
    <View style={styles.wrap}>
      {present.map((item) => {
        const key = item.kind === 'gallery' ? `gallery-${item.index ?? 0}` : item.kind;
        return (
          <Pressable
            key={key}
            style={styles.row}
            onPress={() => {
              setBusy(key);
              setError(null);
              void downloadProfessionalDocument(item)
                .catch((reason: unknown) => {
                  setError(reason instanceof Error ? reason.message : 'Could not open that document.');
                })
                .finally(() => setBusy(null));
            }}
          >
            <View style={styles.copy}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.file}>{item.file_name || 'On file'}</Text>
            </View>
            {busy === key ? <ActivityIndicator color={brand.plum} /> : <Text style={styles.link}>View</Text>}
          </Pressable>
        );
      })}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    backgroundColor: brand.white,
    padding: 12,
  },
  copy: { flex: 1, gap: 2 },
  label: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.ink,
  },
  file: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: brand.grey,
  },
  link: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.plum,
  },
  empty: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    color: brand.grey,
  },
  error: {
    fontFamily: customerFonts.regular,
    fontSize: 12.5,
    color: '#C4314B',
  },
});

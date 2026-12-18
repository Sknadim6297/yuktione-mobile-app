import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Eyebrow } from '@/components/brand';
import { RowSkeletons, SpaceEmpty } from '@/features/customer/myspace/SpaceParts';
import { CustomerPage } from '@/features/customer/ui';
import { fetchLegalDocument } from '@/services/api/profileContent';
import { brand, customerFonts } from '@/theme';

export function LegalDocumentScreen({ kind }: { kind: 'terms' | 'privacy' }) {
  const query = useQuery({
    queryKey: ['v1', 'content', kind],
    queryFn: () => fetchLegalDocument(kind),
  });

  return (
    <CustomerPage onBack={() => router.back()} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      {query.isLoading ? (
        <RowSkeletons count={5} />
      ) : query.isError || !query.data ? (
        <SpaceEmpty
          icon="document-text-outline"
          title="Could not load document"
          body={query.error?.message ?? 'Please try again.'}
          actionLabel="Try again"
          onAction={() => void query.refetch()}
        />
      ) : (
        <View style={styles.stack}>
          <View style={styles.intro}>
            <Eyebrow label="YuktiOne" />
            <Text style={styles.title} accessibilityRole="header">
              {query.data.title}
            </Text>
            <Text style={styles.lead}>{query.data.lead}</Text>
          </View>
          {query.data.sections.map((section, index) => (
            <View key={`${section.heading ?? 'p'}-${index}`} style={styles.section}>
              {section.heading ? <Text style={styles.heading}>{section.heading}</Text> : null}
              {section.paragraphs.map((paragraph) => (
                <Text key={paragraph.slice(0, 24) + String(index)} style={styles.paragraph}>
                  {paragraph}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )}
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  intro: { gap: 6 },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: brand.ink,
  },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },
  section: { gap: 8 },
  heading: { fontFamily: customerFonts.bold, fontSize: 17, color: brand.ink, marginTop: 4 },
  paragraph: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 22, color: brand.ink },
});

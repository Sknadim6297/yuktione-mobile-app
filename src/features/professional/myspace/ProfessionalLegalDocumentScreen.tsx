import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '@/components/common/AppHeader';
import { EmptyState, LoadingSkeleton, Screen } from '@/components/ui';
import { BottomNav } from '@/features/professional/dashboard/BottomNav';
import { goBackProfessional } from '@/features/professional/dashboard/goBack';
import { fetchProfessionalTerms } from '@/services/api/professionalAuth';
import { fetchLegalDocument } from '@/services/api/profileContent';
import { brand, customerFonts } from '@/theme';

type LegalKind = 'terms' | 'privacy' | 'professional-terms';

async function loadDocument(kind: LegalKind) {
  if (kind === 'professional-terms') {
    const result = await fetchProfessionalTerms();
    if (!result.ok) throw new Error(result.error.message ?? 'Could not load this document.');
    return {
      title: result.data.title,
      lead: result.data.lead,
      sections: result.data.sections ?? [],
    };
  }
  return fetchLegalDocument(kind);
}

export function ProfessionalLegalDocumentScreen({ kind }: { kind: LegalKind }) {
  const query = useQuery({
    queryKey: ['professional', 'content', kind],
    queryFn: () => loadDocument(kind),
  });

  return (
    <View style={styles.root}>
      <Screen scroll padded contentStyle={styles.content} edges={['top', 'left', 'right']}>
        <AppHeader
          title={kind === 'privacy' ? 'Privacy Policy' : kind === 'professional-terms' ? 'Professional Terms' : 'Terms of Use'}
          subtitle="YuktiOne"
          showBack
          onBack={() => goBackProfessional('/professional/myspace')}
        />
        {query.isLoading ? <LoadingSkeleton height={180} borderRadius={16} /> : null}
        {query.isError || (!query.isLoading && !query.data) ? (
          <EmptyState
            title="Could not load document"
            description={query.error?.message ?? 'Please try again.'}
            actionLabel="Try again"
            onAction={() => void query.refetch()}
            tone="alert"
          />
        ) : null}
        {query.data ? (
          <View style={styles.stack}>
            <Text style={styles.title}>{query.data.title}</Text>
            {query.data.lead ? <Text style={styles.lead}>{query.data.lead}</Text> : null}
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
        ) : null}
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  content: { gap: 12, paddingBottom: 96 },
  stack: { gap: 16 },
  title: { fontFamily: customerFonts.bold, fontSize: 24, color: brand.ink },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },
  section: { gap: 8 },
  heading: { fontFamily: customerFonts.bold, fontSize: 17, color: brand.ink },
  paragraph: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 22, color: brand.ink },
});

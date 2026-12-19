import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryButton, SecondaryButton } from '@/components/brand';
import { fetchProfessionalTerms } from '@/services/api/professionalAuth';
import { brand, customerFonts } from '@/theme';

export function ProfessionalTermsModal({
  visible,
  onClose,
  onAgree,
}: {
  visible: boolean;
  onClose: () => void;
  onAgree: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('Professional Terms and Conditions');
  const [lead, setLead] = useState('Please scroll to the end of the agreement before accepting.');
  const [sections, setSections] = useState<{ heading: string | null; paragraphs: string[] }[]>([]);
  const [reachedEnd, setReachedEnd] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    setReachedEnd(false);
    const result = await fetchProfessionalTerms();
    setLoading(false);
    if (!result.ok) {
      setError(result.error.message ?? 'Could not load the professional terms.');
      return;
    }
    setTitle(result.data.title);
    setLead(result.data.lead);
    setSections(result.data.sections ?? []);
  };

  useEffect(() => {
    if (visible) void load();
  }, [visible]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 24) {
      setReachedEnd(true);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.lead}>{lead}</Text>
        {loading ? <ActivityIndicator color={brand.plum} style={styles.loader} /> : null}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void load()} accessibilityRole="button">
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !error ? (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            {sections.map((section, index) => (
              <View key={`${section.heading ?? 'section'}-${index}`} style={styles.section}>
                {section.heading ? <Text style={styles.heading}>{section.heading}</Text> : null}
                {section.paragraphs.map((paragraph) => (
                  <Text key={paragraph.slice(0, 32)} style={styles.paragraph}>
                    {paragraph}
                  </Text>
                ))}
              </View>
            ))}
          </ScrollView>
        ) : null}
        <Text style={styles.hint}>
          {reachedEnd
            ? 'You have read the complete terms.'
            : 'Please scroll to the end of the agreement.'}
        </Text>
        <View style={styles.actions}>
          <SecondaryButton label="Close" onPress={onClose} />
          <PrimaryButton label="I Agree" onPress={onAgree} disabled={!reachedEnd || Boolean(error) || loading} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: brand.pearl, paddingHorizontal: 16, gap: 10 },
  title: { fontFamily: customerFonts.bold, fontSize: 22, color: brand.ink },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },
  loader: { marginTop: 24 },
  errorBox: { gap: 8, paddingVertical: 16 },
  errorText: { fontFamily: customerFonts.medium, fontSize: 14, color: '#C4314B' },
  retry: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.plum },
  scroll: { flex: 1, backgroundColor: brand.white, borderRadius: 12 },
  scrollContent: { padding: 14, gap: 14 },
  section: { gap: 8 },
  heading: { fontFamily: customerFonts.semibold, fontSize: 15, color: brand.ink },
  paragraph: { fontFamily: customerFonts.regular, fontSize: 13.5, lineHeight: 20, color: '#3E3E4A' },
  hint: { fontFamily: customerFonts.medium, fontSize: 12.5, color: brand.grey },
  actions: { gap: 8 },
});

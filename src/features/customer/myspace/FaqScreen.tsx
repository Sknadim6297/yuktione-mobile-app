import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Eyebrow } from '@/components/brand';
import { RowSkeletons, SpaceEmpty } from '@/features/customer/myspace/SpaceParts';
import { CustomerPage } from '@/features/customer/ui';
import { fetchFaq, type FaqItem } from '@/services/api/profileContent';
import { brand, customerFonts } from '@/theme';

export function FaqScreen() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);

  const query = useQuery({
    queryKey: ['v1', 'content', 'faq', search, category],
    queryFn: () => fetchFaq({ search: search.trim() || undefined, category: category ?? undefined }),
  });

  const categories = query.data?.categories ?? [];
  const items = query.data?.items ?? [];
  const grouped = useMemo(() => {
    const map = new Map<string, FaqItem[]>();
    for (const item of items) {
      const key = item.category || 'General';
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [items]);

  return (
    <CustomerPage onBack={() => router.back()} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <View style={styles.intro}>
        <Eyebrow label="Help" />
        <Text style={styles.title} accessibilityRole="header">
          FAQ
        </Text>
        <Text style={styles.lead}>Answers from the same FAQ content published on YuktiOne.</Text>
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search questions"
        placeholderTextColor={brand.grey}
        style={styles.search}
        accessibilityLabel="Search FAQ"
      />

      {categories.length > 0 ? (
        <View style={styles.chips}>
          <Chip label="All" active={!category} onPress={() => setCategory(null)} />
          {categories.map((item) => (
            <Chip key={item} label={item} active={category === item} onPress={() => setCategory(item)} />
          ))}
        </View>
      ) : null}

      {query.isLoading ? (
        <RowSkeletons count={4} />
      ) : query.isError ? (
        <SpaceEmpty
          icon="cloud-offline-outline"
          title="Could not load FAQ"
          body={query.error.message}
          actionLabel="Try again"
          onAction={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <SpaceEmpty icon="help-circle-outline" title="No matching questions" body="Try another search or category." />
      ) : (
        <View style={styles.stack}>
          {grouped.map(([group, rows]) => (
            <View key={group} style={styles.group}>
              <Text style={styles.groupTitle}>{group}</Text>
              {rows.map((item) => {
                const open = openId === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() => setOpenId(open ? null : item.id)}
                    style={styles.card}
                  >
                    <Text style={styles.question}>{item.question}</Text>
                    {open ? <Text style={styles.answer}>{item.answer}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </CustomerPage>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.chip, active && styles.chipOn]}
    >
      <Text style={[styles.chipText, active && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 6 },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    color: brand.ink,
  },
  lead: { fontFamily: customerFonts.regular, fontSize: 14, lineHeight: 20, color: brand.grey },
  search: {
    borderWidth: 1,
    borderColor: brand.silver,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: customerFonts.regular,
    fontSize: 14,
    color: brand.ink,
    backgroundColor: brand.white,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brand.silver,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: brand.white,
  },
  chipOn: { backgroundColor: brand.plumSoft, borderColor: brand.plum },
  chipText: { fontFamily: customerFonts.semibold, fontSize: 12, color: brand.ink },
  chipTextOn: { color: brand.plum },
  stack: { gap: 14 },
  group: { gap: 8 },
  groupTitle: { fontFamily: customerFonts.bold, fontSize: 15, color: brand.ink },
  card: {
    backgroundColor: brand.white,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.silver,
    padding: 14,
    gap: 8,
  },
  question: { fontFamily: customerFonts.semibold, fontSize: 14, color: brand.ink },
  answer: { fontFamily: customerFonts.regular, fontSize: 13, lineHeight: 20, color: brand.grey },
});

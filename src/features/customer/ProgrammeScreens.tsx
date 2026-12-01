import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  PROGRAMMES,
  formatInr,
  programmeById,
  type Programme,
} from '@/features/customer/content';
import {
  ProgrammeEventCard,
  ProgrammeEventSkeleton,
  ProgrammeStateCard,
  programmeCardWidth,
  programmeGridColumns,
} from '@/features/customer/programmes/ProgrammeEventCard';
import { customerActions, useCustomerState } from '@/features/customer/store';
import {
  ChipRow,
  CustomerPage,
  Heading,
  IconButton,
  SearchField,
  SectionTitle,
  Subtitle,
  TealButton,
} from '@/features/customer/ui';
import { isApiConfigured } from '@/constants/config';
import { FRONTEND_ONLY } from '@/constants/frontendOnly';
import { fetchProgrammeEvents } from '@/services/api/catalog';
import { BrandGradient } from '@/components/brand';
import { brand, customer, customerFonts } from '@/theme';

function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function ProgrammeRow({ programme, saved }: { programme: Programme; saved: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={programme.title}
      onPress={() => router.push({ pathname: '/programmes/[id]', params: { id: programme.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Image source={programme.image} style={styles.thumb} />
      <View style={styles.rowBody}>
        <Text style={styles.title} numberOfLines={2}>
          {programme.title}
        </Text>
        <Text style={styles.body} numberOfLines={2}>
          {programme.summary}
        </Text>
        <Text style={styles.meta}>
          {programme.days} days · {programme.level}
        </Text>
      </View>
      <View style={styles.side}>
        <Ionicons name={saved ? 'heart' : 'heart-outline'} size={18} color={brand.plum} />
        <Text style={styles.price}>{formatInr(programme.price)}</Text>
      </View>
    </Pressable>
  );
}

export function ProgrammesScreen() {
  const state = useCustomerState();
  const { width } = useWindowDimensions();
  const contentWidth = Math.max(width - 32, 280);
  const columns = programmeGridColumns(contentWidth);
  const cardWidth = programmeCardWidth(contentWidth, columns);
  const today = useMemo(() => startOfToday(), []);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'mindfulness' | 'career' | 'relationships' | 'lifestyle'>('all');
  const [sort, setSort] = useState<'popular' | 'price' | 'days'>('popular');
  const liveEnabled = !FRONTEND_ONLY && isApiConfigured();

  const eventsQuery = useQuery({
    queryKey: ['v1', 'programme-events'],
    queryFn: async () => {
      const result = await fetchProgrammeEvents();
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    enabled: liveEnabled,
  });

  const events = (eventsQuery.data?.events ?? []).filter((event) => {
    if (!query.trim()) return true;
    const haystack = `${event.heading} ${event.mini_heading} ${event.short_description}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });

  const items = PROGRAMMES.filter((programme) => {
    const text = `${programme.title} ${programme.summary}`.toLowerCase().includes(query.trim().toLowerCase());
    const category = filter === 'all' || programme.category === filter;
    return text && category;
  }).sort((a, b) => {
    if (sort === 'price') return a.price - b.price;
    if (sort === 'days') return a.days - b.days;
    return Number(b.popular) - Number(a.popular);
  });
  const featured = items.find((item) => item.popular) ?? items[0];

  return (
    <CustomerPage
      nav="programmes"
      active="programmes"
      onBack={() => router.back()}
      right={
        <>
          <IconButton icon="heart-outline" label="Saved programmes" onPress={() => router.push('/(tabs)/my-space')} />
          <IconButton icon="notifications-outline" label="Notifications" onPress={() => router.push('/notifications')} />
        </>
      }
    >
      <View style={styles.intro}>
        <Heading>Programmes & events</Heading>
        <Subtitle>Workshops and structured programmes published on YuktiOne</Subtitle>
      </View>

      <SearchField value={query} onChangeText={setQuery} placeholder="Search programmes" />

      <SectionTitle title="From YuktiOne" />
      {!liveEnabled ? (
        <ProgrammeStateCard
          icon="cloud-offline-outline"
          title="Connect to load programmes"
          body="Link the app to the YuktiOne server to browse live workshops and events."
        />
      ) : eventsQuery.isLoading ? (
        <View style={[styles.grid, columns > 1 && styles.gridWrap]}>
          {Array.from({ length: Math.min(columns * 2, 4) }, (_, index) => (
            <ProgrammeEventSkeleton key={index} width={cardWidth} />
          ))}
        </View>
      ) : eventsQuery.isError ? (
        <ProgrammeStateCard
          icon="alert-circle-outline"
          title="Couldn't load programmes"
          body="Check your connection and try again."
          action="Try again"
          onAction={() => void eventsQuery.refetch()}
        />
      ) : events.length === 0 ? (
        <ProgrammeStateCard
          icon="calendar-outline"
          title="No programmes published yet"
          body="Approved website events will appear here when they are ready."
        />
      ) : (
        <View style={[styles.grid, columns > 1 && styles.gridWrap]}>
          {events.map((event) => (
            <ProgrammeEventCard key={event.id} event={event} width={cardWidth} today={today} />
          ))}
        </View>
      )}

      <View style={styles.comingSoon}>
        <View style={styles.comingSoonIcon}>
          <Ionicons name="time-outline" size={18} color={brand.plum} />
        </View>
        <View style={styles.comingSoonCopy}>
          <Text style={styles.comingSoonTitle}>Enrolment coming soon</Text>
          <Text style={styles.comingSoonBody}>
            Day-based programme enrolment is not available in the database yet. Browse live events above.
          </Text>
        </View>
      </View>

      <ChipRow
        options={[
          { id: 'all', label: 'All', icon: 'grid-outline' },
          { id: 'mindfulness', label: 'Mindfulness', icon: 'flower-outline' },
          { id: 'career', label: 'Career', icon: 'briefcase-outline' },
          { id: 'relationships', label: 'Relationships', icon: 'heart-outline' },
          { id: 'lifestyle', label: 'Lifestyle', icon: 'leaf-outline' },
        ]}
        value={filter}
        onChange={setFilter}
      />

      <Text style={styles.localNote}>On-device preview catalogue. Not website enrolment data.</Text>

      {featured ? (
        <>
          <SectionTitle title="Featured preview" action="See all" onAction={() => setFilter('all')} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={featured.title}
            onPress={() => router.push({ pathname: '/programmes/[id]', params: { id: featured.id } })}
            style={({ pressed }) => [styles.heroWrap, pressed && styles.pressed]}
          >
            <Image source={featured.image} style={styles.hero} />
            <BrandGradient
              colors={['rgba(90, 9, 50, 0.08)', 'rgba(90, 9, 50, 0.88)']}
              angle={180}
              style={styles.heroScrim}
            />
            <View style={styles.heroCopy}>
              {featured.popular ? <Text style={styles.badge}>Popular preview</Text> : null}
              <Text style={styles.heroTitle}>{featured.title}</Text>
              <Text style={styles.heroBody} numberOfLines={2}>
                {featured.summary}
              </Text>
              <Text style={styles.heroMeta}>
                {featured.days} days · {featured.level}
              </Text>
            </View>
          </Pressable>
        </>
      ) : null}

      <SectionTitle
        title={`Preview programmes (${items.length})`}
        action={`Sort: ${sort}`}
        onAction={() => setSort(sort === 'popular' ? 'price' : sort === 'price' ? 'days' : 'popular')}
      />
      <View style={styles.list}>
        {items.map((programme) => (
          <ProgrammeRow
            key={programme.id}
            programme={programme}
            saved={state.savedProgrammeIds.includes(programme.id)}
          />
        ))}
      </View>
      {items.length === 0 ? <Text style={styles.meta}>No preview programmes match that search.</Text> : null}
    </CustomerPage>
  );
}

export function ProgrammeDetailScreen({ id }: { id: string }) {
  const programme = programmeById(id);
  const state = useCustomerState();
  const [tab, setTab] = useState<'overview' | 'plan' | 'includes' | 'reviews'>('overview');
  if (!programme) {
    return (
      <CustomerPage onBack={() => router.back()}>
        <Heading>Programme</Heading>
        <Subtitle>Not found</Subtitle>
      </CustomerPage>
    );
  }
  const saved = state.savedProgrammeIds.includes(programme.id);
  const enrolled = state.enrollments.some((item) => item.programmeId === programme.id);
  const savePercent = Math.round((1 - programme.price / programme.compareAt) * 100);
  return (
    <CustomerPage
      onBack={() => router.back()}
      right={
        <>
          <IconButton
            icon={saved ? 'heart' : 'heart-outline'}
            label="Save programme"
            onPress={() => customerActions.toggleSavedProgramme(programme.id)}
          />
          <IconButton
            icon="notifications-outline"
            label="Reminders"
            onPress={() => Alert.alert('Reminders', 'Programme reminders need the notification API.')}
          />
        </>
      }
      footer={
        <View style={styles.buyRow}>
          <View>
            <Text style={styles.price}>{formatInr(programme.price)}</Text>
            <Text style={styles.compare}>
              {formatInr(programme.compareAt)} · Save {savePercent}%
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <TealButton
              label={enrolled ? 'Continue' : 'Enroll Now'}
              icon="cart-outline"
              onPress={() => {
                customerActions.enroll(programme.id);
                router.push({ pathname: '/programmes/[id]/learn', params: { id: programme.id } });
              }}
            />
          </View>
        </View>
      }
    >
      <Image source={programme.image} style={styles.detailHero} />
      {programme.popular ? <Text style={styles.badge}>Popular preview</Text> : null}
      <Heading>{programme.title}</Heading>
      <Subtitle>{programme.summary}</Subtitle>
      <Text style={styles.meta}>
        {programme.days} days · {programme.level} · {programme.enrolledLabel}
      </Text>
      <ChipRow
        options={[
          { id: 'overview', label: 'Overview' },
          { id: 'plan', label: 'Daily Plan' },
          { id: 'includes', label: "What You'll Get" },
          { id: 'reviews', label: 'Reviews' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'overview' ? (
        <>
          <Text style={styles.section}>About this programme</Text>
          <Text style={styles.body}>
            {programme.summary} A short, guided journey you can do in a few minutes a day.
          </Text>
          <View style={styles.outcomes}>
            {programme.outcomes.map((item) => (
              <View key={item.label} style={styles.outcome}>
                <Ionicons name={item.icon} size={18} color={brand.plum} />
                <Text style={styles.outcomeText}>{item.label}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.section}>Programme details</Text>
          <View style={styles.detailMeta}>
            <Text style={styles.meta}>Duration {programme.days} days</Text>
            <Text style={styles.meta}>Level {programme.level}</Text>
            <Text style={styles.meta}>Daily time 10–15 mins</Text>
            <Text style={styles.meta}>Format Self-paced</Text>
          </View>
        </>
      ) : null}
      {tab === 'plan' || tab === 'overview' ? (
        <>
          <SectionTitle
            title={`Daily plan (${programme.plan.length} shown)`}
            action="View full plan"
            onAction={() => setTab('plan')}
          />
          <View style={styles.plan}>
            {programme.plan.slice(0, tab === 'plan' ? programme.plan.length : 7).map((day) => (
              <View key={day.day} style={styles.day}>
                <Ionicons name={day.icon} size={16} color={brand.plum} />
                <Text style={styles.dayLabel}>Day {day.day}</Text>
                <Text style={styles.dayTitle}>{day.title}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {tab === 'includes' || tab === 'overview' ? (
        <>
          <Text style={styles.section}>What you&apos;ll get</Text>
          {programme.includes.map((item) => (
            <View key={item} style={styles.includeRow}>
              <Ionicons name="checkmark-circle" size={16} color={brand.plum} />
              <Text style={styles.body}>{item}</Text>
            </View>
          ))}
          <Text style={styles.meta}>
            Enrollment on this device does not collect the listed price. Payment is still not connected.
          </Text>
        </>
      ) : null}
      {tab === 'reviews' ? (
        <Text style={styles.body}>
          Written programme reviews are not in the catalog yet. Expert reviews live on expert profiles.
        </Text>
      ) : null}
    </CustomerPage>
  );
}

export function ProgrammeLearnScreen({ id }: { id: string }) {
  const programme = programmeById(id);
  const state = useCustomerState();
  const enrollment = state.enrollments.find((item) => item.programmeId === id);
  const [tab, setTab] = useState<'content' | 'progress' | 'resources' | 'community'>('content');
  if (!programme) {
    return (
      <CustomerPage onBack={() => router.back()}>
        <Heading>Programme</Heading>
        <Subtitle>Not found</Subtitle>
      </CustomerPage>
    );
  }
  const completed = enrollment?.completedDays ?? [];
  const percent = Math.round((completed.length / Math.max(programme.plan.length, 1)) * 100);
  const nextDay = programme.plan.find((day) => !completed.includes(day.day))?.day;
  return (
    <CustomerPage
      onBack={() => router.back()}
      right={
        <>
          <IconButton
            icon="bookmark-outline"
            label="Save"
            onPress={() => customerActions.toggleSavedProgramme(programme.id)}
          />
          <IconButton
            icon="share-social-outline"
            label="Share"
            onPress={() => Alert.alert(programme.title, 'Share the programme once a public link exists.')}
          />
        </>
      }
    >
      <Image source={programme.image} style={styles.detailHero} />
      <Text style={styles.badge}>{enrollment ? 'Enrolled on this device' : 'Preview'}</Text>
      <Heading>{programme.title}</Heading>
      <Subtitle>{programme.summary}</Subtitle>
      <Text style={styles.meta}>
        {programme.days} days · {programme.level} · 10–15 mins/day
      </Text>
      {enrollment?.payment === 'not_collected' ? (
        <Text style={styles.meta}>
          Payment was not collected. Progress below is stored only on this device.
        </Text>
      ) : null}
      <ChipRow
        options={[
          { id: 'content', label: 'Content', icon: 'list-outline' },
          { id: 'progress', label: 'Progress', icon: 'stats-chart-outline' },
          { id: 'resources', label: 'Resources', icon: 'folder-outline' },
          { id: 'community', label: 'Community', icon: 'people-outline' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'content' ? (
        <>
          <SectionTitle title="Programme content" action={`${percent}% complete`} />
          {programme.plan.map((day) => {
            const done = completed.includes(day.day);
            const locked = nextDay !== undefined && day.day > nextDay;
            return (
              <View key={day.day} style={[styles.lesson, done && styles.lessonDone]}>
                <Image source={programme.image} style={styles.lessonArt} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.meta}>Day {day.day}</Text>
                  <Text style={styles.title}>{day.title}</Text>
                  <Text style={styles.body}>{day.summary}</Text>
                  <Text style={styles.meta}>
                    {day.minutes} mins · {day.format}
                  </Text>
                </View>
                {locked ? (
                  <Ionicons name="lock-closed-outline" size={18} color={customer.muted} />
                ) : (
                  <Pressable
                    style={styles.start}
                    onPress={() => {
                      if (!enrollment) customerActions.enroll(programme.id);
                      customerActions.completeDay(programme.id, day.day);
                      Alert.alert(
                        day.title,
                        'Marked complete on this device. Audio streaming is not connected yet.',
                      );
                    }}
                  >
                    <Text style={styles.startText}>{done ? 'Done' : 'Start'}</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          <View style={styles.certificate}>
            <Text style={styles.title}>Complete the programme</Text>
            <Text style={styles.body}>
              Finish every day to get a completion note on this device. A certificate file is not issued
              until the programme API exists.
            </Text>
          </View>
        </>
      ) : null}
      {tab === 'progress' ? (
        <Text style={styles.body}>
          {completed.length} of {programme.plan.length} days complete ({percent}%).
        </Text>
      ) : null}
      {tab === 'resources' ? (
        <Text style={styles.body}>
          The downloadable tracker PDF is listed in the programme, but the file host is not connected.
        </Text>
      ) : null}
      {tab === 'community' ? (
        <Text style={styles.body}>Community discussion is not available in this build.</Text>
      ) : null}
    </CustomerPage>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 4, marginBottom: 4 },
  grid: { gap: 12 },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: customer.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: customer.line,
    padding: 12,
    alignItems: 'center',
  },
  rowBody: { flex: 1, gap: 4, minWidth: 0 },
  thumb: { width: 72, height: 72, borderRadius: 12, backgroundColor: brand.plumSoft },
  title: { fontFamily: customerFonts.semibold, fontSize: 15, color: customer.ink, letterSpacing: -0.1 },
  body: { fontFamily: customerFonts.regular, fontSize: 13, color: customer.body, lineHeight: 18 },
  meta: { fontFamily: customerFonts.regular, fontSize: 12, color: customer.muted },
  side: { alignItems: 'flex-end', gap: 8 },
  price: { fontFamily: customerFonts.semibold, color: brand.plum, fontSize: 15, fontVariant: ['tabular-nums'] },
  heroWrap: { borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: customer.line },
  hero: { width: '100%', height: 188, backgroundColor: brand.plumSoft },
  detailHero: { width: '100%', height: 188, borderRadius: 16, backgroundColor: brand.plumSoft },
  heroScrim: { position: 'absolute', top: 0, left: 0, right: 0, height: 188 },
  heroCopy: { position: 'absolute', left: 16, right: 16, bottom: 16, gap: 4 },
  heroTitle: { fontFamily: customerFonts.semibold, fontSize: 20, color: customer.white, letterSpacing: -0.3 },
  heroBody: { fontFamily: customerFonts.regular, fontSize: 13, color: customer.white, lineHeight: 18 },
  heroMeta: { fontFamily: customerFonts.medium, fontSize: 12, color: brand.lilac },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: brand.plumSoft,
    color: brand.plum,
    fontFamily: customerFonts.medium,
    fontSize: 11,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 4,
  },
  section: { fontFamily: customerFonts.semibold, fontSize: 17, color: customer.ink, letterSpacing: -0.2 },
  outcomes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  outcome: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: brand.plumSoft,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  outcomeText: { fontFamily: customerFonts.medium, color: customer.ink, fontSize: 13 },
  detailMeta: { gap: 6 },
  plan: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  day: {
    width: '30%',
    flexGrow: 1,
    backgroundColor: customer.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: customer.line,
    padding: 10,
    gap: 4,
  },
  dayLabel: { fontFamily: customerFonts.medium, fontSize: 11, color: brand.plum },
  dayTitle: { fontFamily: customerFonts.semibold, fontSize: 12, color: customer.ink },
  includeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  compare: { fontFamily: customerFonts.regular, color: customer.muted, fontSize: 12 },
  buyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lesson: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: customer.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: customer.line,
    padding: 10,
  },
  lessonDone: { borderColor: brand.plumSoftDeep, backgroundColor: brand.pearl },
  lessonArt: { width: 64, height: 64, borderRadius: 12, backgroundColor: brand.plumSoft },
  start: {
    backgroundColor: brand.plum,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  startText: { color: customer.white, fontFamily: customerFonts.semibold, fontSize: 12 },
  certificate: {
    backgroundColor: brand.plumSoft,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  comingSoon: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: customer.line,
    backgroundColor: brand.pearl,
  },
  comingSoonIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.plumSoft,
  },
  comingSoonCopy: { flex: 1, gap: 4 },
  comingSoonTitle: { fontFamily: customerFonts.semibold, fontSize: 14, color: customer.ink },
  comingSoonBody: { fontFamily: customerFonts.regular, fontSize: 12.5, lineHeight: 18, color: customer.muted },
  localNote: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    color: customer.muted,
    marginBottom: 4,
  },
  pressed: { opacity: 0.9 },
});

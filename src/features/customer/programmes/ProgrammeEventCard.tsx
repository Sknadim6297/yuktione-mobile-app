import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatInr } from '@/features/customer/content';
import { PressCard, RemoteImage } from '@/features/customer/home/media';
import type { ApiProgrammeEvent } from '@/services/api/catalog';
import { resolveImageUrl } from '@/services/media/imageUrl';
import { brand, customer, customerFonts } from '@/theme';

function parseEventDate(raw: string): Date | null {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function programmeRailWidth(contentWidth: number): number {
  if (contentWidth >= 720) return 280;
  if (contentWidth >= 480) return 252;
  return Math.round(Math.min(contentWidth * 0.78, 268));
}

export function programmeGridColumns(contentWidth: number): number {
  if (contentWidth >= 840) return 3;
  if (contentWidth >= 560) return 2;
  return 1;
}

export function programmeCardWidth(contentWidth: number, columns = programmeGridColumns(contentWidth)): number {
  const gap = 12;
  return Math.floor((contentWidth - gap * (columns - 1)) / columns);
}

type Variant = 'rail' | 'grid';

export const ProgrammeEventCard = memo(function ProgrammeEventCard({
  event,
  width,
  today,
  variant = 'grid',
}: {
  event: ApiProgrammeEvent;
  width: number;
  today: Date;
  variant?: Variant;
}) {
  const date = useMemo(() => parseEventDate(event.date), [event.date]);
  const ended = date ? date < today : false;
  const imageHeight = variant === 'rail' ? Math.round(width * 0.58) : Math.round(width * 0.52);
  const meta = [event.mini_heading, event.professional?.name].filter(Boolean).join(' · ');
  const description = (event.short_description ?? '').trim();
  const fee =
    event.starting_fees != null && event.starting_fees > 0 ? `From ${formatInr(event.starting_fees)}` : null;

  return (
    <PressCard
      onPress={() => router.push('/programmes')}
      label={`${event.heading}${date ? `, ${date.toDateString()}` : ''}${ended ? ', ended' : ''}`}
      hint="Opens programmes and events"
      style={[styles.card, { width }]}
    >
      <RemoteImage
        uri={resolveImageUrl(event.card_image_url)}
        background={brand.plumSoft}
        style={[styles.image, { height: imageHeight }]}
      >
        {date ? (
          <View style={styles.dateBadge} accessibilityElementsHidden>
            <Text style={styles.dateDay}>{date.getDate()}</Text>
            <Text style={styles.dateMonth}>{date.toLocaleDateString('en-IN', { month: 'short' })}</Text>
          </View>
        ) : (
          <View style={styles.dateBadge} accessibilityElementsHidden>
            <Ionicons name="calendar-outline" size={16} color={brand.plum} />
          </View>
        )}
        {ended ? (
          <View style={styles.endedBadge}>
            <Text style={styles.endedText}>Ended</Text>
          </View>
        ) : null}
      </RemoteImage>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {event.heading}
        </Text>
        {description ? (
          <Text style={styles.description} numberOfLines={2}>
            {description}
          </Text>
        ) : null}
        {meta ? (
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        <View style={styles.foot}>
          {fee ? <Text style={styles.fee}>{fee}</Text> : <Text style={styles.meta}>Open details</Text>}
          <View style={styles.cta}>
            <Text style={styles.ctaText}>View</Text>
            <Ionicons name="arrow-forward" size={13} color={brand.plum} />
          </View>
        </View>
      </View>
    </PressCard>
  );
});

export function ProgrammeEventSkeleton({ width, height = 220 }: { width: number; height?: number }) {
  return <View style={[styles.skeleton, { width, height }]} accessibilityLabel="Loading programme" />;
}

export function ProgrammeStateCard({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.state}>
      <View style={styles.stateIcon}>
        <Ionicons name={icon} size={22} color={brand.plum} />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      <Text style={styles.stateBody}>{body}</Text>
      {action && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          onPress={onAction}
          style={({ pressed }) => [styles.stateAction, pressed && styles.pressed]}
        >
          <Text style={styles.stateActionText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: customer.line,
    backgroundColor: customer.white,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    backgroundColor: brand.plumSoft,
  },
  dateBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    minWidth: 44,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: brand.white,
    alignItems: 'center',
    gap: 1,
  },
  dateDay: {
    fontFamily: customerFonts.semibold,
    fontSize: 16,
    lineHeight: 18,
    color: brand.plum,
    fontVariant: ['tabular-nums'],
  },
  dateMonth: {
    fontFamily: customerFonts.medium,
    fontSize: 10,
    lineHeight: 12,
    color: customer.ink,
    letterSpacing: 0.2,
  },
  endedBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(26, 26, 34, 0.72)',
  },
  endedText: {
    fontFamily: customerFonts.medium,
    fontSize: 11,
    color: brand.white,
  },
  body: {
    padding: 14,
    gap: 6,
    minHeight: 112,
  },
  title: {
    fontFamily: customerFonts.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: customer.ink,
    letterSpacing: -0.2,
  },
  description: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: customer.body,
  },
  meta: {
    fontFamily: customerFonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: customer.muted,
  },
  foot: {
    marginTop: 'auto',
    paddingTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fee: {
    flexShrink: 1,
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.plum,
    fontVariant: ['tabular-nums'],
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ctaText: {
    fontFamily: customerFonts.semibold,
    fontSize: 12.5,
    color: brand.plum,
  },
  skeleton: {
    borderRadius: 16,
    backgroundColor: brand.plumSoft,
    borderWidth: 1,
    borderColor: customer.line,
  },
  state: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: customer.line,
    backgroundColor: customer.white,
  },
  stateIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.plumSoft,
    marginBottom: 4,
  },
  stateTitle: {
    fontFamily: customerFonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: customer.ink,
    textAlign: 'center',
  },
  stateBody: {
    fontFamily: customerFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: customer.muted,
    textAlign: 'center',
    maxWidth: 320,
  },
  stateAction: {
    marginTop: 8,
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.plum,
  },
  stateActionText: {
    fontFamily: customerFonts.semibold,
    fontSize: 13,
    color: brand.white,
  },
  pressed: { opacity: 0.86 },
});

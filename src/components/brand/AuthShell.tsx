import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandBackground } from '@/components/brand/BrandBackground';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { brand, customerFonts } from '@/theme';

/** Below this window height the band drops its bullet points and the card tightens up. */
const COMPACT_HEIGHT = 700;

function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setVisible(true));
    const hide = Keyboard.addListener(hideEvent, () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/**
 * Website auth layout: photo band under a plum wash, then a quiet white card.
 * Short forms stay pinned; long forms and open keyboards still scroll.
 */
export function AuthShell({
  headline,
  accent,
  points,
  badge,
  title,
  lead,
  onBack,
  children,
  footer,
}: {
  headline?: string;
  accent?: string;
  points?: string[];
  badge?: string;
  title: string;
  lead?: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const keyboardVisible = useKeyboardVisible();
  const cardWidth = Math.min(width - 32, 440);
  const compact = height < COMPACT_HEIGHT;
  const hasCopy = Boolean(headline);
  const showPoints = Boolean(points?.length) && !compact && !keyboardVisible;

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { minHeight: height }]}
      >
        <BrandBackground
          variant="photo"
          style={[
            styles.band,
            hasCopy ? styles.bandGrow : styles.bandSlim,
            { paddingTop: Math.max(insets.top, 12) + 4 },
          ]}
        >
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onBack}
              hitSlop={8}
              style={styles.back}
            >
              <Ionicons name="chevron-back" size={22} color={brand.white} />
            </Pressable>
          ) : (
            <View style={styles.backSpacer} />
          )}
          {keyboardVisible || !hasCopy ? null : (
            <View style={styles.copy}>
              <Text style={[styles.headline, compact && styles.headlineCompact]} accessibilityRole="header">
                {headline}
                {accent ? (
                  <>
                    {' '}
                    <Text style={styles.headlineAccent}>{accent}</Text>
                  </>
                ) : null}
              </Text>
              {showPoints ? (
                <View style={styles.points}>
                  {points!.map((point) => (
                    <View key={point} style={styles.point}>
                      <View style={styles.pointIcon}>
                        <Ionicons name="checkmark" size={12} color={brand.white} />
                      </View>
                      <Text style={styles.pointText}>{point}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          )}
        </BrandBackground>

        <View style={[styles.card, compact && styles.cardCompact, { width: cardWidth }]}>
          <View style={[styles.logo, compact && styles.logoCompact]}>
            <BrandLogo width={compact ? 124 : 148} />
          </View>
          {badge && !compact ? <Text style={styles.badge}>{badge}</Text> : null}
          <Text style={[styles.title, compact && styles.titleCompact]} accessibilityRole="header">
            {title}
          </Text>
          {lead ? <Text style={styles.lead}>{lead}</Text> : null}
          <View style={[styles.body, compact && styles.bodyCompact]}>{children}</View>
        </View>

        <View style={[styles.footer, { width: cardWidth, paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          {footer}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: brand.pearl },
  scroll: { flexGrow: 1, alignItems: 'center' },
  band: {
    width: '100%',
    minHeight: 80,
    paddingHorizontal: 20,
    paddingBottom: 48,
    gap: 12,
    justifyContent: 'space-between',
  },
  bandGrow: { flexGrow: 1, minHeight: 108 },
  bandSlim: { minHeight: 0, paddingBottom: 44, gap: 0 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backSpacer: { height: 4 },
  copy: { gap: 12 },
  headline: {
    fontFamily: customerFonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: brand.white,
    maxWidth: 360,
  },
  headlineCompact: { fontSize: 20, lineHeight: 26 },
  headlineAccent: {
    color: brand.white,
    textDecorationLine: 'underline',
    textDecorationColor: brand.underline,
    textDecorationStyle: 'solid',
  },
  points: { gap: 8 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pointIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointText: { fontFamily: customerFonts.medium, fontSize: 13.5, color: brand.white },
  card: {
    marginTop: -28,
    backgroundColor: brand.white,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
    shadowColor: '#1E1428',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: Platform.OS === 'android' ? 2 : 0,
  },
  cardCompact: { paddingTop: 16, paddingBottom: 16 },
  logo: { alignItems: 'center', marginBottom: 8 },
  logoCompact: { marginBottom: 4 },
  badge: {
    alignSelf: 'center',
    fontFamily: customerFonts.semibold,
    fontSize: 12,
    letterSpacing: 0.1,
    color: brand.plum,
    backgroundColor: brand.plumSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 8,
  },
  title: {
    textAlign: 'center',
    fontFamily: customerFonts.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: brand.ink,
  },
  titleCompact: { fontSize: 20, lineHeight: 26 },
  lead: {
    textAlign: 'center',
    marginTop: 6,
    fontFamily: customerFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: brand.grey,
  },
  body: { marginTop: 16, gap: 12 },
  bodyCompact: { marginTop: 12, gap: 12 },
  footer: { marginTop: 16, alignItems: 'center', minHeight: 12 },
});

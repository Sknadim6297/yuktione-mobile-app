import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { BrandGradient } from '@/components/brand';
import { PressableScale } from '@/components/motion';
import { customerFonts, shadows, toolPalette } from '@/theme';

type Props = {
  tokens: string[];
  selectedTokens: string[];
  nextLabel: string;
  busy: boolean;
  reduceMotion: boolean;
  onPick: (token: string) => void;
};

/**
 * Facedown fan for Tarot Reflection.
 * Tokens are opaque server slots — this component never invents card identities.
 */
export function TarotFanDeck({
  tokens,
  selectedTokens,
  nextLabel,
  busy,
  reduceMotion,
  onPick,
}: Props) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.max(64, Math.min(78, Math.floor((width - 56) / 4.2)));
  const cardHeight = Math.round(cardWidth * 1.45);

  return (
    <View style={styles.wrap} accessibilityLabel="Facedown tarot cards">
      <View style={styles.grid}>
        {tokens.map((token, index) => {
          const picked = selectedTokens.includes(token);
          return (
            <FanCard
              key={token}
              index={index}
              width={cardWidth}
              height={cardHeight}
              picked={picked}
              busy={busy}
              reduceMotion={reduceMotion}
              label={
                picked
                  ? `Card ${index + 1} already selected`
                  : `Draw facedown card ${index + 1} for ${nextLabel}`
              }
              onPress={() => onPick(token)}
            />
          );
        })}
      </View>
    </View>
  );
}

function FanCard({
  index,
  width,
  height,
  picked,
  busy,
  reduceMotion,
  label,
  onPress,
}: {
  index: number;
  width: number;
  height: number;
  picked: boolean;
  busy: boolean;
  reduceMotion: boolean;
  label: string;
  onPress: () => void;
}) {
  const enter = useSharedValue(reduceMotion ? 1 : 0);
  const select = useSharedValue(picked ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      enter.value = 1;
      return;
    }
    enter.value = withDelay(
      Math.min(index * 28, 360),
      withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }),
    );
  }, [enter, index, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) {
      select.value = picked ? 1 : 0;
      return;
    }
    select.value = picked
      ? withSpring(1, { damping: 14, stiffness: 160 })
      : withTiming(0, { duration: 200 });
  }, [picked, reduceMotion, select]);

  const animated = useAnimatedStyle(() => {
    const tilt = ((index % 4) - 1.5) * 2.2;
    return {
      opacity: interpolate(enter.value, [0, 1], [0, picked ? 0.55 : 1]),
      transform: [
        { translateY: interpolate(enter.value, [0, 1], [18, picked ? 6 : 0]) },
        { scale: interpolate(select.value, [0, 1], [1, 0.92]) },
        { rotate: `${tilt * (1 - select.value)}deg` },
      ],
    };
  });

  return (
    <Animated.View style={[{ width, height }, animated]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: picked || busy, selected: picked }}
        disabled={picked || busy}
        onPress={() => {
          onPress();
        }}
        style={[styles.card, picked && styles.cardPicked, busy && !picked && styles.cardBusy]}
      >
        <BrandGradient
          colors={[toolPalette.navy, '#1F3A63', toolPalette.tealDark]}
          angle={152}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.innerRing}>
          <View style={styles.ornament}>
            <Ionicons name="sparkles" size={18} color={toolPalette.lavender} />
          </View>
          <Text style={styles.hint}>{picked ? 'Selected' : 'Draw'}</Text>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  card: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  cardPicked: { borderColor: toolPalette.mintDeep },
  cardBusy: { opacity: 0.8 },
  innerRing: {
    width: '72%',
    height: '78%',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(20, 43, 77, 0.35)',
  },
  ornament: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  hint: {
    fontFamily: customerFonts.semibold,
    fontSize: 10,
    letterSpacing: 0.4,
    color: toolPalette.cream,
    textTransform: 'uppercase',
  },
});

import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { brand, customerFonts, motion } from '@/theme';

export type StepProgressProps = {
  steps: string[];
  currentIndex: number;
};

function Segment({ active }: { active: boolean }) {
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(active ? 1 : 0, {
      duration: motion.duration.normal,
    });
  }, [active, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.4 + progress.value * 0.6,
    backgroundColor: active ? brand.plum : brand.plumSoftDeep,
  }));

  return <Animated.View style={[styles.segment, style]} />;
}

export function StepProgress({ steps, currentIndex }: StepProgressProps) {
  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 1,
        max: steps.length,
        now: currentIndex + 1,
      }}
      accessibilityLabel={`Step ${currentIndex + 1} of ${steps.length}: ${steps[currentIndex] ?? ''}`}
    >
      <Text style={styles.meta}>
        Step {currentIndex + 1} of {steps.length}
      </Text>
      <Text style={styles.current}>{steps[currentIndex]}</Text>
      <View style={styles.track}>
        {steps.map((step, index) => (
          <Segment key={step} active={index <= currentIndex} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, marginBottom: 16 },
  meta: {
    fontFamily: customerFonts.medium,
    fontSize: 12,
    color: brand.grey,
  },
  current: {
    fontFamily: customerFonts.semibold,
    fontSize: 18,
    lineHeight: 24,
    color: brand.ink,
  },
  track: { flexDirection: 'row', gap: 4 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
});

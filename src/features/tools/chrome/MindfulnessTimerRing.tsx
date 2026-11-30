import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { customerFonts, toolPalette } from '@/theme';

export function MindfulnessTimerRing({
  elapsed,
  targetSeconds,
  label,
}: {
  elapsed: number;
  targetSeconds: number;
  label: string;
}) {
  const size = 168;
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const progress = targetSeconds > 0 ? Math.min(elapsed / targetSeconds, 1) : 0;
  const dash = progress * circ;

  return (
    <View style={styles.wrap} accessibilityLabel={`Session timer, ${label}`}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={toolPalette.mintDeep}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={toolPalette.teal}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
          rotation={-90}
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={styles.clock}>{label}</Text>
        {targetSeconds > 0 ? (
          <Text style={styles.caption}>
            {Math.round(progress * 100)}% complete
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  clock: {
    fontFamily: customerFonts.bold,
    fontSize: 32,
    letterSpacing: -0.5,
    color: toolPalette.navy,
  },
  caption: {
    fontFamily: customerFonts.medium,
    fontSize: 13,
    color: toolPalette.muted,
  },
});
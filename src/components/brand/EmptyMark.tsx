import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { brand } from '@/theme';

/**
 * Quiet botanical mark for empty / calm states — original SVG, not a stock icon pile.
 */
export function EmptyMark({
  style,
  tone = 'calm',
}: {
  style?: StyleProp<ViewStyle>;
  tone?: 'calm' | 'alert' | 'success';
}) {
  const ink = tone === 'alert' ? '#C4314B' : tone === 'success' ? '#067647' : brand.plum;
  const soft = tone === 'alert' ? '#FDECEF' : tone === 'success' ? '#E7F5EE' : brand.plumSoft;

  return (
    <View style={[styles.wrap, { backgroundColor: soft }, style]} accessible={false}>
      <Svg width={36} height={36} viewBox="0 0 36 36">
        <Circle cx={18} cy={18} r={15} fill={brand.white} opacity={0.55} />
        <Path
          d="M18 8 C 22 12 24 16 24 20 C 24 24 21.5 27 18 28 C 14.5 27 12 24 12 20 C 12 16 14 12 18 8 Z"
          fill={ink}
          opacity={0.88}
        />
        <Path d="M18 14 L 18 26" stroke={brand.white} strokeWidth={1.6} strokeLinecap="round" opacity={0.9} />
        <Path
          d="M18 18 C 15 17 13.5 15.5 13 13.5"
          stroke={brand.white}
          strokeWidth={1.4}
          strokeLinecap="round"
          fill="none"
          opacity={0.85}
        />
        <Path
          d="M18 20 C 21 19 22.5 17.5 23 15.5"
          stroke={brand.white}
          strokeWidth={1.4}
          strokeLinecap="round"
          fill="none"
          opacity={0.85}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

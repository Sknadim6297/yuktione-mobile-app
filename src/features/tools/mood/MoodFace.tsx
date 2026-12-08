import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

import type { MoodTone } from '@/services/api/mySpace';

// Artwork from the website's mood-face partial.
const faces = {
  'very-happy': (
    <>
      <Defs>
        <RadialGradient id="yk-face-very-happy" cx="42%" cy="34%" r="72%">
          <Stop offset="0" stopColor="#fff07a" />
          <Stop offset="0.62" stopColor="#ffd232" />
          <Stop offset="1" stopColor="#f4a912" />
        </RadialGradient>
      </Defs>
      <Circle cx="20" cy="20" r="16.6" fill="url(#yk-face-very-happy)" stroke="#eeac17" strokeWidth="0.9"/>
      <Ellipse cx="11.6" cy="22.4" rx="2.4" ry="1.5" fill="#ff8a5c" opacity="0.4"/>
      <Ellipse cx="28.4" cy="22.4" rx="2.4" ry="1.5" fill="#ff8a5c" opacity="0.4"/>
      <Ellipse cx="14.6" cy="16.2" rx="1.55" ry="2" fill="#6b3a0c"/>
      <Path d="M23.4 16.6q1.6-2 3.2 0" fill="none" stroke="#6b3a0c" strokeWidth="1.8" strokeLinecap="round"/>
      <Path d="M12.6 21.6h14.8q-.7 7.4-7.4 7.4t-7.4-7.4Z" fill="#e5303a"/>
      <Path d="M16 26.9q4-2.6 8 0q-1.7 2.1-4 2.1t-4-2.1Z" fill="#ff7c6e"/>
    </>
  ),
  good: (
    <>
      <Circle cx="20" cy="20" r="16" fill="#eaf8d4" stroke="#7db441" strokeWidth="1.7"/>
      <Circle cx="14.8" cy="16.4" r="1.7" fill="#6aa233"/>
      <Circle cx="25.2" cy="16.4" r="1.7" fill="#6aa233"/>
      <Path d="M13.6 22.6h12.8q-.9 5.6-6.4 5.6t-6.4-5.6Z" fill="#7db441"/>
    </>
  ),
  neutral: (
    <>
      <Circle cx="20" cy="20" r="16" fill="#fff5df" stroke="#d39a45" strokeWidth="1.6"/>
      <Path d="M13.4 16.6h3.4M23.2 16.6h3.4" stroke="#c98a35" strokeWidth="1.7" strokeLinecap="round"/>
      <Path d="M13.8 24.8h12.4" stroke="#c98a35" strokeWidth="1.7" strokeLinecap="round"/>
    </>
  ),
  sad: (
    <>
      <Circle cx="20" cy="20" r="16" fill="#fde4e6" stroke="#d24e50" strokeWidth="1.6"/>
      <Circle cx="14.8" cy="16.6" r="1.6" fill="#c9403f"/>
      <Circle cx="25.2" cy="16.6" r="1.6" fill="#c9403f"/>
      <Path d="M13.8 27.6q6.2-6 12.4 0" fill="none" stroke="#c9403f" strokeWidth="1.7" strokeLinecap="round"/>
    </>
  ),
  stressed: (
    <>
      <Circle cx="20" cy="20" r="16" fill="#fde8e3" stroke="#d65e48" strokeWidth="1.6"/>
      <Path d="M12.4 13.2l3.6 1.6M27.6 13.2 24 14.8" stroke="#cc523d" strokeWidth="1.5" strokeLinecap="round"/>
      <Circle cx="14.8" cy="17.8" r="1.5" fill="#cc523d"/>
      <Circle cx="25.2" cy="17.8" r="1.5" fill="#cc523d"/>
      <Path d="M13.8 27.8q6.2-5.6 12.4 0" fill="none" stroke="#cc523d" strokeWidth="1.7" strokeLinecap="round"/>
      <Path d="M29.6 7.6q2 3 0 4.4q-2-1.4 0-4.4Z" fill="#8fc6ef" opacity="0.9"/>
    </>
  ),
};

const fallbackFace: Record<MoodTone, keyof typeof faces> = {
  positive: 'good',
  neutral: 'neutral',
  difficult: 'stressed',
};

export function MoodFace({
  moodKey,
  tone,
  size = 56,
}: {
  moodKey: string;
  tone: MoodTone;
  size?: number;
}) {
  const key = Object.prototype.hasOwnProperty.call(faces, moodKey)
    ? (moodKey as keyof typeof faces)
    : fallbackFace[tone];
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {faces[key]}
    </Svg>
  );
}

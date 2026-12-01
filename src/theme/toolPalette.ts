import { brand } from './brand';

/**
 * Palette for premium native tools (Mood, Journal, Gratitude, Tarot, PFM, …).
 *
 * Keys keep legacy names (`teal`, `mint`, …) so existing screens keep compiling.
 * Values follow the main YuktiOne brand — plum / rose / pearl — not wellness green.
 */
export const toolPalette = {
  teal: brand.plum,
  tealDark: brand.plumDark,
  mint: brand.plumSoft,
  mintDeep: brand.plumSoftDeep,
  navy: brand.ink,
  cream: brand.pearlDeep,
  lavender: brand.magentaSoft,
  lavenderInk: brand.magenta,
  white: brand.white,
  body: '#3E3E4A',
  muted: brand.grey,
  line: brand.divider,
  danger: '#C4314B',
  shadow: brand.charcoal,
} as const;

export type ToolPalette = typeof toolPalette;

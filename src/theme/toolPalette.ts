import { brand } from './brand';

/**
 * Shared palette for all native tools.
 * Legacy keys (teal/mint/navy) stay for call-site compatibility; values follow
 * YuktiOne plum / pearl / ink so Tools stay on-brand without wellness teal.
 */
export const toolPalette = {
  teal: brand.plum,
  tealDark: brand.plumDark,
  mint: brand.plumSoft,
  mintDeep: brand.plumSoftDeep,
  navy: brand.ink,
  cream: brand.pearlDeep,
  lavender: brand.lilacSoft,
  lavenderInk: '#7A3E8E',
  white: brand.white,
  body: '#3E3E4A',
  muted: brand.grey,
  line: '#EDE3E8',
  danger: '#C4314B',
  shadow: brand.charcoal,
} as const;

export type ToolPalette = typeof toolPalette;

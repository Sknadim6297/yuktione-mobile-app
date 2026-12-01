import { brand } from './brand';

/**
 * Semantic colour roles for UI-02 foundations.
 * Built on brand.ts — not a second palette.
 *
 * Tools and customer chrome share plum / pearl; status greens stay for meaning only.
 */
export const semantic = {
  brand: {
    primary: brand.plum,
    primaryPressed: brand.plumDark,
    secondary: brand.magenta,
    onPrimary: brand.white,
  },
  wellness: {
    accent: brand.plum,
    accentPressed: brand.plumDark,
    soft: brand.plumSoft,
    ink: brand.ink,
  },
  finance: {
    accent: brand.copper,
    soft: '#F8F0E6',
  },
  surface: {
    page: brand.pearl,
    elevated: brand.white,
    muted: brand.pearlDeep,
    wash: brand.plumSoft,
  },
  text: {
    primary: brand.ink,
    secondary: '#3E3E4A',
    muted: brand.grey,
    inverse: brand.white,
  },
  border: {
    hairline: brand.divider,
    default: brand.silver,
    focus: brand.plum,
  },
  status: {
    success: '#2E8A5E',
    warning: brand.copper,
    error: '#C4314B',
    disabled: '#D9CBD2',
  },
  signature: brand.underline,
} as const;

export type Semantic = typeof semantic;

import { spacing } from './spacing';

/** Shared layout rhythm. Screens may vary; foundations use these constants. */
export const layout = {
  screenPadding: spacing.lg,
  sectionGap: spacing.xxxl,
  cardPadding: spacing.xl,
  fieldGap: spacing.md,
  headerGap: spacing.sm,
  rowGap: spacing.sm,
  rowMinHeight: 48,
  tabClearance: 88,
  touchMin: 44,
  icon: {
    sm: 16,
    md: 18,
    lg: 22,
  },
} as const;

export type Layout = typeof layout;

import { brand, brandGradients } from './brand';
import { colors } from './colors';
import { customer, customerFonts } from './customer';
import { layout } from './layout';
import { motion } from './motion';
import { radius, spacing } from './spacing';
import { semantic } from './semantic';
import { shadows } from './shadows';
import { toolPalette } from './toolPalette';
import { fontFamilies, typography } from './typography';

export const theme = {
  brand,
  brandGradients,
  semantic,
  colors,
  customer,
  customerFonts,
  toolPalette,
  typography,
  fontFamilies,
  spacing,
  layout,
  radius,
  shadows,
  motion,
} as const;

export type Theme = typeof theme;

export {
  brand,
  brandGradients,
  semantic,
  colors,
  customer,
  customerFonts,
  toolPalette,
  typography,
  fontFamilies,
  spacing,
  layout,
  radius,
  shadows,
  motion,
};

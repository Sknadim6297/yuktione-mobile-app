import { PixelRatio, useWindowDimensions } from 'react-native';

/** Horizontal inset used by Tools / category / home tool grids. */
export const TOOL_GRID_PAD = 16;

/** Gap between tool cards. */
export const TOOL_GRID_GAP = 10;

const MAX_FRAME = 960;
/** Soft floor so 3-up cards stay readable; columns drop if content is tighter. */
const MIN_CARD_WIDTH = 108;

export type ToolGridMetrics = {
  windowWidth: number;
  frame: number;
  contentWidth: number;
  sideInset: number;
  columns: number;
  cardWidth: number;
  gap: number;
  pad: number;
};

/**
 * Column count from window width (dp):
 * <390 → 2, 390+ → 3, tablet → 4, large tablet → 5.
 * Font scaling can drop one column so titles stay readable.
 */
export function toolGridColumns(windowWidth: number, fontScale = PixelRatio.getFontScale()): number {
  let columns = 2;
  if (windowWidth >= 1024) columns = 5;
  else if (windowWidth >= 768) columns = 4;
  else if (windowWidth >= 390) columns = 3;
  else if (windowWidth < 280) columns = 1;

  if (fontScale >= 1.45 && columns > 2) columns -= 1;
  else if (fontScale >= 1.25 && columns > 3) columns -= 1;
  return columns;
}

export function toolCardWidth(contentWidth: number, columns: number, gap = TOOL_GRID_GAP): number {
  const safeColumns = Math.max(1, columns);
  return Math.floor((contentWidth - gap * (safeColumns - 1)) / safeColumns);
}

/**
 * Resolve columns + card width for a measured content row.
 * Prefer `windowWidth` for breakpoints; `contentWidth` for actual card math.
 */
export function resolveToolGrid(args: {
  windowWidth: number;
  contentWidth: number;
  gap?: number;
  fontScale?: number;
}): Pick<ToolGridMetrics, 'columns' | 'cardWidth' | 'gap'> {
  const gap = args.gap ?? TOOL_GRID_GAP;
  const fontScale = args.fontScale ?? PixelRatio.getFontScale();
  let columns = toolGridColumns(args.windowWidth, fontScale);
  let cardWidth = toolCardWidth(args.contentWidth, columns, gap);

  while (columns > 2 && cardWidth < MIN_CARD_WIDTH) {
    columns -= 1;
    cardWidth = toolCardWidth(args.contentWidth, columns, gap);
  }
  if (columns > 1 && cardWidth < 96) {
    columns = 1;
    cardWidth = toolCardWidth(args.contentWidth, columns, gap);
  }

  return { columns, cardWidth, gap };
}

/** Full-screen metrics for Tools / Category listing pages. */
export function measureToolGrid(
  windowWidth: number,
  opts?: { pad?: number; gap?: number; maxFrame?: number },
): ToolGridMetrics {
  const pad = opts?.pad ?? TOOL_GRID_PAD;
  const gap = opts?.gap ?? TOOL_GRID_GAP;
  const maxFrame = opts?.maxFrame ?? MAX_FRAME;
  const frame = Math.min(windowWidth, maxFrame);
  const contentWidth = Math.max(frame - pad * 2, 200);
  const { columns, cardWidth } = resolveToolGrid({ windowWidth, contentWidth, gap });
  return {
    windowWidth,
    frame,
    contentWidth,
    sideInset: (windowWidth - frame) / 2 + pad,
    columns,
    cardWidth,
    gap,
    pad,
  };
}

/** Hook for screens that size from the window directly. */
export function useToolGridLayout(opts?: { pad?: number; gap?: number; maxFrame?: number }): ToolGridMetrics {
  const { width } = useWindowDimensions();
  return measureToolGrid(width, opts);
}

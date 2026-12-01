import { Ionicons } from '@expo/vector-icons';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrandGradient } from '@/components/brand';
import { PressCard, RemoteImage } from '@/features/customer/home/media';
import { openLiveTool, toolVisual } from '@/features/customer/liveCatalog';
import { cardDescription, categoryWash, runsInApp } from '@/features/tools/toolsCatalogue';
import type { ApiTool } from '@/services/api/catalog';
import { resolveImageUrl } from '@/services/media/imageUrl';
import { brand, customerFonts, shadows } from '@/theme';

/** Compact illustration footprint — scales with card width, stays modest in 3-up grids. */
export function toolTileArt(width: number): number {
  return Math.round(Math.min(Math.max(width * 0.36, 44), 72));
}

/** Skeleton / row height estimate (card may grow slightly with font scaling). */
export function toolTileHeight(width: number): number {
  const art = toolTileArt(width);
  return 12 + 6 + 34 + 6 + 28 + 6 + art + 12;
}

/**
 * Website tools-catalog card: glyph, title, description, plum arrow + illustration.
 * Sized for shared responsive 2/3/4-up grids (plum / pearl only).
 */
export const ToolTile = memo(function ToolTile({ tool, width }: { tool: ApiTool; width: number }) {
  const visual = toolVisual(tool);
  const description = cardDescription(tool);
  const inApp = runsInApp(tool);
  const wash = categoryWash(tool);
  const art = toolTileArt(width);
  const iconSize = width < 120 ? 13 : 15;
  const arrow = width < 120 ? 26 : 28;

  return (
    <PressCard
      onPress={() => openLiveTool(tool)}
      label={`${tool.name}. ${description}${inApp ? '' : ' Runs on the YuktiOne website.'}`}
      hint="Opens this tool"
      style={[styles.card, { width, minHeight: toolTileHeight(width) }]}
    >
      <BrandGradient colors={[brand.white, wash[1], wash[0]]} angle={150} style={StyleSheet.absoluteFill} />
      <View style={styles.topRow}>
        <Ionicons name={visual.icon} size={iconSize} color={brand.plum} />
        {inApp ? null : (
          <View style={styles.webTag}>
            <Ionicons name="globe-outline" size={9} color={brand.plum} />
            <Text style={styles.webTagText} maxFontSizeMultiplier={1.3}>
              Web
            </Text>
          </View>
        )}
      </View>
      <Text style={styles.title} numberOfLines={2} maxFontSizeMultiplier={1.35}>
        {tool.name.replace(/-/g, '\u2011')}
      </Text>
      <Text style={styles.desc} numberOfLines={2} maxFontSizeMultiplier={1.3}>
        {description}
      </Text>
      <View style={[styles.bottomRow, { height: art }]}>
        <View style={[styles.arrow, { width: arrow, height: arrow, borderRadius: arrow / 2 }]}>
          <Ionicons name="arrow-forward" size={width < 120 ? 13 : 14} color={brand.white} />
        </View>
        <View style={[styles.art, { width: art, height: art }]}>
          <View style={[styles.glow, { width: art, height: art, borderRadius: art / 2 }]} />
          <RemoteImage
            uri={resolveImageUrl(tool.image_url)}
            resizeMode="contain"
            background="transparent"
            fallback={
              <View style={styles.fallback}>
                <Ionicons name={visual.icon} size={Math.round(art * 0.4)} color={brand.plum} />
              </View>
            }
            style={{ width: art, height: art }}
          />
        </View>
      </View>
    </PressCard>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F3E3EC',
    backgroundColor: brand.white,
    overflow: 'hidden',
    padding: 12,
    gap: 6,
    ...shadows.sm,
    shadowColor: brand.plum,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 18 },
  webTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: brand.divider,
  },
  webTagText: { fontFamily: customerFonts.semibold, fontSize: 9, color: brand.plum },
  title: {
    fontFamily: customerFonts.bold,
    fontSize: 13,
    lineHeight: 17,
    letterSpacing: -0.2,
    color: brand.ink,
    marginTop: 2,
  },
  desc: {
    fontFamily: customerFonts.regular,
    fontSize: 11,
    lineHeight: 14.5,
    color: brand.grey,
  },
  bottomRow: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  arrow: {
    backgroundColor: brand.plum,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.brand,
  },
  art: { alignItems: 'center', justifyContent: 'center', marginRight: -2, marginBottom: -2 },
  glow: { position: 'absolute', backgroundColor: 'rgba(240, 212, 226, 0.32)' },
  fallback: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

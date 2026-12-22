// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Vector icons: the built-in glyphs (`src/icons/generated/iconPaths.ts`, generated from the Lucide sources by
 * `npm run generate`) and how `Icon` turns one into the scene the platform's `NativeVectorView` draws (DECISIONS: vector
 * icons replace the PNG masks; the explainer in the design notes). A glyph is shapes in the 24-unit viewBox with the
 * paints that take the icon colour; the scene is wire version 1 (paths, a `#rrggbbaa` stroke and/or fill, round caps
 * and joins) at `fit: meet`, so the glyph scales to the icon's frame and its strokes scale with it, as Lucide's do.
 *
 * Weight: the stroke width in the 24-unit box — `regular` is Lucide's 2, `medium` 2.5, `bold` 3 — from the theme's
 * `native.iconWeight` with an `Icon` `weight` prop winning. A shape with its own `strokeWidth` (a glyph drawn thinner
 * than the rest) keeps the ratio to Lucide's 2. Filled glyphs (`heartFill`) fill with the icon colour too.
 */
import type {VectorScene} from '../../platform/src/index';
import {wireColor} from '../Vector/internal/encode';
import {
  ICON_GLYPH_STROKE,
  ICON_GLYPH_VIEW_BOX,
  ICON_GLYPHS,
  THEME_ICON_GLYPHS,
} from './generated/iconPaths';
import type {IconGlyph, IconGlyphShape} from './generated/iconPaths';

export type {IconGlyph, IconGlyphShape};
export {ICON_GLYPH_STROKE, ICON_GLYPH_VIEW_BOX, ICON_GLYPHS, THEME_ICON_GLYPHS};

/**
 * The paint for a glyph drawn as a mask a host tints by coverage (a native bar's item icon): any opaque colour does, so
 * black. Not a theme colour — the host's tint is the colour the person sees.
 */
export const ICON_MASK_PAINT = '#000000';

/** How heavy an icon's strokes draw: Lucide's 2 (`regular`), 2.5 (`medium`) or 3 (`bold`) in the 24-unit box. */
export type IconWeight = 'regular' | 'medium' | 'bold';
export const ICON_WEIGHTS: readonly IconWeight[] = [
  'regular',
  'medium',
  'bold',
];
export const ICON_WEIGHT_STROKE: Readonly<Record<IconWeight, number>> = {
  regular: 2,
  medium: 2.5,
  bold: 3,
};

/**
 * The glyph a theme draws for a built-in name: the theme's own where it differs (`THEME_ICON_GLYPHS`), else the shared
 * table; undefined for a name no table has (a namespaced key, or a name this package does not define).
 */
export function themeGlyph(
  name: string,
  themeName: string,
): IconGlyph | undefined {
  return THEME_ICON_GLYPHS[themeName]?.[name] ?? ICON_GLYPHS[name];
}

/** The theme names with glyphs of their own beside the shared table. */
export const THEMES_WITH_OWN_GLYPHS: readonly string[] =
  Object.keys(THEME_ICON_GLYPHS);

/**
 * The scene for a glyph in one colour at one weight, or null when the colour has no `#rrggbbaa` form (PlatformColor:
 * the icon then draws nothing and a development warning names it, as `Vector` does). One scene object per glyph, colour
 * and weight: `NativeVectorView` serialises a scene once per object, so callers memoise on these three.
 */
export function glyphScene(
  glyph: IconGlyph,
  color: unknown,
  weight: IconWeight = 'regular',
): VectorScene | null {
  const paint = wireColor(color as string);
  if (paint === null) {
    return null;
  }
  const factor = ICON_WEIGHT_STROKE[weight] / ICON_GLYPH_STROKE.width;
  return {
    version: 1,
    viewBox: [0, 0, ICON_GLYPH_VIEW_BOX, ICON_GLYPH_VIEW_BOX],
    fit: 'meet',
    alignX: 0.5,
    alignY: 0.5,
    shapes: glyph.shapes.map(shape => ({
      path: shape.path,
      ...(shape.fill
        ? {
            fill: paint,
            ...(shape.evenodd ? {fillRule: 'evenodd' as const} : {}),
          }
        : {}),
      ...(shape.stroke
        ? {
            stroke: paint,
            strokeWidth:
              Math.round(
                (shape.strokeWidth ?? ICON_GLYPH_STROKE.width) * factor * 1000,
              ) / 1000,
            strokeCap: shape.cap ?? ICON_GLYPH_STROKE.cap,
            strokeJoin: shape.join ?? ICON_GLYPH_STROKE.join,
          }
        : {}),
    })),
  };
}

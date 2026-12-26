// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file IconNext.tsx
 * @input Icon props from core, a topoicon glyph as `icon` and its axis values
 * @output Exports IconNext and IconNextProps
 * @position Lab component; renders core Icon for names and components, and
 *   draws topoicon glyphs through the topoicon icon set renderer
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/lab/src/IconNext/IconNext.doc.mjs (props, usage)
 * - /packages/lab/src/IconNext/IconNext.test.tsx
 * - /apps/storybook/stories/IconNext.stories.tsx
 * - /packages/lab/blocks/IconNextShowcase.tsx
 */

import {Icon, type IconProps, type IconVariant} from '@astryxdesign/core/Icon';
import type {IconSize} from '@astryxdesign/core/Icon';
import {glyphDrawing, type GlyphRenderRequest} from './glyphComponent';
import {isTopoiconGlyph, type TopoiconGlyph} from './glyphs';
import {WeightFont, weightStyle, type TopoiconTextType} from './cssWeight';
import {standard} from '../topoicon/generate/iconSet';
import type {
  AxisTypes,
  IconSet,
  PixelGrid,
} from '../topoicon/generate/glyphTypes';

/** Variants a topoicon glyph can carry. A set may ship others. */
export type TopoiconVariant = 'outline' | 'filled' | 'duotone';

/** Props for IconNext: every core Icon prop, plus glyph data and axis values. */
export interface IconNextProps extends Omit<IconProps, 'icon' | 'variant'> {
  /**
   * Icon to render: a semantic name, a namespaced name, an SVG component, or
   * a topoicon glyph (from `topoiconGlyphs()` or `topoiconStarterGlyphs`).
   */
  icon: IconProps['icon'] | TopoiconGlyph;
  /**
   * For a name, the theme's alternate artwork, as in core Icon. For a glyph,
   * the glyph variant: `'outline'` (default), `'filled'` or `'duotone'`. A
   * variant the glyph does not ship draws its outline (or its first variant)
   * with the same axes.
   */
  variant?: IconVariant | TopoiconVariant | (string & {});
  /**
   * Glyph only. The stroke weight, as a CSS font weight.
   *
   * - `'inherit'` (default): the weight of the text around the icon, from any
   *   CSS that sets it.
   * - A text type, such as `'label'` or `'heading-1'`: the theme's weight for
   *   that text. Use it for an icon beside the text instead of inside it.
   * - A number: that weight.
   *
   * The drawing changes between 300 and 700, and stops earlier where a counter
   * or a gap would close.
   *
   * CSS cannot set the weight on a pixel grid, in another `set`, or for a glyph
   * whose model has no weight limits. There a number is a value of the set's
   * weight axis, and `'inherit'` and a text type draw the set's default.
   *
   * @default 'inherit'
   */
  weight?: 'inherit' | number | TopoiconTextType;
  /**
   * Glyph only. Draws the glyph on a grid of square cells across the frame:
   * 8, 10, 12, 16 or 24. `0` (default) draws it smooth.
   */
  pixelGrid?: PixelGrid;
  /**
   * Glyph only. The icon set that owns the axes. Defaults to the standard set.
   * A theme can swap one axis with `withTopoiconAxis`.
   */
  set?: IconSet<AxisTypes>;
  /**
   * Glyph only. Values of the glyph's own axes, such as a battery `level`.
   * Undeclared axes are ignored. When set, the glyph's value wording (for
   * example "Battery 60%") becomes the accessible name unless `label` is
   * given; `label=""` keeps the icon decorative.
   */
  axes?: Readonly<Record<string, number>>;
}

/** Glyph geometry is drawn for the pixel size of each Icon size. */
const SIZE_PX: Record<IconSize, number> = {xsm: 12, sm: 16, md: 20, lg: 24};

/**
 * Renders an icon: a semantic name, an SVG component, or a topoicon glyph.
 *
 * @example
 * ```
 * const glyphs = topoiconStarterGlyphs;
 * <IconNext icon={glyphs.bell} weight={600} variant="filled" size="lg" />
 * <Heading level={1}><IconNext icon={glyphs.bell} /> Alerts</Heading>
 * <IconNext icon="close" />
 * ```
 */
export function IconNext({
  icon,
  variant,
  weight = 'inherit',
  pixelGrid,
  set = standard,
  axes,
  xstyle,
  ...iconProps
}: IconNextProps) {
  if (!isTopoiconGlyph(icon)) {
    return (
      <Icon
        {...iconProps}
        xstyle={xstyle}
        icon={icon}
        variant={variant as IconVariant}
      />
    );
  }
  const request: GlyphRenderRequest = {
    set,
    variant: shippedVariant(icon, variant ?? 'outline'),
    // An Icon without an explicit size takes its box size from the owning
    // component. Its geometry stays at the 24px drawing, which scales cleanly.
    sizePx: iconProps.size === undefined ? 24 : SIZE_PX[iconProps.size],
    axisValues: {
      ...axes,
      weight: typeof weight === 'number' ? weight : undefined,
      pixelGrid,
    },
  };
  const drawing = glyphDrawing(icon, request);
  const glyphIcon = (
    <Icon
      {...iconProps}
      xstyle={drawing.hasCssWeight ? [weightStyle(weight), xstyle] : xstyle}
      // A value axis names the icon only when the caller passes its value.
      label={
        iconProps.label ?? (axes === undefined ? undefined : drawing.label)
      }
      icon={drawing.component}
    />
  );
  return drawing.hasCssWeight ? (
    <>
      <WeightFont />
      {glyphIcon}
    </>
  ) : (
    glyphIcon
  );
}

IconNext.displayName = 'IconNext';

/**
 * The requested variant when the glyph ships it, else the outline, else the
 * first variant it has. The renderer then applies the axes to that drawing.
 */
function shippedVariant(glyph: TopoiconGlyph, requested: string): string {
  if (requested in glyph.variants) {
    return requested;
  }
  if ('outline' in glyph.variants) {
    return 'outline';
  }
  return Object.keys(glyph.variants)[0] ?? requested;
}

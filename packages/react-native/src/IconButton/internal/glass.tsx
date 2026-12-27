// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/IconButton/internal/glass.tsx
 * @input Whether the button is glass, its variant, resolved size and base id
 * @output `useGlassSurface()`: the glass circle's size style, the glass (platform/capabilities GlassSurface), the fill
 *   (the circle's own `color.neutral` and rim; the accent for primary without glass; the solid surface with the reference
 *   app's edge under Reduce Transparency or Increase Contrast), the ink and the corner radius — what IconButton
 *   `surface="glass"` and MoreMenu's icon trigger draw. With the engine's GlassView the glyph sits inside the glass
 *   (`wrap`), so the glass responds to the press; with the older MaterialView the glass is a layer behind the glyph
 *   (`backdrop`).
 * @position Library addition (Showcase icon-button audit). Shared by IconButton and
 *   DropdownMenu/internal/MenuTrigger.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {isIOS} from '../../platform/constants';
import type {ViewStyle} from 'react-native';
import {
  GlassSurface,
  useGlassPaint,
} from '../../platform/capabilities/GlassSurface';
import {useGlassSurfaceStyles} from '../../platform/capabilities/GlassSurface.styles';
import type {ColorValue} from '../../theme/generated/Tokens';
import {contrastOf} from '../../theme/contrast';
import {withAlpha} from '../../theme/cssValues';
import {useAstryx} from '../../theme/useAstryx';
import {useIconButtonStyles} from '../IconButton.styles';
import {CAPSULE_RADIUS} from '../../Button/internal/capsule';

export type GlassSize = 'sm' | 'md' | 'lg' | 'xl';

/**
 * A slot that fits a glass circle into a row shorter than the touch target (ChatComposerCapsule's leading accessory, the
 * 40 pt row of Messages' +) provides the row's height here: a glass circle (sm, md or lg; never a capsule or `xl`) then
 * draws at that side when it is smaller than its own, and ButtonFrame's hitSlop keeps the touch target (44 pt iOS,
 * 48 dp Android) around it, so the circle stays centred on the row instead of overflowing it. Null (the default): unchanged.
 */
export const GlassCircleFitContext = React.createContext<number | null>(null);

/**
 * Inside GlassCircleFitContext (iOS), the glyph's frame as a share of the circle drawn: Messages' + on iOS 26.2 draws
 * 15.3 pt arms in its 40 pt circle, which a Lucide `plus` (arms 16/24 of its frame with round caps) reaches in a 23 pt
 * frame (0.575 × 40); its regular stroke stays ~1.9 pt there (2/24 of the frame). Grows with the circle (larger text).
 */
export const GLASS_FIT_GLYPH_RATIO = 0.575;

export interface GlassSurface {
  readonly sizeStyle: ViewStyle;
  readonly backdrop: React.ReactNode;
  readonly fill: ViewStyle;
  readonly ink: ColorValue;
  readonly radius: number;
  /** Inside GlassCircleFitContext on iOS: the glyph's frame, `round(GLASS_FIT_GLYPH_RATIO × circle)`; else undefined. */
  readonly glyphFrame?: number;
  /** The engine's GlassView: the button's content inside the glass (replaces `backdrop`). */
  readonly wrap?: (content: React.ReactNode) => React.ReactNode;
}

/**
 * A labelled glass button's capsule (Button `surface="glass"`): its height floor, inline padding and icon–words gap. With
 * the engine's GlassView the glass is in flow and carries the padding (the content sizes it, so it grows with the words);
 * on the other paints the button's own frame carries it and the glass layer (or the drawn fill) lies behind.
 */
export interface GlassCapsule {
  readonly height: number;
  readonly paddingHorizontal: number;
  readonly gap: number;
}

export function useGlassSurface(
  isGlass: boolean,
  variant: 'primary' | 'secondary' | 'ghost' | 'destructive',
  size: GlassSize,
  id: string | undefined,
  capsule?: GlassCapsule,
): GlassSurface | undefined {
  const a = useAstryx();
  const s = useIconButtonStyles();
  const edges = useGlassSurfaceStyles();
  const fit = React.useContext(GlassCircleFitContext);
  // Glass is the point of the look: it asks for the material whatever the app's default surface paint (as the Showcase
  // nub's toolbar does); Reduce Transparency and Increase Contrast paint it solid, and without an engine it is drawn.
  const paintState = useGlassPaint();
  const {paint, opaqueReason} = paintState;
  if (!isGlass) {
    return undefined;
  }
  // iOS: one size at every text size (the system's glass buttons); Android: grown with the text.
  const isInGlass = paint === 'glass';
  const ownSize: ViewStyle & {borderRadius: number} =
    capsule !== undefined
      ? capsuleFrame(capsule, isInGlass)
      : isIOS()
        ? s.glassFixed[size]
        : s.glass[size];
  const sizeStyle =
    capsule === undefined &&
    size !== 'xl' &&
    fit !== null &&
    fit > 0 &&
    fit < Number(ownSize.width)
      ? {
          ...ownSize,
          width: fit,
          height: fit,
          minWidth: fit,
          minHeight: fit,
          borderRadius: fit / 2,
        }
      : ownSize;
  const radius = sizeStyle.borderRadius;
  const glyphFrame =
    capsule === undefined && size !== 'xl' && fit !== null && fit > 0 && isIOS()
      ? Math.round(GLASS_FIT_GLYPH_RATIO * Number(sizeStyle.width))
      : undefined;
  const ink = (
    variant === 'primary'
      ? s.glassWords.primary
      : variant === 'destructive'
        ? s.glassWords.destructive
        : s.glassWords.default
  ).color;
  const isGlassPaint = paint === 'glass' || paint === 'native';
  // `color.neutral` and a rim in every paint (the sheet Close's look); `primary` is the accent: the glass tinted with it
  // under the glass, the accent itself otherwise. Under Reduce Transparency or Increase Contrast (opaque paint) the
  // surface colour carries the circle with the reference app's edge, and the neutral tint lies over it.
  const isOpaqueTint = paint === 'opaque' && variant !== 'primary';
  const opaqueEdge =
    opaqueReason === 'increaseContrast'
      ? edges.contrastEdge
      : opaqueReason === 'reduceTransparency'
        ? edges.transparencyEdge
        : null;
  // With the engine's GlassView the glass is the whole circle (its own edge highlight, the accent as its tint): no drawn
  // fill or rim under or over it (a drawn layer beside native glass doubles it).
  const fill =
    paint === 'glass'
      ? s.glassClearFill
      : (deepVeilFill(a, capsule, variant, paint, ink) ??
        (variant === 'primary' && !isGlassPaint
          ? s.glassPrimaryFill
          : isOpaqueTint
            ? opaqueEdge !== null
              ? (StyleSheet.flatten([
                  s.glassOpaqueFill,
                  opaqueEdge,
                ]) as ViewStyle)
              : s.glassOpaqueFill
            : s.glassFill));
  // The glass's tint: the accent for primary; on the platform glass in dark mode `color.neutral` (a light veil), so the
  // circle reads as an object on a flat dark page, as the system's glass close button does (about 25 levels above its page;
  // untinted, a Search close paints #1a on the #1b page with only its rim showing). The native material draws
  // the neutral circle under itself (a second veil would read brighter than native); light mode untinted.
  // A labelled capsule in dark mode (not primary): words need 4.5:1 over any photo, so the glass carries a deep veil (the
  // page colour at 70 % or more, as the words need: they hold ≥ 4.5:1 even over white), as the system's dark glass pills keep a deep tint;
  // the drawn fill is the same veil. (Build-64 frames: the light veil gave 4.24:1 over a white disc.)
  const deepVeil =
    capsule !== undefined && a.mode === 'dark' && variant !== 'primary'
      ? veilOf(a.tokens.color.backgroundBody, ink, a.tokens.color.onLight)
      : null;
  const tint =
    variant === 'primary'
      ? a.tokens.color.accent
      : deepVeil !== null
        ? deepVeil
        : a.mode === 'dark' && paint === 'glass'
          ? a.tokens.color.neutral
          : null;
  const glass = (children?: React.ReactNode) => (
    <GlassSurface
      paintState={paintState}
      isInteractive
      cornerRadius={capsule !== undefined ? 'capsule' : radius}
      tint={tint}
      fill={
        variant === 'primary' ? a.tokens.color.accent : a.tokens.color.neutral
      }
      accessible={false}
      {...(children === undefined
        ? {
            pointerEvents: 'none' as const,
            importantForAccessibility: 'no-hide-descendants' as const,
          }
        : null)}
      {...(id !== undefined ? {testID: `${id}-glass`} : null)}
      style={
        capsule !== undefined && children !== undefined
          ? [
              styles.capsuleContent,
              {
                minHeight: capsule.height,
                paddingHorizontal: capsule.paddingHorizontal,
                gap: capsule.gap,
                borderRadius: radius,
              },
            ]
          : [StyleSheet.absoluteFill, styles.centred, {borderRadius: radius}]
      }>
      {children}
    </GlassSurface>
  );
  return {
    sizeStyle,
    radius,
    ink,
    fill,
    ...(glyphFrame !== undefined ? {glyphFrame} : null),
    ...(paint === 'glass'
      ? {wrap: (content: React.ReactNode) => glass(content)}
      : null),
    // Only the engine's glass sits behind the glyph; the drawn and opaque paints are the circle's own fill.
    backdrop:
      paint === 'native' ? (
        glass()
      ) : isOpaqueTint ? (
        <View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, s.glassTint, {borderRadius: radius}]}
        />
      ) : null,
  };
}

/**
 * The page colour as a veil (the theme's black, `color.onLight`, when the page is a platform colour), from 70 % up to
 * opaque in 5 % steps: the lightest that keeps the button's words at 4.5:1 over a white photo (destructive red needs
 * more than white words do). Neither a hex colour: the opaque page itself.
 */
function veilOf(
  page: ColorValue,
  ink: ColorValue,
  black: ColorValue,
): ColorValue {
  const hex = (color: ColorValue) =>
    typeof color === 'string' && color.startsWith('#') ? color : null;
  const base = hex(page) ?? hex(black);
  if (base === null) {
    return page;
  }
  for (let percent = 70; percent < 100; percent += 5) {
    const veil = withAlpha(base, percent / 100);
    const ratio = contrastOf(ink, overWhite(veil));
    // A platform-colour ink cannot be computed: the 70 % veil (white words hold there).
    if (ratio === null || ratio >= 4.5) {
      return veil as ColorValue;
    }
  }
  return withAlpha(base, 1) as ColorValue;
}

/** `#rrggbbaa` composited over white, as `#rrggbb`. */
function overWhite(color: string): string {
  const channel = (index: number) =>
    parseInt(color.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  const alpha = color.length >= 9 ? parseInt(color.slice(7, 9), 16) / 255 : 1;
  return `#${[0, 1, 2]
    .map(index =>
      Math.round((channel(index) * alpha + (1 - alpha)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** The drawn (translucent) paint of a dark-mode labelled capsule: the deep veil with the rim. */
function deepVeilFill(
  a: ReturnType<typeof useAstryx>,
  capsule: GlassCapsule | undefined,
  variant: string,
  paint: string,
  ink: ColorValue,
): ViewStyle | null {
  if (
    capsule === undefined ||
    a.mode !== 'dark' ||
    variant === 'primary' ||
    paint === 'opaque'
  ) {
    return null;
  }
  return {
    backgroundColor: veilOf(
      a.tokens.color.backgroundBody,
      ink,
      a.tokens.color.onLight,
    ),
    borderWidth: a.tokens.size.borderWidth,
    borderColor: a.border(),
  };
}

/** The capsule's frame: in the glass (the glass carries the padding and gap) or around the content (the frame does). */
function capsuleFrame(
  capsule: GlassCapsule,
  isInGlass: boolean,
): ViewStyle & {borderRadius: number} {
  // A true capsule at any height (a wrapped label grows it): the drawn fill and the press highlight round to half the
  // frame's height, as the engine's capsule glass does.
  const borderRadius = CAPSULE_RADIUS;
  return isInGlass
    ? {
        minHeight: capsule.height,
        paddingHorizontal: 0,
        paddingVertical: 0,
        gap: 0,
        borderRadius,
        alignItems: 'stretch',
      }
    : {
        minHeight: capsule.height,
        paddingHorizontal: capsule.paddingHorizontal,
        paddingVertical: 0,
        gap: capsule.gap,
        borderRadius,
      };
}

const styles = StyleSheet.create({
  /** The glyph (and a count) inside the glass sit where they sat on the circle: one centred row. */
  centred: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** A capsule's content inside the glass: in flow (it sizes the button), one centred row filling the frame. */
  capsuleContent: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

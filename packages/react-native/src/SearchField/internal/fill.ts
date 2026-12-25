// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ColorValue} from 'react-native';
import {splitAlpha} from '../../internal/nativeCapsule';
import {
  lightnessStep,
  opaqueOver,
  paintsAsBackdrop,
} from '../../internal/paint';

export {lightnessStep};

/**
 * The contrast floor of the `auto` fill against what is under it (CIE L* step), per mode: three quarters of iOS's own
 * search field's step (tertiarySystemFill on systemBackground: about 5.7 in light, about 10.9 in dark, where the eye
 * needs a larger step). On the page, below it the field draws its edge (Neutral dark: #262626 on #1b1b1b is 5.4); on an
 * elevated surface the translucent fill's alpha rises to reach it (Neutral dark's surface on its sheet is a step of ~2).
 */
export const AUTO_EDGE_BELOW: Readonly<Record<'light' | 'dark', number>> = {
  light: 4.3,
  dark: 8.2,
};

/** The fill a field resolves to: the prop, else `auto` on an elevated surface (a sheet, dialog, popover), else `muted`. */
export function resolvedSearchFieldFill(
  fill: 'muted' | 'surface' | 'auto' | undefined,
  isOnElevatedSurface: boolean,
): 'muted' | 'surface' | 'auto' {
  return fill ?? (isOnElevatedSurface ? 'auto' : 'muted');
}

/**
 * The translucent fill on a surface (iOS's tertiarySystemFill model: an ink at low alpha, edge-less, visible on whatever
 * it sits on): the theme's `overlayPressed` (the theme system's tertiary fill: the iOS Default theme maps it to UIKit's
 * tertiarySystemFill; every Astryx theme defines it as its ink at 10 %), with the ink's alpha raised to the least that
 * reaches the floor on `on` when the token's own falls short (Matcha dark's ink on its elevated sheet). `meetsFloor`
 * false when no alpha of the ink reaches it (the ink is the surface's own colour); then the caller draws the edge. A
 * colour it cannot read (a platform colour: UIKit's own dynamic fill) is used as it is.
 */
export function surfaceFill(
  overlay: ColorValue,
  on: ColorValue,
  mode: 'light' | 'dark',
): {color: ColorValue; meetsFloor: boolean} {
  const ink = splitAlpha(overlay);
  if (ink === null || opaqueOver(on, undefined) === null) {
    return {color: overlay, meetsFloor: true};
  }
  const floor = AUTO_EDGE_BELOW[mode];
  if (lightnessStep(overlay, on) >= floor) {
    return {color: overlay, meetsFloor: true};
  }
  for (let byte = Math.ceil(ink.alpha * 255) + 1; byte <= 255; byte++) {
    const candidate = `${ink.opaque.toLowerCase()}${byte.toString(16).padStart(2, '0')}`;
    if (lightnessStep(candidate, on) >= floor) {
      return {color: candidate, meetsFloor: true};
    }
  }
  return {color: overlay, meetsFloor: false};
}

/** A theme's own field on a glass sheet (ThemeNativeDefaults `searchFieldOnElevated`: iOS Default's Apple model). */
export interface ElevatedGlassField {
  readonly fill: Readonly<Record<'light' | 'dark', ColorValue>>;
  readonly rim: Readonly<Record<'light' | 'dark', ColorValue>>;
}

/**
 * The theme's field on a glass sheet, when it applies: the theme defines one (iOS Default), on iOS 26+ (the sheets paint
 * the platform's glass there), and neither Reduce Transparency nor Increase Contrast (both paint the sheets solid, where
 * the translucent model stays). Null otherwise.
 */
export function elevatedGlassField(
  own: ElevatedGlassField | undefined,
  {
    isIOS26,
    isReduceTransparency,
    isIncreaseContrast,
  }: {
    isIOS26: boolean;
    isReduceTransparency: boolean;
    isIncreaseContrast: boolean;
  },
): ElevatedGlassField | null {
  return own !== undefined &&
    isIOS26 &&
    !isReduceTransparency &&
    !isIncreaseContrast
    ? own
    : null;
}

/**
 * The field's fill (pure: tested without a renderer). `muted` and `surface` are those tokens, edge-less (an edge only
 * under Increase Contrast). `auto` on the page (no `elevated`): the surface colour when the muted fill is the
 * page's and the surface is not, else muted, with the edge when that fill's lightness step against the page is under
 * `AUTO_EDGE_BELOW` (a translucent fill judged composited over the page). `auto` on an elevated surface (`elevated`: the
 * colour a sheet, dialog or popover paints) paints the translucent fill on it (`surfaceFill`), edge-less unless no alpha
 * of the ink reaches the floor; with `onGlass` (a theme's own field on a glass sheet: iOS Default, `elevatedGlassField`) it
 * paints that opaque fill, lighter than the sheet, edge-less, with its 1 pt `rim`, as Apple's sheet search field.
 */
export function searchFieldFill({
  fill,
  muted,
  surface,
  overlay,
  page,
  elevated = null,
  mode = 'light',
  isIncreaseContrast = false,
  onGlass = null,
}: {
  fill: 'muted' | 'surface' | 'auto';
  muted: ColorValue | undefined;
  surface: ColorValue | undefined;
  overlay: ColorValue;
  page: ColorValue;
  elevated?: ColorValue | null;
  mode?: 'light' | 'dark';
  isIncreaseContrast?: boolean;
  onGlass?: ElevatedGlassField | null;
}): {
  color: ColorValue | undefined;
  usesSurface: boolean;
  hasEdge: boolean;
  rim?: ColorValue;
} {
  if (fill === 'auto' && elevated !== null && onGlass !== null) {
    return {
      color: onGlass.fill[mode],
      usesSurface: false,
      hasEdge: false,
      rim: onGlass.rim[mode],
    };
  }
  if (fill === 'auto' && elevated !== null) {
    const translucent = surfaceFill(overlay, elevated, mode);
    return {
      color: translucent.color,
      usesSurface: false,
      hasEdge: !translucent.meetsFloor || isIncreaseContrast,
    };
  }
  const mutedIsPage = paintsAsBackdrop(muted, page);
  const surfaceIsPage = paintsAsBackdrop(surface, page);
  const usesSurface =
    fill === 'surface' || (fill === 'auto' && mutedIsPage && !surfaceIsPage);
  const faint =
    fill === 'auto' &&
    lightnessStep(usesSurface ? surface : muted, page) < AUTO_EDGE_BELOW[mode];
  return {
    color: usesSurface ? surface : muted,
    usesSurface,
    hasEdge: faint || isIncreaseContrast,
  };
}

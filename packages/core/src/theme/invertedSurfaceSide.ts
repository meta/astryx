// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file theme/invertedSurfaceSide.ts
 * @input A theme's tokens resolved for each page mode
 * @output The media side each inverted surface (a toast's card) takes in each
 *   page mode, by the rule the painted surface is measured with
 * @position Read by Toast for its first paint and by the theme engine, which
 *   writes a dark-page copy of a side only for a theme whose surfaces take
 *   different sides in the two page modes.
 */

import {pickInvertedSide} from '../hooks/mediaSide';
import {parseColor} from '../utils/color';

const WHITE = {r: 255, g: 255, b: 255, a: 1};
const BLACK = {r: 0, g: 0, b: 0, a: 1};

/** The inverted surfaces whose fill the theme knows. */
export const INVERTED_SURFACE_TOKENS = [
  '--color-background-inverted',
  '--color-background-error-inverted',
] as const;

export type InvertedSurfaceToken = (typeof INVERTED_SURFACE_TOKENS)[number];

export type MediaSide = 'dark' | 'light';

/**
 * The side a surface's content takes in one page mode: the side whose content
 * color reads better on its fill. Null when the fill is see-through or a
 * color cannot be read.
 */
export function invertedSideIn(
  resolved: Record<string, string>,
  token: string,
): MediaSide | null {
  const fill = parseColor(resolved[token] ?? '');
  if (fill === null || fill.a < 1) {
    return null;
  }
  // An on-color the compiler cannot read stands in as white or black text.
  // White is the dark side's text, and black is the light side's text. So
  // the surface's own lightness still picks the side.
  const side = pickInvertedSide(
    fill,
    null,
    parseColor(resolved['--color-on-dark'] ?? '') ?? WHITE,
    parseColor(resolved['--color-on-light'] ?? '') ?? BLACK,
  );
  return side === 'dark' || side === 'light' ? side : null;
}

/**
 * The sides a dark page needs beyond the light page's: for each inverted
 * surface whose dark-page side differs from its light-page side, the
 * dark-page side.
 */
export function darkPageSides(
  resolved: Record<MediaSide, Record<string, string>>,
): Set<MediaSide> {
  const sides = new Set<MediaSide>();
  for (const token of INVERTED_SURFACE_TOKENS) {
    const onLight = invertedSideIn(resolved.light, token);
    const onDark = invertedSideIn(resolved.dark, token);
    if (onLight !== null && onDark !== null && onLight !== onDark) {
      sides.add(onDark);
    }
  }
  return sides;
}

/**
 * The sides Core's default inverted surface (`--color-background-inverted`),
 * or another surface token, takes on a light page and on a dark page, or null
 * where a side cannot be read. Core's own tokens put it on the dark side on a light page and the
 * light side on a dark page.
 */
export function invertedSurfaceSides(
  resolved: Record<MediaSide, Record<string, string>>,
  token: string = '--color-background-inverted',
): Record<MediaSide, MediaSide> | null {
  const onLight = invertedSideIn(resolved.light, token);
  const onDark = invertedSideIn(resolved.dark, token);
  return onLight === null || onDark === null
    ? null
    : {light: onLight, dark: onDark};
}

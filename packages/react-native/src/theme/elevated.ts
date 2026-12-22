// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Elevated surfaces (iOS, dark mode): presented content draws one background level lighter than the page, as UIKit's
 * elevated user-interface level does (systemBackground black at the base level, #1C1C1E elevated; the secondary and
 * tertiary levels #2C2C2E and #3A3A3C). The library's drawn overlays (BottomSheet, InlineSheet, Popover and the drawn
 * menus, Dialog and AlertDialog) take level 1 when they paint opaque; the platform's glass paints are unchanged.
 *
 * The levels derive from each theme's own page colour (`backgroundBody`), so a theme keeps its palette: the page is
 * level 0, and each level above it adds UIKit's lightness step between its elevated greys (CIE L*, hue and chroma
 * kept). The neutral theme, whose dark page is UIKit's elevated systemBackground, lands on UIKit's greys. A level never
 * paints darker than the surface's own token, so a theme whose surface already sits higher keeps it; a colour it cannot
 * read keeps the token too. Light mode, Android, the web and in-page previews (a Popover or menu in flow, an inline
 * Dialog) keep the surface's own token. A theme pins literal values with `native.elevated.dark`.
 */
import {Platform} from 'react-native';
import type {ColorValue} from 'react-native';
import type {Astryx} from './internal/state';

/** UIKit's dark elevated background levels: systemBackground, secondarySystemBackground, tertiarySystemBackground. */
export const UIKIT_ELEVATED_DARK = [
  '#1c1c1eff',
  '#2c2c2eff',
  '#3a3a3cff',
] as const;

/** 1: presented content over the page (sheets, popovers, menus, dialogs); 2: content nested in it. */
export type ElevatedLevel = 1 | 2;

type Lab = [number, number, number];

function parseHex(color: ColorValue): [number, number, number] | null {
  if (typeof color !== 'string') {
    return null;
  }
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
  if (!match) {
    return null;
  }
  return [0, 2, 4].map(i => parseInt(match[1]!.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
}

const toLinear = (v: number) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const fromLinear = (v: number) =>
  v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
const WHITE = [0.95047, 1, 1.08883] as const;
const f = (t: number) =>
  t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116;
const fInv = (t: number) =>
  t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27);

/** sRGB hex → CIE L*a*b* (D65). */
export function toLab(color: ColorValue): Lab | null {
  const rgb = parseHex(color);
  if (!rgb) {
    return null;
  }
  const [r, g, b] = rgb.map(toLinear) as [number, number, number];
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / WHITE[0];
  const y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / WHITE[1];
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / WHITE[2];
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

function fromLab([l, a, b]: Lab): string {
  const fy = (l + 16) / 116;
  const x = fInv(fy + a / 500) * WHITE[0];
  const y = fInv(fy) * WHITE[1];
  const z = fInv(fy - b / 200) * WHITE[2];
  const rgb = [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.204 * y + 1.057 * z,
  ];
  const byte = (v: number) =>
    Math.round(Math.min(1, Math.max(0, fromLinear(v))) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${rgb.map(byte).join('')}ff`;
}

/** UIKit's lightness step from its elevated systemBackground to each level above it (CIE L*). */
const LEVEL_STEP: Record<ElevatedLevel, number> = {
  1: toLab(UIKIT_ELEVATED_DARK[1])![0] - toLab(UIKIT_ELEVATED_DARK[0])![0],
  2: toLab(UIKIT_ELEVATED_DARK[2])![0] - toLab(UIKIT_ELEVATED_DARK[0])![0],
};

/** The dark elevated level derived from a page colour (exported for tests and theme tooling). */
export function deriveElevated(
  page: ColorValue,
  level: ElevatedLevel,
): ColorValue {
  const lab = toLab(page);
  return lab
    ? fromLab([Math.min(100, lab[0] + LEVEL_STEP[level]), lab[1], lab[2]])
    : page;
}

/**
 * The background for a drawn overlay surface that paints opaque: `own` (the surface's token) everywhere but iOS dark
 * mode, where it is the theme's elevated level (`native.elevated.dark` when the theme pins one), never darker than `own`.
 */
export function elevatedSurface(
  a: Pick<Astryx, 'tokens' | 'mode' | 'elevatedDark'>,
  level: ElevatedLevel,
  own: ColorValue,
): ColorValue {
  if (Platform.OS !== 'ios' || a.mode !== 'dark') {
    return own;
  }
  const pinned = a.elevatedDark?.[level - 1];
  if (pinned !== undefined) {
    return pinned;
  }
  const page = a.tokens.color.backgroundBody;
  const ownLab = toLab(own);
  const pageLab = toLab(page);
  // A colour the lift cannot read (a platform colour handle, rgb()/hsl(), #rgb, a name: reachable through token
  // overrides) keeps the surface's own token, never the page colour.
  if (!ownLab || !pageLab) {
    return own;
  }
  const derived = deriveElevated(page, level);
  return ownLab[0] > toLab(derived)![0] ? own : derived;
}

/**
 * Every dark elevated level a theme can paint (its pinned values, else both levels derived from its dark page): theme
 * arithmetic, not literals, for checks that a surface only draws its theme's colours.
 */
export function elevatedSurfaceColors(theme: {
  readonly dark: {readonly color: {readonly backgroundBody: ColorValue}};
  readonly native?: {
    readonly elevated?: {readonly dark?: readonly [string, string]};
  };
}): ColorValue[] {
  const pinned = theme.native?.elevated?.dark;
  if (pinned) {
    return [...pinned];
  }
  const page = theme.dark.color.backgroundBody;
  return toLab(page) ? [deriveElevated(page, 1), deriveElevated(page, 2)] : [];
}

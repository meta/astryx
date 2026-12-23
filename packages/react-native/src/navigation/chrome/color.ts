// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Colour helpers for the navigators' chrome options: token hex for native bars, a small colour parser, WCAG luminance,
 * and the status-bar content style that contrasts with a fill. Pure functions. (Moved from
 * packages/react-native-navigation/src/core/color.ts, which keeps its copy until the apps migrate.)
 */
import type {ColorValue} from 'react-native';
import type {Astryx} from '../../theme/useAstryx';

/** Token hex is `#rrggbbaa`; UIKit and Android take it, but a fully opaque alpha is dropped so diffs stay readable. */
export function hex(value: ColorValue): ColorValue {
  return typeof value === 'string' &&
    /^#[0-9a-f]{8}$/i.test(value) &&
    value.slice(7).toLowerCase() === 'ff'
    ? value.slice(0, 7)
    : value;
}

export type RGB = {r: number; g: number; b: number};

/** `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb(…)` or `rgba(…)` as 0–255 channels; null for anything else. */
export function parseColor(value: ColorValue | undefined): RGB | null {
  if (typeof value !== 'string') {
    return null;
  }
  const color = value.trim().toLowerCase();
  const digits = /^#([0-9a-f]{3,8})$/.exec(color)?.[1];
  if (digits && [3, 4, 6, 8].includes(digits.length)) {
    const short = digits.length <= 4;
    const channel = (index: number) =>
      parseInt(
        short
          ? digits.charAt(index).repeat(2)
          : digits.slice(index * 2, index * 2 + 2),
        16,
      );
    return {r: channel(0), g: channel(1), b: channel(2)};
  }
  const functional = /^rgba?\(([^)]*)\)$/.exec(color)?.[1];
  if (functional) {
    const parts = functional
      .split(/[\s,/]+/)
      .filter(Boolean)
      .slice(0, 3)
      .map(Number);
    const [r, g, b] = parts;
    if (
      r !== undefined &&
      g !== undefined &&
      b !== undefined &&
      [r, g, b].every(Number.isFinite)
    ) {
      return {r, g, b};
    }
  }
  return null;
}

/** WCAG 2 relative luminance of an sRGB colour (0 black … 1 white). */
export function relativeLuminance({r, g, b}: RGB): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * The status-bar content that contrasts more with `surface`, in react-native-screens' words: `'light'` (light glyphs)
 * when white's contrast ratio against it beats black's, else `'dark'`. An unreadable colour follows the appearance.
 */
export function statusBarStyleOn(
  surface: ColorValue | undefined,
  mode: 'light' | 'dark',
): 'light' | 'dark' {
  const rgb = parseColor(surface);
  if (!rgb) {
    return mode === 'dark' ? 'light' : 'dark';
  }
  const luminance = relativeLuminance(rgb);
  const againstWhite = 1.05 / (luminance + 0.05);
  const againstBlack = (luminance + 0.05) / 0.05;
  return againstWhite > againstBlack ? 'light' : 'dark';
}

/**
 * The appearance the system chrome takes for this Astryx value: `'dark'` when the page fill the bars sit on is dark
 * (light status-bar glyphs read better on it), else `'light'` — from the fill's luminance, not the appearance, as the
 * status bar already does. Gothic paints a near-black page in light appearance too, so its glass tab bar, header
 * buttons and search field take the dark material there and its near-white accent stays legible. Both routers' native
 * stacks and native tabs read their theme's `dark` flag for that (`userInterfaceStyle` of the header config and the tab
 * host's `colorScheme`, which also picks the default tab bar blur), so each entry's navigation theme sets it from this.
 */
export function chromeAppearance(a: Astryx): 'light' | 'dark' {
  return statusBarStyleOn(a.tokens.color.backgroundBody, a.mode) === 'light'
    ? 'dark'
    : 'light';
}

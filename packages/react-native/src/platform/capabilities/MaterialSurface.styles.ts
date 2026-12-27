// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MaterialSurface styles: the only capabilities file with visual values. The translucent fallback is the surface's
 * own token fill with its alpha lowered per intensity. No Astryx token names a material alpha (upstream
 * `defineNativeTheme({material: 'translucent'})` names the mode, not a value), so these steps approximate UIKit's
 * system materials (ultra thin → thick) and are labelled an approximation in the README.
 */
import type {ColorValue} from 'react-native';
import type {MaterialIntensity} from './types';

export const MATERIAL_TRANSLUCENT_ALPHA: Readonly<
  Record<MaterialIntensity, number>
> = {
  ultraThin: 0.6,
  thin: 0.72,
  regular: 0.82,
  thick: 0.9,
  chrome: 0.94,
};

const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

/**
 * `color` (a token: `#rrggbb` or `#rrggbbaa`) at `alpha` times its own alpha. Anything else (a platform colour handle)
 * is returned unchanged: the fallback then stays opaque rather than guessing.
 */
export function translucentFill(color: ColorValue, alpha: number): ColorValue {
  if (typeof color !== 'string') {
    return color;
  }
  const match = HEX.exec(color);
  if (!match) {
    return color;
  }
  const own = match[2] !== undefined ? parseInt(match[2], 16) / 255 : 1;
  const next = Math.round(Math.max(0, Math.min(1, own * alpha)) * 255);
  return `#${match[1]}${next.toString(16).padStart(2, '0')}`;
}

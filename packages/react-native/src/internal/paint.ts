// Copyright (c) Meta Platforms, Inc. and affiliates.

// How a colour paints over another: the composited opaque colour, whether two paint the same, and their lightness step.
// Shared by the rules that pick a visible fill where a theme's token equals its backdrop (SearchField's `auto`, the
// selection fill): Neutral light's muted and selection colours are its page colour, Neutral dark's are its surface.
import {splitAlpha} from './nativeCapsule';
import {luminance} from '../theme/cssValues';

/**
 * `colour` as the opaque `#rrggbb` it paints over `backdrop` (alpha composited: a·colour + (1 − a)·backdrop); with no
 * readable backdrop (the backdrop itself), its colour without the alpha; null when `colour` is unreadable.
 */
export function opaqueOver(colour: unknown, backdrop: unknown): string | null {
  const top = typeof colour === 'string' ? splitAlpha(colour) : null;
  if (top === null) {
    return null;
  }
  if (top.alpha >= 0.999) {
    return top.opaque.toLowerCase();
  }
  const base = typeof backdrop === 'string' ? splitAlpha(backdrop) : null;
  if (base === null) {
    return top.opaque.toLowerCase();
  }
  const channels = (hex: string) =>
    [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
  const [a, b] = [channels(top.opaque), channels(base.opaque)];
  return `#${a
    .map((value, index) =>
      Math.round(top.alpha * value + (1 - top.alpha) * b[index]!)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Whether `colour`, composited over `backdrop`, paints the backdrop's own colour (hex forms of any length, rgb/rgba). */
export function paintsAsBackdrop(colour: unknown, backdrop: unknown): boolean {
  const over = opaqueOver(colour, backdrop);
  const under = opaqueOver(backdrop, undefined);
  if (over !== null && under !== null) {
    return over === under;
  }
  return colour === backdrop;
}

/** The CIE L* difference of two colours, `first` composited over `second` when translucent; 0 when either is unreadable. */
export function lightnessStep(first: unknown, second: unknown): number {
  const over = opaqueOver(first, second);
  const under = opaqueOver(second, undefined);
  if (over === null || under === null) {
    return 0;
  }
  const lightness = (hex: string) => {
    const y = luminance(hex);
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  };
  return Math.abs(lightness(over) - lightness(under));
}

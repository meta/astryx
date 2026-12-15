// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ColorValue} from '../theme/generated/Tokens';
import {paintsAsBackdrop} from './paint';
import type {Astryx} from '../theme/useAstryx';

/**
 * The fill of a selected row, chip or preset: the theme's selection colour (`accentMuted`, core's), or the pressed
 * overlay where that colour paints exactly the page or the surface it sits on, so a selection never vanishes into its
 * backdrop. The overlay is translucent, so it reads on both. No published theme needs the overlay today (Neutral's
 * accentMuted left the page and the surface in 0.7.25: #d4d4d4 light, #474747 dark); a theme that sets it to its page
 * or surface colour does.
 */
export function selectionFill(a: {
  readonly tokens: {
    readonly color: Pick<
      Astryx['tokens']['color'],
      'accentMuted' | 'backgroundBody' | 'backgroundSurface' | 'overlayPressed'
    >;
  };
}): ColorValue {
  const c = a.tokens.color;
  return paintsAsBackdrop(c.accentMuted, c.backgroundBody) ||
    paintsAsBackdrop(c.accentMuted, c.backgroundSurface)
    ? c.overlayPressed
    : c.accentMuted;
}

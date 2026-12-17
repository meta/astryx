// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/IconButton/internal/muted.ts
 * @input whether the button is muted (`surface="muted"`), the theme
 * @output IconButton's muted surface (LIBRARY ADDITION, a reference app's sheet title bar close): a 30 pt filled circle with a
 *   16 pt glyph in the secondary icon colour; its touch target reaches the platform floor through ButtonFrame's hit slop
 *   (the circle stays 30). It sits on a sheet (`backgroundPopover`), as the reference app's SheetChrome.closeFill: the fill
 *   is `backgroundMuted`, or `overlayPressed` where muted is faint on the sheet (Neutral dark, where muted is the sheet's
 *   colour; core defaults' translucent muted). Increase Contrast adds the glass circle's strong edge. iOS keeps the
 *   circle and glyph at one size at every text size (the large content viewer shows the name); Android grows them.
 * @position IconButton, with `surface="muted"`.
 */
import type {ViewStyle} from 'react-native';
import {lightnessStep} from '../../internal/paint';
import {AUTO_EDGE_BELOW} from '../../SearchField/internal/fill';
import {isIOS} from '../../platform/constants';
import type {ColorValue} from '../../theme/generated/Tokens';
import type {Astryx} from '../../theme/useAstryx';
import type {GlassSurface} from './glass';

/** The muted circle's side and its glyph (pt), as the reference app's sheet close (30 pt circle, 16 pt ×). */
export const MUTED_CIRCLE = 30;
export const MUTED_GLYPH = 16;

/**
 * The muted circle's fill on a sheet. Light: `backgroundMuted`, or `overlayPressed` where muted is faint on the sheet (a
 * lightness step under SearchField's faint-fill rule: core defaults' translucent muted). Dark: no fill, as the reference
 * app's sheet close draws in dark (a native reference app, iOS 26.2: only the × in iconSecondary on the sheet); Increase
 * Contrast still adds the edge.
 */
export function mutedFill(
  c: Pick<
    Astryx['tokens']['color'],
    'backgroundMuted' | 'backgroundPopover' | 'overlayPressed'
  >,
  mode: 'light' | 'dark',
): ColorValue | 'transparent' {
  if (mode === 'dark') {
    return 'transparent';
  }
  return lightnessStep(c.backgroundMuted, c.backgroundPopover) <
    AUTO_EDGE_BELOW[mode]
    ? c.overlayPressed
    : c.backgroundMuted;
}

/** The muted surface ButtonFrame draws (the same shape as the glass one, with no backdrop). */
export function mutedSurface(a: Astryx): {
  surface: GlassSurface;
  glyph: number;
} {
  const fixed = isIOS();
  const side = fixed
    ? MUTED_CIRCLE
    : Math.max(MUTED_CIRCLE, a.scaled(MUTED_CIRCLE));
  const sizeStyle: ViewStyle = {
    width: side,
    height: side,
    minWidth: side,
    minHeight: side,
    flexShrink: 0,
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderRadius: side / 2,
  };
  return {
    // Increase Contrast: the glass circle's strong edge (1 pt in the secondary text colour), as native buttons gain one.
    surface: {
      sizeStyle,
      backdrop: null,
      fill: {
        backgroundColor: mutedFill(a.tokens.color, a.mode),
        borderWidth: a.isIncreaseContrast ? a.tokens.size.borderWidth : 0,
        ...(a.isIncreaseContrast
          ? {borderColor: a.tokens.color.textSecondary}
          : null),
      },
      ink: a.tokens.color.iconSecondary,
      radius: side / 2,
    },
    glyph: fixed ? MUTED_GLYPH : a.scaled(MUTED_GLYPH),
  };
}

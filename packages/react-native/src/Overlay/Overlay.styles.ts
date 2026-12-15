// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Overlay styles. Scrim colours: `dark` is the theme's `color.overlay`; `light` is the theme's `color.onDark`
 * at the same alpha as `color.overlay` (no light-scrim token exists; derived, never a literal); `none` paints
 * nothing. Content on a dark or light scrim reads its colours through MediaTheme (the on-colours), so text
 * stays legible on either. Padding `space.s3`, gap between content items `space.s2`.
 * `scrimColors` is exported for presentation surfaces in later batches (Dialog, Drawer, BottomSheet backdrops)
 * so every scrim in the library resolves the same way.
 */
import type {Astryx} from '../theme/useAstryx';
import type {ColorValue} from '../theme/generated/Tokens';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';

/** `#rrggbbaa` colour `rgb` with the alpha byte of `alpha`. */
function withAlphaOf(rgb: ColorValue, alpha: ColorValue): ColorValue {
  return `#${rgb.slice(1, 7)}${alpha.slice(7, 9) || 'ff'}`;
}

export function scrimColors(a: Astryx): {dark: ColorValue; light: ColorValue} {
  const {overlay, onDark} = a.tokens.color;
  return {dark: overlay, light: withAlphaOf(onDark, overlay)};
}

export const useOverlayStyles = createStyles(a => {
  const {color, space, radius, size} = a.tokens;
  const scrims = scrimColors(a);
  return {
    root: {box: {overflow: 'hidden'}},
    scrim: {
      base: {position: 'absolute', padding: space.s3, gap: space.s2},
      fill: {top: 0, bottom: 0, start: 0, end: 0},
      bottom: {bottom: 0, start: 0, end: 0},
      top: {top: 0, start: 0, end: 0},
      dark: {backgroundColor: scrims.dark},
      light: {backgroundColor: scrims.light},
      none: {},
      hidden: {display: 'none'},
    },
    align: {
      start: {justifyContent: 'flex-start', alignItems: 'flex-start'},
      center: {justifyContent: 'center', alignItems: 'center'},
      end: {justifyContent: 'flex-end', alignItems: 'flex-end'},
    },
    /** Doc-site preview only: a media stand-in and a compact action (Button and AspectRatio ship in other batches). */
    sample: {
      media: {
        width: space.s12 * 6,
        aspectRatio: 16 / 9,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: color.accent,
        borderRadius: radius.container,
      },
      mediaText: {color: color.onAccent},
      photo: {
        width: space.s12 * 6,
        aspectRatio: 16 / 9,
        borderRadius: radius.container,
        overflow: 'hidden',
      },
      photoImage: {width: '100%', height: '100%'},
      /** The reveal-on-hover example: the hidden and the revealed look, one above the other. */
      stack: {gap: space.s3},
      action: {
        minHeight: MIN_TOUCH_TARGET,
        minWidth: MIN_TOUCH_TARGET,
        justifyContent: 'center',
        paddingHorizontal: space.s3,
        borderRadius: radius.element,
        borderWidth: size.borderWidth,
        borderColor: color.textPrimary,
      },
      actionText: {color: color.textPrimary},
      caption: {color: color.textPrimary},
    },
  };
});

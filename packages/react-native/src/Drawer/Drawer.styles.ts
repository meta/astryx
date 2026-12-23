// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Drawer styles. Panel: full height, flush with three window edges (square corners), `color.backgroundSurface`,
 * `shadow.high`, a `size.borderWidth` inner-edge border in `a.border()`. Width (core Drawer.doc.mjs; the `width` prop
 * itself is web-only, a number/CSS-length union): the default budget 400, and below the 640 mobile breakpoint at most
 * the window less a 56 reveal of the page behind (`experimental.isFullWidthOnMobile`: the whole width).
 * Content padding: the theme's container inset `space.s4` (core default) or the `padding` step. Scrim: Overlay's
 * `scrimColors(a).dark`.
 */
import {scrimColors} from '../Overlay/Overlay.styles';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';

/** Core Drawer.doc.mjs: width budget, mobile breakpoint and the page reveal kept below it. */
export const DRAWER_METRICS = {
  width: 400,
  mobileBreakpoint: 640,
  reveal: 56,
} as const;

export const useDrawerStyles = createStyles(a => {
  const {color, space, size, shadow} = a.tokens;
  return {
    host: {
      fill: {flex: 1},
      layer: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
      inPlace: {alignSelf: 'stretch'},
    },
    scrim: {
      box: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
      paint: {backgroundColor: scrimColors(a).dark},
    },
    panel: {
      box: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        backgroundColor: color.backgroundSurface,
        ...shadowStyle(shadow.high),
      },
      start: {
        start: 0,
        borderEndWidth: size.borderWidth,
        borderEndColor: a.border(),
      },
      end: {
        end: 0,
        borderStartWidth: size.borderWidth,
        borderStartColor: a.border(),
      },
      inPlace: {
        position: 'relative',
        alignSelf: 'stretch',
        backgroundColor: color.backgroundSurface,
        borderWidth: size.borderWidth,
        borderColor: a.border(),
      },
    },
    body: {
      fill: {flex: 1},
      padding: {padding: space.s4},
    },
    /** Doc-site examples only. */
    sample: {column: {gap: space.s3, alignItems: 'flex-start'}},
  };
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollbarPresentation.stylex.ts
 * @input Uses StyleX and the theme color tokens
 * @output Exports `scrollbarPresentationStyles`: `native`, the colors of a
 *   native scrollbar, and `drawnTrack` and `drawnThumb`, the presentation
 *   for a scrollbar that a component draws itself
 * @position The one place the scrollbar presentation lives. ScrollableArea's
 *   viewport takes `native`. Lab's InfinityScrollbar takes the drawn styles.
 */

import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';

// Keep each media query a literal key. An app's own Babel config can turn a
// computed key into a helper call, and StyleX cannot evaluate that call.
export const scrollbarPresentationStyles = stylex.create({
  native: {
    scrollbarColor: {
      default: `${colorVars['--color-neutral']} transparent`,
      // Touch screens keep the platform's own scroll indicator, which iOS
      // shows only while scrolling, as UIScrollView does. A custom colour
      // turns it into a faint bar that also shows in the gap a pull opens.
      '@media (pointer: coarse)': 'auto',
      '@media (forced-colors: active)': 'auto',
    },
  },
  // A drawn scrollbar has no platform indicator to give way to. Under a
  // coarse pointer, a finger pans the content instead. The bar then takes no
  // touches and shows only while it has keyboard focus. It stays in the
  // accessibility tree, so a screen reader can still adjust it.
  drawnTrack: {
    backgroundColor: 'transparent',
    pointerEvents: {default: null, '@media (pointer: coarse)': 'none'},
  },
  // A drawn thumb is page content, so it must meet the 3:1 non-text contrast
  // that the browser's own scrollbar is exempt from. The control edge color
  // holds 3:1 against the surface and the page body in every theme.
  drawnThumb: {
    backgroundColor: {
      default: colorVars['--color-border-control'],
      '@media (forced-colors: active)': 'CanvasText',
    },
    forcedColorAdjust: {
      default: null,
      '@media (forced-colors: active)': 'none',
    },
    opacity: {
      default: null,
      '@media (pointer: coarse)': {default: 0, ':focus-visible': 1},
    },
  },
});

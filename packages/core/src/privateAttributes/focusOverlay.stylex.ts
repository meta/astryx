// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file focusOverlay.stylex.ts
 * @input Uses StyleX and the shared focus tokens
 * @output focusVisibleOverlay: the shared focus ring for an element's own
 *   keyboard focus, drawn by an ::after overlay above its content
 * @position Internal ring owner, beside focusOutline.stylex and
 *   focusOwner.stylex; a module of its own so only a page that draws it
 *   carries it
 */

import * as stylex from '@stylexjs/stylex';
import {focusVars} from '../theme/tokens.stylex';

const styles = stylex.create({
  // The ring is inset by its own width, so the screen's edges never cut it
  // off, and sits above the content's own layers, such as a bottom sheet's
  // floating handle bar. The element must be positioned and must not use
  // ::after.
  focusVisibleOverlay: {
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      zIndex: 2,
      pointerEvents: 'none',
      borderRadius: 'inherit',
      outlineWidth: {
        default: null,
        ':focus-visible': focusVars['--focus-outline-width'],
      },
      outlineStyle: {
        default: 'none',
        ':focus-visible': focusVars['--focus-outline-style'],
      },
      outlineColor: {
        default: null,
        ':focus-visible': focusVars['--focus-outline-color'],
      },
      outlineOffset: {
        default: null,
        ':focus-visible': `calc(-1 * ${focusVars['--focus-outline-width']})`,
      },
    },
  },
});

export const focusVisibleOverlay = styles.focusVisibleOverlay;

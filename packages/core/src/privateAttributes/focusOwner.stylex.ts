// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/focusOwner.stylex.ts
 * @input focus ring tokens
 * @output focusWithinOwner, the ring a wrapper draws only while its primary
 *   control has keyboard focus, and focusOwnerProps, which mark that control.
 *   focusOwnerGroupProps mark, with the same attribute, a layout cell that
 *   holds the control one level down
 * @position Owner module of the private focus-owner attribute: the only file
 *   that writes its name or its selector. Core wrappers spread these exports.
 *   No package entry exports it.
 */

import * as stylex from '@stylexjs/stylex';
import {focusVars} from '../theme/tokens.stylex';

/** Spread on the wrapper's primary control: the control the ring is for. */
export const focusOwnerProps = {'data-astryx-focus-owner': ''} as const;

/**
 * Spread on a layout cell that holds the primary control one level down, such
 * as Item's content cell beside a list marker, so the wrapper ring still
 * reaches the control. focusWithinOwner reads it; the overlay ring does not.
 */
export const focusOwnerGroupProps = {
  'data-astryx-focus-owner': 'group',
} as const;

const OWNER_FOCUSED =
  ':has(> [data-astryx-focus-owner]:focus-visible, > [data-astryx-focus-owner="group"] > [data-astryx-focus-owner]:focus-visible)';

const statusFocusColor = {
  default: focusVars['--focus-outline-color'],
  '@media (forced-colors: active)': 'Highlight',
} as const;

// Rings only for the wrapper's own marked control: a direct child, or a child of
// a marked cell. Every other control rings itself, and a nested component's
// owner never rings this wrapper. Every condition of each
// property, rest state included, is here: a caller spreading this style does
// not set these properties again on the same element. Written as longhands,
// like focusOutlineStyles, so a base style cannot erase them through `outline`.
const styles = stylex.create({
  focusWithinOwner: {
    outlineWidth: {
      default: '0',
      [OWNER_FOCUSED]: focusVars['--focus-outline-width'],
    },
    outlineStyle: {
      default: 'none',
      [OWNER_FOCUSED]: focusVars['--focus-outline-style'],
    },
    outlineColor: {
      default: null,
      [OWNER_FOCUSED]: focusVars['--focus-outline-color'],
    },
    outlineOffset: {
      default: '0',
      [OWNER_FOCUSED]: focusVars['--focus-outline-offset'],
    },
  },
  statusOutlineColor: {
    outlineColor: {default: null, [OWNER_FOCUSED]: statusFocusColor},
  },
  statusEdge: {
    borderColor: {
      default: 'var(--_status-text-entry-border)',
      [OWNER_FOCUSED]: statusFocusColor,
    },
    outlineOffset: {
      default: '0',
      [OWNER_FOCUSED]: `calc(-1 * ${focusVars['--focus-outline-width']})`,
    },
  },
  // The same ring, drawn as an overlay pseudo-element above the wrapper's
  // content and inset by the ring's width, for a marked control whose own
  // painting would cover a ring on the wrapper: a scroller with an edge-fade
  // mask is its own stacking context. The wrapper must be positioned and must
  // not use ::after.
  focusWithinOwnerOverlay: {
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      borderRadius: 'inherit',
      outlineWidth: {
        default: null,
        ':has(> [data-astryx-focus-owner]:focus-visible)':
          focusVars['--focus-outline-width'],
      },
      outlineStyle: {
        default: 'none',
        ':has(> [data-astryx-focus-owner]:focus-visible)':
          focusVars['--focus-outline-style'],
      },
      outlineColor: {
        default: null,
        ':has(> [data-astryx-focus-owner]:focus-visible)':
          focusVars['--focus-outline-color'],
      },
      outlineOffset: {
        default: null,
        ':has(> [data-astryx-focus-owner]:focus-visible)': `calc(-1 * ${focusVars['--focus-outline-width']})`,
      },
    },
  },
});

/** The wrapper's focus ring. */
export const focusWithinOwner = styles.focusWithinOwner;

/** A status field uses the same owner's outline, with system Highlight. */
export const focusWithinOwnerStatus = [
  styles.focusWithinOwner,
  styles.statusOutlineColor,
] as const;

/** Move that outline to the border when another visible status cue stays. */
export const focusWithinOwnerStatusEdge = styles.statusEdge;

/** The wrapper's focus ring, drawn above the wrapper's content. */
export const focusWithinOwnerOverlay = styles.focusWithinOwnerOverlay;

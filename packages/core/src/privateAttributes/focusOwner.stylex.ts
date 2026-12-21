// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/focusOwner.stylex.ts
 * @input focus ring tokens
 * @output focusWithinOwner, the ring a wrapper draws only while its primary
 *   control has keyboard focus, and focusOwnerProps, which mark that control.
 *   focusOwnerGroupProps mark, with the same attribute, a layout cell that
 *   holds the control one level down; markedFocusOwner reads a wrapper's
 *   marked control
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

/**
 * The primary control a wrapper marks with focusOwnerProps: a direct child of
 * `wrapper`, or a child of its marked layout cell. Null when it marks none.
 */
export function markedFocusOwner(wrapper: Element): Element | null {
  // Reads children only. A selector query would visit the whole subtree, and
  // a caller can ask this of every ancestor of many elements.
  for (const child of wrapper.children) {
    const mark = child.getAttribute('data-astryx-focus-owner');
    if (mark === '') {
      return child;
    }
    if (mark === 'group') {
      for (const grandchild of child.children) {
        if (grandchild.getAttribute('data-astryx-focus-owner') === '') {
          return grandchild;
        }
      }
    }
  }
  return null;
}

const OWNER_FOCUSED =
  ':has(> [data-astryx-focus-owner]:focus-visible, > [data-astryx-focus-owner="group"] > [data-astryx-focus-owner]:focus-visible)';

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

/** The wrapper's focus ring, drawn above the wrapper's content. */
export const focusWithinOwnerOverlay = styles.focusWithinOwnerOverlay;

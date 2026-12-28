// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/focusOwner.stylex.ts
 * @input focus ring, color and shadow tokens
 * @output focusWithinOwner and focusVisibleOrWithinOwner, the ring a wrapper
 *   draws while its marked control has keyboard focus; focusOwnerProps and
 *   focusOwnerGroupProps, the marks; fieldBoxProps and fieldEditorProps, which
 *   mark a status field's box and editor; and fieldStatusFocusStyles, the
 *   status focus paint a box draws while its own editor has focus
 * @position Owner module of the private focus-owner attribute: the only file
 *   that writes its name or its selector. Core wrappers spread these exports.
 *   No package entry exports it.
 */

import * as stylex from '@stylexjs/stylex';
import {colorVars, focusVars, shadowVars} from '../theme/tokens.stylex';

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
 * Spread on a status field's editor: the input, text area or trigger that
 * holds the field's value. The field's status focus paint follows only this
 * element, so a clear, calendar or status button inside the field shows only
 * its own indicator.
 */
export const fieldEditorProps = {
  'data-astryx-focus-owner': 'field-editor',
} as const;

/**
 * Spread on a status field's painted box. A box owns only the editors that no
 * nested box holds. So a Core field inside another field draws only its own
 * focus paint, as in a field's `endContent`.
 */
export const fieldBoxProps = {
  'data-astryx-focus-owner': 'field-box',
} as const;

/** Spread on a painted box that is its own tab stop, such as a collapsed Tokenizer. */
export const fieldBoxEditorProps = {
  'data-astryx-focus-owner': 'field-box field-editor',
} as const;

const FIELD_EDITOR = '[data-astryx-focus-owner~="field-editor"]';
const FIELD_BOX = '[data-astryx-focus-owner~="field-box"]';
// A marked box paints while one of its own editors has focus. Its own
// editors are the ones no nested box holds, or the box itself when it is the
// tab stop. Any focus counts: a typed editor matches :focus on a click too.
// The mark may sit on a wrapper whose button takes focus, such as a
// Typeahead's value token.
const EDITOR_FOCUSED = `:is(${FIELD_BOX}):is(:has(${FIELD_EDITOR}:focus-within):not(:has(${FIELD_BOX} ${FIELD_EDITOR}:focus-within)), ${FIELD_EDITOR}:focus)`;
// A field that is not a marked box, such as a custom field built on the
// exported status styles, keeps its focus paint for any focus inside it.
const UNMARKED_FIELD_FOCUSED = `:not(${FIELD_BOX}):focus-within`;
const STATUS_HOVER =
  ':hover:not(:focus-within):where(:not(:disabled,[aria-disabled="true"]))';
const STATUS_FOCUS_RING =
  `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}` as const;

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
  // The same ring for a wrapper that takes focus itself, such as a link-root
  // row. It rings while it has keyboard focus or while its marked control has
  // it.
  focusVisibleOrWithinOwner: {
    outlineWidth: {
      default: '0',
      ':focus-visible': focusVars['--focus-outline-width'],
      [OWNER_FOCUSED]: focusVars['--focus-outline-width'],
    },
    outlineStyle: {
      default: 'none',
      ':focus-visible': focusVars['--focus-outline-style'],
      [OWNER_FOCUSED]: focusVars['--focus-outline-style'],
    },
    outlineColor: {
      default: null,
      ':focus-visible': focusVars['--focus-outline-color'],
      [OWNER_FOCUSED]: focusVars['--focus-outline-color'],
    },
    outlineOffset: {
      default: '0',
      ':focus-visible': focusVars['--focus-outline-offset'],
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

// The status border stays on focus; the inset ring is the only focus sign,
// and forced colors, which drop the ring, show a Highlight border instead.
const statusFocus = stylex.create({
  borderWarning: {
    borderColor: {
      default: colorVars['--color-border-warning'],
      [EDITOR_FOCUSED]: {
        default: colorVars['--color-border-warning'],
        '@media (forced-colors: active)': 'Highlight',
      },
      [UNMARKED_FIELD_FOCUSED]: {
        default: colorVars['--color-border-warning'],
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    '--_field-focus-border': {
      default: 'initial',
      [EDITOR_FOCUSED]: {
        default: 'initial',
        '@media (forced-colors: active)': 'Highlight',
      },
      [UNMARKED_FIELD_FOCUSED]: {
        default: 'initial',
        '@media (forced-colors: active)': 'Highlight',
      },
    },
  },
  borderError: {
    borderColor: {
      default: colorVars['--color-border-error'],
      [EDITOR_FOCUSED]: {
        default: colorVars['--color-border-error'],
        '@media (forced-colors: active)': 'Highlight',
      },
      [UNMARKED_FIELD_FOCUSED]: {
        default: colorVars['--color-border-error'],
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    '--_field-focus-border': {
      default: 'initial',
      [EDITOR_FOCUSED]: {
        default: 'initial',
        '@media (forced-colors: active)': 'Highlight',
      },
      [UNMARKED_FIELD_FOCUSED]: {
        default: 'initial',
        '@media (forced-colors: active)': 'Highlight',
      },
    },
  },
  borderSuccess: {
    borderColor: {
      default: colorVars['--color-border-success'],
      [EDITOR_FOCUSED]: {
        default: colorVars['--color-border-success'],
        '@media (forced-colors: active)': 'Highlight',
      },
      [UNMARKED_FIELD_FOCUSED]: {
        default: colorVars['--color-border-success'],
        '@media (forced-colors: active)': 'Highlight',
      },
    },
    '--_field-focus-border': {
      default: 'initial',
      [EDITOR_FOCUSED]: {
        default: 'initial',
        '@media (forced-colors: active)': 'Highlight',
      },
      [UNMARKED_FIELD_FOCUSED]: {
        default: 'initial',
        '@media (forced-colors: active)': 'Highlight',
      },
    },
  },
  ringWarning: {
    boxShadow: {
      default: 'none',
      [STATUS_HOVER]: {
        '@media (hover: hover)': shadowVars['--shadow-inset-warning'],
      },
      [EDITOR_FOCUSED]: STATUS_FOCUS_RING,
      [UNMARKED_FIELD_FOCUSED]: STATUS_FOCUS_RING,
    },
    '--_field-focus-ring': {
      default: 'initial',
      [EDITOR_FOCUSED]: STATUS_FOCUS_RING,
      [UNMARKED_FIELD_FOCUSED]: STATUS_FOCUS_RING,
    },
  },
  ringError: {
    boxShadow: {
      default: 'none',
      [STATUS_HOVER]: {
        '@media (hover: hover)': shadowVars['--shadow-inset-error'],
      },
      [EDITOR_FOCUSED]: STATUS_FOCUS_RING,
      [UNMARKED_FIELD_FOCUSED]: STATUS_FOCUS_RING,
    },
    '--_field-focus-ring': {
      default: 'initial',
      [EDITOR_FOCUSED]: STATUS_FOCUS_RING,
      [UNMARKED_FIELD_FOCUSED]: STATUS_FOCUS_RING,
    },
  },
  ringSuccess: {
    boxShadow: {
      default: 'none',
      [STATUS_HOVER]: {
        '@media (hover: hover)': shadowVars['--shadow-inset-success'],
      },
      [EDITOR_FOCUSED]: STATUS_FOCUS_RING,
      [UNMARKED_FIELD_FOCUSED]: STATUS_FOCUS_RING,
    },
    '--_field-focus-ring': {
      default: 'initial',
      [EDITOR_FOCUSED]: STATUS_FOCUS_RING,
      [UNMARKED_FIELD_FOCUSED]: STATUS_FOCUS_RING,
    },
  },
});

/**
 * A status field's focus paint, keyed by status type: `border` keeps the
 * status border and turns it Highlight in forced colors, `ring` adds the
 * status hover shadow and the inset focus ring. Both apply while the marked
 * editor has focus, or, in a field that marks no editor, while anything
 * inside it has focus.
 */
export const fieldStatusFocusStyles = {
  border: {
    warning: statusFocus.borderWarning,
    error: statusFocus.borderError,
    success: statusFocus.borderSuccess,
  },
  ring: {
    warning: statusFocus.ringWarning,
    error: statusFocus.ringError,
    success: statusFocus.ringSuccess,
  },
} as const;

/** The wrapper's focus ring. */
export const focusWithinOwner = styles.focusWithinOwner;

/**
 * The wrapper's focus ring, also drawn while the wrapper itself has keyboard
 * focus.
 */
export const focusVisibleOrWithinOwner = styles.focusVisibleOrWithinOwner;

/** The wrapper's focus ring, drawn above the wrapper's content. */
export const focusWithinOwnerOverlay = styles.focusWithinOwnerOverlay;

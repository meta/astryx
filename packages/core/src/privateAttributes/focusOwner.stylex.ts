// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file privateAttributes/focusOwner.stylex.ts
 * @input Shared focus outline and field focus paint
 * @output Wrapper focus styles and the props that mark the primary control
 *   or the layout cell that contains it one level down
 * @position Owner of the private focus-owner attribute and selector.
 *   No package entry exports it.
 */

import * as stylex from '@stylexjs/stylex';
import {colorVars, focusVars, shadowVars} from '../theme/tokens.stylex';
import {fieldFocusPaint} from '../utils/focusOutline.stylex';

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

const DIRECT_OWNER_FOCUSED = ':has(> [data-astryx-focus-owner]:focus-visible)';
const OWNER_FOCUSED =
  ':has(> [data-astryx-focus-owner]:focus-visible, > [data-astryx-focus-owner="group"] > [data-astryx-focus-owner]:focus-visible)';

const statusHoverPaint = {
  default: 'none',
  ':hover:not(:focus-within):where(:not(:disabled,[aria-disabled="true"]))': {
    '@media (hover: hover)': 'var(--_status-text-entry-hover-shadow)',
  },
} as const;
const STATUS_BORDER = 'var(--_status-text-entry-border)';
const FOCUSED_SHADOW = `${fieldFocusPaint.shadowGeometry} ${colorVars['--color-accent-muted']}`;
const STATUS_ICON = '.astryx-input-status-icon';
// TextArea groups its status affordance and spinner in an end slot.
const OWNER_FOCUSED_WITHOUT_ICON = `${DIRECT_OWNER_FOCUSED}:not(:has(> ${STATUS_ICON}, > button > ${STATUS_ICON}, > span > ${STATUS_ICON}, > span > button > ${STATUS_ICON}))`;
const statusBorderPaint = {
  default: STATUS_BORDER,
  [DIRECT_OWNER_FOCUSED]: {
    default: `var(--status-field-focus-color, ${STATUS_BORDER})`,
    '@media (forced-colors: active)': fieldFocusPaint.forcedBorder,
  },
} as const;
const statusShadowPaint = {
  ...statusHoverPaint,
  [DIRECT_OWNER_FOCUSED]: FOCUSED_SHADOW,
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
  statusError: {
    '--_status-text-entry-border': colorVars['--color-border-error'],
    '--_status-text-entry-hover-shadow': shadowVars['--shadow-inset-error'],
  },
  statusWarning: {
    '--_status-text-entry-border': colorVars['--color-border-warning'],
    '--_status-text-entry-hover-shadow': shadowVars['--shadow-inset-warning'],
  },
  statusSuccess: {
    '--_status-text-entry-border': colorVars['--color-border-success'],
    '--_status-text-entry-hover-shadow': shadowVars['--shadow-inset-success'],
  },
  resetStatusFocusTreatment: {
    '--status-field-focus-color': 'initial',
    '--_status-field-focus-shadow': 'initial',
    '--_status-field-focus-outline-style': 'initial',
    '--_status-field-focus-forced-border': 'initial',
  },
  statusWithMessage: {
    borderColor: statusBorderPaint,
    boxShadow: statusShadowPaint,
  },
  statusWithoutMessage: {
    borderColor: {
      ...statusBorderPaint,
      [OWNER_FOCUSED_WITHOUT_ICON]: {
        default: STATUS_BORDER,
        '@media (forced-colors: active)': `var(--_status-field-focus-forced-border, ${fieldFocusPaint.forcedBorder})`,
      },
    },
    boxShadow: {
      ...statusShadowPaint,
      [OWNER_FOCUSED_WITHOUT_ICON]: `var(--_status-field-focus-shadow, ${FOCUSED_SHADOW})`,
    },
    outlineStyle: {
      default: 'none',
      [OWNER_FOCUSED_WITHOUT_ICON]:
        'var(--_status-field-focus-outline-style, none)',
    },
    outlineWidth: {
      default: '0',
      [OWNER_FOCUSED_WITHOUT_ICON]: focusVars['--focus-outline-width'],
    },
    outlineColor: {
      default: null,
      [OWNER_FOCUSED_WITHOUT_ICON]: {
        default: focusVars['--focus-outline-color'],
        '@media (forced-colors: active)': fieldFocusPaint.forcedBorder,
      },
    },
    outlineOffset: {
      default: '0',
      [OWNER_FOCUSED_WITHOUT_ICON]: focusVars['--focus-outline-offset'],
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

export const fieldStatusFocusDefaults = styles.resetStatusFocusTreatment;

export const focusWithinOwnerStatus = {
  paint: {
    error: styles.statusError,
    warning: styles.statusWarning,
    success: styles.statusSuccess,
  },
  message: styles.statusWithMessage,
  iconOrNone: styles.statusWithoutMessage,
} as const;

/** The wrapper's focus ring, drawn above the wrapper's content. */
export const focusWithinOwnerOverlay = styles.focusWithinOwnerOverlay;

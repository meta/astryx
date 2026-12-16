// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file statusTextEntryFocus.stylex.ts
 * @input A standalone text editor's status and visible status placement
 * @output Status hover paint and one focus indicator for the primary editor
 * @position Internal TextInput, TextArea, and pointer DateInput paint; not a package export
 */

import * as stylex from '@stylexjs/stylex';
import {
  focusWithinOwnerStatus,
  focusWithinOwnerStatusEdge,
} from '../privateAttributes/focusOwner.stylex';
import {colorVars, shadowVars} from '../theme/tokens.stylex';
import type {FieldStatusPlacement} from './fieldStatusPlacement';
import type {InputStatus} from './types';

const HOVER =
  ':hover:not(:focus-within):where(:not(:disabled,[aria-disabled="true"]))';

const styles = stylex.create({
  rest: {borderColor: 'var(--_status-text-entry-border)'},
  error: {
    '--_status-text-entry-border': colorVars['--color-border-error'],
    boxShadow: {
      default: 'none',
      [HOVER]: {'@media (hover: hover)': shadowVars['--shadow-inset-error']},
    },
  },
  warning: {
    '--_status-text-entry-border': colorVars['--color-border-warning'],
    boxShadow: {
      default: 'none',
      [HOVER]: {'@media (hover: hover)': shadowVars['--shadow-inset-warning']},
    },
  },
  success: {
    '--_status-text-entry-border': colorVars['--color-border-success'],
    boxShadow: {
      default: 'none',
      [HOVER]: {'@media (hover: hover)': shadowVars['--shadow-inset-success']},
    },
  },
});

export function statusTextEntryFocusStyles(
  status: InputStatus,
  placement: FieldStatusPlacement,
  hasStatusIcon: boolean,
) {
  // Field hides tooltip messages. A detached message is shown beside the
  // control; an announcement alone must not take the status border away.
  const showsCue =
    hasStatusIcon ||
    (placement !== 'tooltip' && Boolean(status.message?.trim()));
  return [
    styles.rest,
    styles[status.type],
    focusWithinOwnerStatus,
    showsCue && focusWithinOwnerStatusEdge,
  ] as const;
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file statusTextEntryFocus.stylex.ts
 * @input A standalone text editor's status and visible message placement
 * @output Status paint scoped to the primary editor's focus
 * @position Internal TextInput, TextArea, and pointer DateInput paint; not a package export
 */

import {focusWithinOwnerStatus} from '../privateAttributes/focusOwner.stylex';
import type {FieldStatusPlacement} from './fieldStatusPlacement';
import type {InputStatus} from './types';

export function statusTextEntryFocusStyles(
  status: InputStatus,
  placement: FieldStatusPlacement,
) {
  const hasVisibleMessage =
    placement !== 'tooltip' && Boolean(status.message?.trim());
  return [
    focusWithinOwnerStatus.paint[status.type],
    hasVisibleMessage
      ? focusWithinOwnerStatus.message
      : focusWithinOwnerStatus.iconOrNone,
  ] as const;
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file clearableRadioSpace.ts
 * @input A Space keydown on a radio in a group that a click on the checked
 *   radio clears
 * @output handleClearableRadioSpace, the Space step that RadioListItem and
 *   SelectableCard share
 * @position Internal helper; not exported from the package
 */

import type {KeyboardEvent} from 'react';

/**
 * Handles a Space keydown on a radio in a clearable group. The browser sends
 * no click for Space on a checked radio, so Space on it sends one, and the
 * clear follows the click. A held Space repeats its keydown, and its keyup
 * would click again and pick the radio back, so the repeats are taken. The
 * caller passes only a Space keydown that is not part of an input method
 * composition.
 */
export function handleClearableRadioSpace(
  event: KeyboardEvent<HTMLInputElement>,
  isChecked: boolean,
): void {
  if (event.repeat) {
    event.preventDefault();
  } else if (isChecked) {
    event.preventDefault();
    event.currentTarget.click();
  }
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file clearableRadioKey.ts
 * @input A keydown on a native radio in a group whose checked radio clears
 * @output clearableRadioSpace: sends the click that clears on Space, and takes
 *   a held Space's repeats
 * @position Shared by RadioListItem and SelectableCard.
 */

import type {KeyboardEvent} from 'react';

/**
 * Space on the checked radio of a clearable group. The browser sends no click
 * for Space on a checked radio, so this sends one, and the clear follows the
 * click. A held Space repeats its keydown, and its keyup would click again and
 * pick the radio back. So every repeat is taken.
 */
export function clearableRadioSpace(
  event: KeyboardEvent<HTMLInputElement>,
  clearsWhenChecked: boolean,
): void {
  if (event.key !== ' ') {
    return;
  }
  if (event.repeat) {
    event.preventDefault();
  } else if (clearsWhenChecked) {
    event.preventDefault();
    event.currentTarget.click();
  }
}

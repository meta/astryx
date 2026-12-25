// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cancelHeldEnter.ts
 * @input A keydown on a component's own native button
 * @output cancelHeldEnter, which cancels the auto-repeat of a held Enter
 * @position Internal helper for components that draw a native button without
 *   Button; not exported from the package
 */

import type {KeyboardEvent} from 'react';

/**
 * A browser clicks a native button on every Enter keydown, and a held key
 * auto-repeats its keydown. Cancelling the repeats keeps a held Enter one press.
 * Space needs nothing here, because a native button clicks once, on its release.
 */
export function cancelHeldEnter(event: KeyboardEvent): void {
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault();
  }
}

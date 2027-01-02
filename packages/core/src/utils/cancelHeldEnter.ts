// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cancelHeldEnter.ts
 * @input A keydown on a component's own native button or link
 * @output cancelHeldEnter, which cancels the auto-repeat of a held Enter
 * @position Internal helper for Button and for components that draw their own
 *   native button; not exported from the package
 */

import type {KeyboardEvent} from 'react';

/**
 * A browser clicks a native button, or follows a link, on every Enter keydown,
 * and a held key auto-repeats its keydown. Cancelling the repeats keeps a held
 * Enter one press.
 * Space needs nothing here, because a native button clicks once, on its release.
 */
export function cancelHeldEnter(event: KeyboardEvent): void {
  if (event.key === 'Enter' && event.repeat) {
    event.preventDefault();
  }
}

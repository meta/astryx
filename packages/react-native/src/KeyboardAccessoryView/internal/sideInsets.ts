// Copyright (c) Meta Platforms, Inc. and affiliates.

// Library-internal (no public export): the keyboard accessory's side padding, one value at rest and one under the
// keyboard (ChatLayout's restingDockInset), chosen by the branch of the accessory's bottom padding.
import React from 'react';

/**
 * Side padding the enclosing layout asks the accessory to add to its frame, one
 * value while the keyboard does not cover the frame (`resting`) and one while it does (`keyboard`) — ChatLayout's
 * `restingDockInset` against its `dockInset` (the part beyond what its own column pads). Chosen by the same branch as
 * the bottom padding (keyboardAccessoryCovers), so it lands in the keyboard change's one padding commit, which the iOS
 * native dock compensates: only the content's width changes there, nothing is toggled on a keyboard event of its own
 * and nothing outside the frame (the transcript) is laid out again. Not applied with Android's native dock (the
 * keyboard value stays in both states, as `keyboardGap` is not applied there).
 */
export type AccessorySideInsets = {
  readonly resting: number;
  readonly keyboard: number;
};
export const AccessorySideInsetContext =
  React.createContext<AccessorySideInsets | null>(null);
AccessorySideInsetContext.displayName = 'AstryxAccessorySideInsetContext';

/**
 * Whether the frame's padding is the keyboard's (a docked keyboard covers the focused frame) rather than the rest: the
 * branch keyboardAccessoryBottom takes. The side inset (AccessorySideInsetContext) is chosen by the same branch, so it
 * lands in the same padding commit.
 */
export function keyboardAccessoryCovers({
  keyboard,
  isFocused,
  isKeyboardDocked = false,
}: {
  keyboard: number;
  isFocused: boolean;
  isKeyboardDocked?: boolean;
}): boolean {
  if (!isFocused) {
    return false;
  }
  return isKeyboardDocked || keyboard > 0;
}

/**
 * The frame's horizontal padding from AccessorySideInsetContext: `keyboard` while the keyboard's padding applies
 * (keyboardAccessoryCovers), else `resting`; 0 without the context. `ignoresResting` (Android's native dock, whose
 * padding lands on its own schedule after the IME has moved): the keyboard value in both states.
 */
export function keyboardAccessorySide({
  sides,
  covers,
  ignoresResting = false,
}: {
  sides: AccessorySideInsets | null;
  covers: boolean;
  ignoresResting?: boolean;
}): number {
  if (sides === null) {
    return 0;
  }
  const value = covers || ignoresResting ? sides.keyboard : sides.resting;
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

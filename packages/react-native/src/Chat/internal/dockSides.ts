// Copyright (c) Meta Platforms, Inc. and affiliates.

// Library-internal (no public export): ChatLayout's dock side insets (dockInset under the keyboard, restingDockInset at rest).
import type {AccessorySideInsets} from '../../KeyboardAccessoryView/internal/sideInsets';

/**
 * The dock's side insets: the composer column's own horizontal padding and, when `restingDockInset` differs from the
 * keyboard-up inset, what the keyboard accessory adds to its frame at rest and under the keyboard (the part beyond the
 * column's: the column pads the smaller of the two, the accessory the rest, by the branch of its bottom padding).
 * `keyboardSide` is the keyboard-up inset (`dockInset`, else the density's padding). Unset or equal: no accessory side
 * padding, the column pads `keyboardSide` as before.
 */
export function chatDockSides(
  keyboardSide: number,
  restingDockInset: number | undefined,
): {column: number; accessory: AccessorySideInsets | null} {
  const keyboard = Number.isFinite(keyboardSide)
    ? Math.max(0, keyboardSide)
    : 0;
  const resting =
    restingDockInset !== undefined && Number.isFinite(restingDockInset)
      ? Math.max(0, restingDockInset)
      : keyboard;
  if (resting === keyboard) return {column: keyboard, accessory: null};
  const column = Math.min(keyboard, resting);
  return {
    column,
    accessory: {resting: resting - column, keyboard: keyboard - column},
  };
}

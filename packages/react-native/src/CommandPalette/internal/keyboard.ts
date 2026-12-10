// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/keyboard.ts
 * @input Whether the palette is open as a modal surface
 * @output `useKeyboardHeight(active)`: the on-screen keyboard's height in dp while it is shown, else 0
 * @position Read by CommandPalette so the sheet and the dialog rise above the keyboard the query field opens. The
 *   shared keyboard frame's number (platform/keyboard `useKeyboardInset`: one Keyboard-events subscription for the whole
 *   app; iOS sends will/did, Android did only). Whether an Android Modal window also resizes for the keyboard is not
 *   measured; if it does, the lift adds blank space under the panel rather than hiding results.
 */
import {useKeyboardInset} from '../../platform/keyboard';

export function useKeyboardHeight(active: boolean): number {
  return useKeyboardInset(active);
}

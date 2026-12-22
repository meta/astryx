// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layout/internal/safeArea.ts
 * @input The app-fed insets (B02 `useInsets()`, DECISIONS B3) and React Native Keyboard events
 * @output Who applies the insets, and the keyboard height while it is shown
 * @position AppShell, or a `height="fill"` Layout with no shell around it, is the screen frame: it applies the
 *   insets and lifts its bottom edge above the keyboard, then marks the insets owned so nested frames do not apply
 *   them twice. The library never reads safe areas itself. Keyboard geometry comes only from the shared keyboard
 *   frame (platform/keyboard: one Keyboard-events subscription for the whole app).
 */
import React from 'react';
import {useKeyboardInset} from '../../platform/keyboard';

/** True inside a frame that already applied the insets and keyboard space (or a preview that owns them). */
export const SafeAreaOwnerContext = React.createContext(false);
SafeAreaOwnerContext.displayName = 'AstryxSafeAreaOwnerContext';

export function useIsSafeAreaOwned(): boolean {
  return React.useContext(SafeAreaOwnerContext);
}

/** The docked keyboard's height in dp while shown (0 when hidden or when `enabled` is false): the shared frame's number. */
export function useKeyboardHeight(enabled: boolean): number {
  return useKeyboardInset(enabled);
}

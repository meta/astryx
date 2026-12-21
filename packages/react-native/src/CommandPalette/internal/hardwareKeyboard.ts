// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CommandPalette/internal/hardwareKeyboard.ts
 * @input None
 * @output `useHasHardwareKeyboard()`: whether React Native reports an attached hardware keyboard
 * @position Read by CommandPaletteFooter. Core's default footer shows arrow, Enter and Escape key hints. On a touch
 *   screen those hints describe keys that do not exist, so the footer's touch form hides them and shows them only when
 *   React Native reports a hardware keyboard. React Native 0.88 core has no such report (no API tells an attached
 *   keyboard apart from none), so this answers false and the default hints are never drawn on a device. It is a hook so
 *   a future platform signal (or an app-fed context, like LinkContext) can replace it in one place; tests mock it to
 *   cover the drawn form.
 *   Wave-5 integrator check of React Native 0.88: View declares `onKeyDown`/`onKeyUp`, but only the Android view config
 *   wires them, behind the native feature flag `enableKeyEvents` (off by default), and they report keys pressed on a
 *   focused view, not whether a keyboard is attached; the Keyboard module covers the on-screen keyboard only. That is not
 *   a portable presence signal, so the stub stays (upstream-gaps G40).
 */
export function useHasHardwareKeyboard(): boolean {
  return false;
}

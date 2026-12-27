// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's scroll containers let a tap on a control act while the on-screen keyboard is up (UIKit's behaviour):
 * `keyboardShouldPersistTaps="handled"`. React Native's default (`never`) makes the first tap only dismiss the keyboard,
 * so a Button below a text field needed two taps. A tap on empty space still dismisses the keyboard where the container
 * dismisses it (`keyboardDismissMode`, a field's blur). Spread first, so a caller's own value wins.
 */
export const KEYBOARD_PERSIST_TAPS = {
  keyboardShouldPersistTaps: 'handled',
} as const;

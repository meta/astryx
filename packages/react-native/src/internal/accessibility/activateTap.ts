// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';

/**
 * True inside a wrapper that opens from its child's raw touches. There the library Pressable leaves the activation to
 * UIKit's centre tap.
 */
export const CentreTapContext = React.createContext(false);

/**
 * VoiceOver's double-tap on iOS (React Native's new architecture): `RCTViewComponentView`'s `accessibilityActivate`
 * calls only the view's `onAccessibilityTap`; without one UIKit taps the element's centre instead, which reaches the
 * element's action only when the element itself is what takes touches there. `onAccessibilityAction('activate')` is
 * reached from the Actions rotor (and TalkBack's double-tap on Android). An element whose primary action runs from
 * `activate` — a switch's track inside its row, a row standing in for a hidden control, a screen-reader-only trigger —
 * sets both, through this: the same handler for the double-tap and for the action.
 */

export function activateTapProps(onActivate: (() => void) | undefined): {
  onAccessibilityTap?: () => void;
} {
  return onActivate !== undefined ? {onAccessibilityTap: onActivate} : {};
}

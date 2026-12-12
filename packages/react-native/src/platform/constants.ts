// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Platform constants (rn-library.md section 3.4). The press-target floor: 44 pt on iOS
 * (Human Interface Guidelines), 48 dp on Android (Material). A pressable meets it by `minHeight`/`minWidth`
 * or pads to it with `useHitSlop`; the integrator's Audit screen measures it per wave.
 */
import {Platform} from 'react-native';

export const MIN_TOUCH_TARGET: number = Platform.select({ios: 44, default: 48});

/** Whether the bundle runs on iOS, read at call time (tests switch `Platform.OS`); components use it, never `Platform.OS`. */
export function isIOS(): boolean {
  return Platform.OS === 'ios';
}

/** Whether the bundle runs on Android, read at call time (tests switch `Platform.OS`). */
export function isAndroid(): boolean {
  return Platform.OS === 'android';
}

/**
 * Whether the bundle runs on iOS at `major` or later (read at call time, so tests can switch `Platform.OS` and
 * `Platform.Version`). The one place the library compares the iOS version: the scroll-edge effect (iOS 26+) is decided
 * here for the router's options and the drawn chrome alike.
 */
export function isIOSAtLeast(major: number): boolean {
  return (
    Platform.OS === 'ios' &&
    Number.parseInt(String(Platform.Version), 10) >= major
  );
}

/** An iPad (iOS idiom `pad`): sheets present centred there, clear of the window's edges. */
export function isPad(): boolean {
  return (
    Platform.OS === 'ios' && (Platform as {isPad?: boolean}).isPad === true
  );
}

/**
 * The keyboard convention of the platform the bundle runs on: `apple` on iOS/iPadOS (⌘ ⌥ ⇧ symbols, Return, Delete),
 * `other` elsewhere (Ctrl, Alt, Enter, Backspace words). Kbd draws and names keys by it.
 */
export type KeyboardFamily = 'apple' | 'other';
export const KEYBOARD_FAMILY: KeyboardFamily = Platform.select<KeyboardFamily>({
  ios: 'apple',
  default: 'other',
});

/**
 * The pressed scale of a control that shrinks on press (core `Button.tsx` `pressable`/`pressableTracked`, and the
 * `transform` of the Selector, MultiSelector and ComplexSelector ghost and secondary triggers: `scale(0.98)` while
 * pressed, `scale(1)` at rest). No published core theme overrides it. The timing is not here: it is the theme's
 * `motion.fast` and `motion.easeStandard` (core `--duration-fast`, `--ease-standard`), read through useMotion.
 */
export const PRESS_SCALE = 0.98;

/**
 * The row press model's clocks (useRowPressFeedback), core's touch press numbers (`pressGesture.ts`), which core
 * measured against native lists. No theme token carries them.
 * - PRESS_ONSET_MS: how long a finger must stay before a row paints its press. UIKit's own number: a scroll view
 *   holds a content touch for 0.15 s (`UIScrollView.delaysContentTouches`), so a flick paints nothing.
 * - PRESS_FLASH_MS: how long a tap shorter than the onset holds the paint at full strength before it fades. A
 *   UIKit scroll view forwards the held touch and the release together, so the cell highlights at the lift.
 */
export const PRESS_ONSET_MS = 150;
export const PRESS_FLASH_MS = 100;

/**
 * The curve of a row's press release (`Easing.bezier` arguments): core's `RELEASE_EASE` in
 * `interactionOverlay.stylex.ts`, a gentle ease-out that spends the whole clock fading (strength about 0.2 at the
 * midpoint). Core does not use `--ease-standard` here: that curve is for things that move, and it is so
 * front-loaded (strength about 0.05 at the midpoint) that the release would look like a snap. The duration is the
 * theme's `motion.medium` (useMotion).
 */
export const PRESS_RELEASE_EASING: readonly [number, number, number, number] = [
  0, 0, 0.2, 1,
];

/**
 * The press controller's numbers (pressController.ts; docs/research/hig/rules.md R1–R7).
 * - PRESS_SLOP: how far a finger may travel from where it went down, in any direction, before the press is cancelled —
 *   the highlight and the activation together. UIKit: a scroll view's pan recognizer begins after about 10 pt of
 *   movement and then cancels its content's touches (`UIScrollView.canCancelContentTouches`); React Native's own
 *   long-press deactivation distance is the same 10 (Pressability.js `DEFAULT_LONG_PRESS_DEACTIVATION_DISTANCE`), and
 *   core's touch press model uses 10 px (`pressGesture.ts`). It is a touch tolerance, not a theme value: every theme
 *   uses the same number.
 * - PRESS_RETENTION_OFFSET: how far outside its frame + hitSlop a finger may wander and still be pressing (Pressable's
 *   `pressRetentionOffset`). 0: leaving the element ends the press (a cell unhighlights when the finger leaves it and
 *   the release does nothing, audit row 1); React Native's default 20/20/20/30 pt margin is dropped.
 * - LONG_PRESS_MS: the hold that a long-press affordance recognises (ContextMenu, Tooltip, a target's onLongPress).
 *   UIKit `UILongPressGestureRecognizer.minimumPressDuration` default 0.5 s; React Native `DEFAULT_LONG_PRESS_DELAY_MS`
 *   500 (rules.md R4).
 */
// One value for drawn and native controls: the platform layer's declaration (platform/src/controls/constants.ts), which
// the native controls read too; published here on the package root (the `/host` entry carries no stability promise).
export {PRESS_SLOP} from '../../platform/src/controls/constants';
export const PRESS_RETENTION_OFFSET = 0;
export const LONG_PRESS_MS = 500;

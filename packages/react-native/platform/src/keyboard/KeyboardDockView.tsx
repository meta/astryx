// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `KeyboardDockView`: a container whose children ride the software keyboard natively (the design note
 * docs/architecture/proposals/keyboard-accessory.html). Where the native `AstryxKeyboardDock` is registered (iOS) the
 * children follow the keyboard's top frame by frame during an interactive dismissal (a scroll view's
 * `keyboardDismissMode="interactive"`), from UIKit's keyboard layout guide, with no JavaScript per frame. Everything
 * else stays React's: the caller lays the dock out and pads its bottom by the keyboard's overlap at the start and end
 * of a keyboard change (the library's `KeyboardAccessoryView` does, riding the change with a layout animation), and
 * the view never changes its own size.
 *
 * - `followsKeyboard` (default true): false parks the children at their laid-out place whatever the keyboard does.
 *   The library passes the router's focus: a covered stack screen stays rendered, and only the focused screen's dock
 *   may move with the keyboard.
 * - `onKeyboardDockChange({height, overlap, settled})`: at the start of a keyboard change (`settled` false, the end
 *   frame's numbers) and at its end (`settled` true); never per frame. `height` is the docked keyboard's height in
 *   points (0 hidden or floating), `overlap` how much of the dock's own frame the keyboard covers. Native only: the
 *   plain `View` fallback (web, Jest, an older binary) sends none; read the shared keyboard frame there.
 *
 * Android (revision 3): the native view follows the IME's animated inset (WindowInsetsAnimationCompat) on every frame
 * of a show and a hide, moving itself by a translation against the padding the caller laid it out with (`bottomInset`,
 * `restingInset`); its change event comes at an IME animation's start and end. Every Android dock's reports also reach
 * the library's shared keyboard frame (library-internal), whose hide then lands at the IME's start. There is no interactive dismissal
 * there; with a `transcriptNativeID` the native view instead hides the IME when a finger drags that transcript down (once
 * per gesture, the focused field keeps its focus; Google Messages' rule), on the UI thread. A binary older than this
 * change ignores the prop on Android (the keyboard stays up, as before).
 *
 * Without the native view (web, Jest, an older binary) it is a plain `View`: the keyboard's start-and-end positions
 * still arrive through React Native's `Keyboard` events, and nothing follows the finger. Simulator and emulator
 * evidence only; not device qualification.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';
import type {AccessibilityProps} from '../accessibility';
import {accessibilityOf} from '../accessibilityForward';
import {AstryxPlatform} from '../platform';
import NativeKeyboardDock from '../specs/AstryxKeyboardDockNativeComponent';

export const KEYBOARD_DOCK_NAME = 'AstryxKeyboardDock';

/**
 * Whether this binary registers the native keyboard dock with the transcript it owns (iOS with the platform linked):
 * the dock laid over a chat transcript whose inset it drives (ChatLayout's overlay). Android's dock follows the IME
 * without owning a transcript: see {@link isKeyboardDockFollowingAvailable}.
 */
export function isKeyboardDockAvailable(): boolean {
  return (
    Platform.OS === 'ios' && AstryxPlatform.isRegistered(KEYBOARD_DOCK_NAME)
  );
}

/**
 * Whether the native dock moves the children with the keyboard on the UI thread in this binary: iOS (the full dock),
 * or Android revision 3 or later (the IME's animated inset; no transcript). The library's KeyboardAccessoryView takes
 * its overlap from the dock's reports where this holds.
 */
export function isKeyboardDockFollowingAvailable(): boolean {
  if (Platform.OS === 'ios') return isKeyboardDockAvailable();
  return (
    Platform.OS === 'android' && AstryxPlatform.isRegistered(KEYBOARD_DOCK_NAME)
  );
}

/** What `onKeyboardDockChange` reports at the start and the end of a keyboard change. */
export interface KeyboardDockChange {
  /** The docked keyboard's height in points (0 when hidden, or an iPad floating or split keyboard). */
  readonly height: number;
  /** How much of the dock's own frame the keyboard's end frame covers, in points (0 when none). */
  readonly overlap: number;
  /** False at the start of the change (the end frame is where the keyboard is going), true once it has arrived. */
  readonly settled: boolean;
}

export interface KeyboardDockViewProps extends AccessibilityProps {
  /** Whether the children follow the keyboard (default true); false parks them at their laid-out place. */
  readonly followsKeyboard?: boolean;
  /** The start and the end of each keyboard change (native only; see the file comment). */
  readonly onKeyboardDockChange?: (change: KeyboardDockChange) => void;
  /**
   * The `nativeID` of a view inside the dock's nearest three ancestors whose first scroll view rides the keyboard with
   * the children (native only): its bottom content inset follows how far they have risen above their rest, frame by
   * frame, and a list at its end stays at its end — a chat transcript's newest row glued to the composer (a list under
   * a finger keeps the touch's offset). The inset is everything the children cover of the list, from its bottom edge to
   * the topmost child's drawn top (a row above the composer grows it, by design). Such a list sets no `contentInset`,
   * `scrollIndicatorInsets` or `automaticallyAdjustKeyboardInsets` of its own. Where the dock is absent the layout (the
   * plain `View` growing in flow) is what moves the list.
   */
  readonly transcriptNativeID?: string;
  // Android: the same `nativeID` names the transcript whose downward drag hides the IME (the view's first scroll view;
  // see above); nothing there follows the finger and no inset is written.
  /**
   * Android: the bottom padding (dp) the caller lays the dock out with now, and the padding its children rest at with
   * the keyboard hidden. The Android dock follows the IME's animated inset from them on the UI thread (a translation
   * against the laid-out padding, 0 once the IME has settled and the padding matches). Ignored elsewhere.
   */
  readonly bottomInset?: number;
  readonly restingInset?: number;
  readonly style?: StyleProp<ViewStyle>;
  /** React Native's `pointerEvents` (a dock over a window's content passes `box-none`: touches reach what is under it). */
  readonly pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  /** The dock's own layout (React Native's `onLayout`): the caller measures its window frame from it. */
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly testID?: string;
  readonly nativeID?: string;
  /** The rendered view (the native dock, or the plain `View` where it is absent). */
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
  readonly children?: React.ReactNode;
}

/**
 * Library-internal (not exported from the package): every Android dock's change reports, whoever renders the dock. The
 * shared keyboard frame (src/platform/keyboard) listens here so its hide lands at the IME animation's START (the dock's
 * start report) rather than at React Native's did-hide event, which arrives well after the IME has gone. iOS docks
 * report nothing here (the frame comes from UIKit's will- events there, already at the change's start).
 */
const dockReportListeners = new Set<(change: KeyboardDockChange) => void>();

/** Library-internal: listen to every Android dock's reports; returns the removal. */
export function subscribeKeyboardDockReports(
  listener: (change: KeyboardDockChange) => void,
): () => void {
  dockReportListeners.add(listener);
  return () => {
    dockReportListeners.delete(listener);
  };
}

function notifyDockReport(change: KeyboardDockChange): void {
  dockReportListeners.forEach(listener => listener(change));
}

/**
 * Library-internal (not exported from the package): the props the library's own KeyboardAccessoryView passes beyond the
 * public ones. `animatesSideInsets` (iOS, native revision 4): a commit that changes the dock's own left/right padding —
 * ChatLayout's resting side inset against its keyboard side inset — animates the children's new frames natively, on the
 * render server, with Messages' timing, instead of landing in one frame (ios/keyboard/AstryxDockSideAnimator.h); an
 * older binary and Android ignore it. Not public: the side padding it animates is library-internal too.
 */
export interface KeyboardDockViewInternalProps extends KeyboardDockViewProps {
  readonly animatesSideInsets?: boolean;
}

export function KeyboardDockView(
  props: KeyboardDockViewProps,
): React.JSX.Element {
  // The library-internal props stay internal: a caller that smuggles one in through a cast gets the public behaviour.
  return renderKeyboardDock({...props, animatesSideInsets: false});
}

/** Library-internal (not exported from the package): KeyboardDockView with the library's own props (KeyboardDockViewInternalProps). */
export function InternalKeyboardDockView(
  props: KeyboardDockViewInternalProps,
): React.JSX.Element {
  return renderKeyboardDock(props);
}

function renderKeyboardDock({
  followsKeyboard = true,
  onKeyboardDockChange,
  transcriptNativeID,
  bottomInset,
  restingInset,
  animatesSideInsets = false,
  style,
  pointerEvents,
  onLayout,
  testID,
  nativeID,
  ref,
  children,
  ...rest
}: KeyboardDockViewInternalProps): React.JSX.Element {
  const shared = {
    style,
    collapsable: false,
    ...(pointerEvents !== undefined ? {pointerEvents} : null),
    ...(onLayout ? {onLayout} : null),
    ...(testID !== undefined ? {testID} : null),
    ...(nativeID !== undefined ? {nativeID} : null),
    ...accessibilityOf(rest),
  };
  if (!isKeyboardDockFollowingAvailable()) {
    return (
      <View ref={ref} {...shared}>
        {children}
      </View>
    );
  }
  // Android: every following dock's reports also reach the shared keyboard frame (library-internal), whether or not the
  // caller listens (a parked dock sends none); iOS sends the caller's handler only.
  const onNativeChange =
    Platform.OS === 'android' && followsKeyboard
      ? (change: KeyboardDockChange) => {
          notifyDockReport(change);
          onKeyboardDockChange?.(change);
        }
      : onKeyboardDockChange;
  return (
    <NativeKeyboardDock
      ref={ref as React.Ref<React.ComponentRef<typeof NativeKeyboardDock>>}
      followsKeyboard={followsKeyboard}
      {...(transcriptNativeID !== undefined ? {transcriptNativeID} : null)}
      {...(Platform.OS === 'android'
        ? {bottomInset: bottomInset ?? 0, restingInset: restingInset ?? 0}
        : null)}
      {...(Platform.OS === 'ios' && animatesSideInsets
        ? {animatesSideInsets: true}
        : null)}
      {...(onNativeChange
        ? {onKeyboardDockChange: event => onNativeChange(event.nativeEvent)}
        : null)}
      {...shared}>
      {children}
    </NativeKeyboardDock>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the keyboard dock (ios/keyboard/AstryxKeyboardDockView.mm; the design note
 * docs/architecture/proposals/keyboard-accessory.html): a container whose children ride the software keyboard
 * natively. React lays the view and its children out as usual — the JavaScript side pads the dock's bottom by the
 * keyboard's overlap at the start and end of a keyboard change, as `ChatLayout` does — and the view adds the part only
 * the platform can do: during an interactive dismissal (a scroll view's `keyboardDismissMode="interactive"`) the
 * children's carrier follows the keyboard's top frame by frame, from UIKit's `keyboardLayoutGuide`, with no
 * JavaScript per frame. While a notification-driven keyboard animation runs (show, hide, a height change) the carrier
 * rests at its laid-out place and the JavaScript layout animation rides the keyboard's curve, so the two never move
 * the composer at once; a drag released mid-way animates the carrier back along the keyboard's own curve.
 *
 * - `followsKeyboard` (default true): whether the carrier follows at all. The library passes the router's focus: a
 *   covered stack screen stays rendered, and only the focused screen's dock may move with the keyboard.
 *
 * Events: `onKeyboardDockChange {height, overlap, settled}` — at the start of a keyboard change (`settled` false; the
 * keyboard's end frame) and at its end (`settled` true), never per frame. `height` is the docked keyboard's height in
 * points (0 when hidden or floating), `overlap` how much of the dock's own frame the keyboard's end frame covers.
 *
 * Android (revision 3, android/…/keyboard/AstryxKeyboardDock.kt): the view follows the IME's animated inset frame by
 * frame (WindowInsetsAnimationCompat) and moves itself by a translation on the UI thread, against the padding React laid
 * it out with (`bottomInset`) and the padding its children rest at with the keyboard hidden (`restingInset`): the
 * children stand on the IME's drawn top on every frame of a show and a hide, and once the IME has settled and the
 * padding matches the translation is 0. Its events come at an IME animation's start and end. With a
 * `transcriptNativeID` the transcript stays in flow (no inset is written) and the view instead watches that scroll
 * view's touches on the UI thread: a finger dragging it down by the touch slop hides the IME once per gesture, keeping
 * the focused field's focus (Google Messages' rule; a behaviour of the existing prop, no revision: an older Android
 * binary ignores it, as before).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-10. Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type KeyboardDockChangeEvent = Readonly<{
  height: CodegenTypes.Double;
  overlap: CodegenTypes.Double;
  settled: boolean;
}>;

export interface NativeProps extends ViewProps {
  followsKeyboard?: CodegenTypes.WithDefault<boolean, true>;
  /**
   * The `nativeID` of a view in the dock's layout whose first scroll view rides the keyboard with the dock's children:
   * its bottom content inset follows how far the children have risen above their rest, frame by frame, and a list at
   * its end stays at its end (the newest row glued to the composer; a list under a finger keeps the touch's offset).
   * The view must be inside the dock's nearest three ancestors (ChatLayout: the transcript container beside the dock).
   * Omitted: no scroll view is touched. A view the dock cannot find is ignored (looked up again at each layout pass).
   * Such a list must not set `contentInset`, `scrollIndicatorInsets` or `automaticallyAdjustKeyboardInsets` itself —
   * React Native would write the same insets on its next prop change. The inset is everything the dock's children
   * cover of the list, from the list's bottom edge to the topmost child's top as drawn: a row above the composer (a
   * suggestion strip) grows it by design; the list pads only the gap it wants above the dock.
   */
  transcriptNativeID?: string;
  /**
   * (Android) The bottom padding React lays the dock out with now, in dp: the dock's translation is measured from it,
   * so the children stand on the IME's animated top whatever padding has arrived. Default 0.
   */
  bottomInset?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  /** (Android) The bottom padding the children rest at with the keyboard hidden, in dp. Default 0. */
  restingInset?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  /**
   * (iOS) Whether a commit that changes the dock's own left/right padding (React's layout of the dock, e.g. ChatLayout's
   * resting side inset against its keyboard side inset) animates the children's resulting frames natively, on the render
   * server, instead of landing in one frame: the dock compares its subtree's geometry before and after that one commit and
   * adds an additive Core Animation from the old geometry to the new for each changed layer (views and their background,
   * border and shadow layers), with Messages' measured timing — the keyboard's own curve when the commit lands inside a
   * keyboard animation the dock rides, else a critically damped spring. The model is the new layout at once (nothing
   * else waits for the animation, a later commit composes with it), nothing per frame runs on the main or JavaScript
   * thread, and nothing outside the dock's subtree (a transcript) is touched. Default false (the width lands in one
   * frame). Android ignores it.
   */
  animatesSideInsets?: CodegenTypes.WithDefault<boolean, false>;
  onKeyboardDockChange?: CodegenTypes.DirectEventHandler<KeyboardDockChangeEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxKeyboardDock',
) as HostComponent<NativeProps>;

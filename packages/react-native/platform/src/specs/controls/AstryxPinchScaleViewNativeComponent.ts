// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for AstryxPinchScaleView: a native two-finger pinch source around a scroll view (a pinch-to-resize grid of
 * photos on a List, a ScrollView or a FlatList). Its children are laid out as a plain view's; it draws nothing, moves
 * nothing and adds no scroll view of its own, so a screen's content-scroll-view lookup (large-title collapse, scroll-edge
 * effects, tab-bar minimize) still reaches the scroll view inside it.
 *
 * Touch: while two or more fingers are down on it, every scroll view between the touched view and this view stops
 * dragging (iOS: its pan recognizer is disabled for the rest of the touch; Android: the children hear ACTION_CANCEL and get
 * no more events until every finger lifts), so a pinch never scrolls; one finger scrolls as usual. The pinch begins once
 * the fingers' span changes past the platform's slop (iOS UIPinchGestureRecognizer; Android ScaleGestureDetector, quick
 * scale off); React Native's touch is cancelled then (a pressed row lets go), as a native scroll does.
 *
 * Events (`scale` = the fingers' span now over their span when the pinch began, 1 at the start, never clamped; `focalX`,
 * `focalY` = the fingers' midpoint in this view, dp):
 * - `onPinchBegin {focalX, focalY}` once when the pinch begins.
 * - `onPinchFrame {scale, focalX, focalY}`, with `framesEnabled`, every time the pinch moves (and once at its begin with
 *   scale 1), for Animated's native driver only (`Animated.attachNativeEvent`, platform/src/controls/nativeFrameEvent.ts):
 *   iOS posts it through the gesture-frame route the swipe row, drag snap, pan-zoom surface and zoom pager use, Android
 *   hands it to the Java native-animated nodes manager, so no frame reaches JavaScript. After a pinch ends, the next
 *   change of `contentResetToken` (while no pinch is under way) sends one more frame, {scale: 1, focalX, focalY} at the
 *   last focal point, inside that same prop update, so the driven values are back at 1 in the frame that resets a held
 *   content scale (with `contentScaleEnabled` off too).
 * - `onPinchEnd {scale, focalX, focalY, velocity, cancelled}` exactly once per begun pinch, when it ends (a finger lifts
 *   below two), is cancelled (`cancelled` true: the system took the touch, the view left the window, `pinchEnabled` turned
 *   off), with the last scale and focal point and `velocity` = the scale's rate of change at the end (per second; > 0
 *   spreading).
 *
 * Content scale (`contentScaleEnabled`): while pinching, the view also draws the scale itself on the content of the scroll
 * view the fingers are in (iOS: the content container's sublayers, through its layer's `sublayerTransform`, so the
 * container's own frame stays React Native's; Android: the scroll view's content child, through its scale, pivot and
 * translation), so the content point under the fingers when the pinch began follows the fingers' midpoint at `scale`.
 * Nothing moves the scroll view, its offset or its content size. After the end the content holds its last scale until
 * `contentResetToken` changes, which puts it back to identity in that same mount (a grid swaps its layout and resets in
 * one commit, with no frame of the old layout at scale 1 or the new one scaled); a pinch that begins while it is held
 * starts from identity.
 *
 * `pinchEnabled` false: no recognizer takes part, scroll views are never stopped and no event is sent.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-18. Stability: exploration.
 * Version history: 1 — initial.
 */
import {codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type PinchBeginEvent = Readonly<{
  focalX: CodegenTypes.Double;
  focalY: CodegenTypes.Double;
}>;

export type PinchFrameEvent = Readonly<{
  scale: CodegenTypes.Double;
  focalX: CodegenTypes.Double;
  focalY: CodegenTypes.Double;
}>;

export type PinchEndEvent = Readonly<{
  scale: CodegenTypes.Double;
  focalX: CodegenTypes.Double;
  focalY: CodegenTypes.Double;
  velocity: CodegenTypes.Double;
  cancelled: boolean;
}>;

export interface NativeProps extends ViewProps {
  pinchEnabled?: CodegenTypes.WithDefault<boolean, true>;
  /** Send `onPinchFrame` (only while Animated's native driver maps it). */
  framesEnabled?: CodegenTypes.WithDefault<boolean, false>;
  /** Draw the scale on the scroll view's content while pinching, held after the end (see the header). */
  contentScaleEnabled?: CodegenTypes.WithDefault<boolean, false>;
  /** A change resets a held content scale to identity, in the same mount as the change. */
  contentResetToken?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  onPinchBegin?: CodegenTypes.DirectEventHandler<PinchBeginEvent>;
  /** Every move of the pinch (dp): for Animated's native driver, not for JavaScript. */
  onPinchFrame?: CodegenTypes.DirectEventHandler<PinchFrameEvent>;
  onPinchEnd?: CodegenTypes.DirectEventHandler<PinchEndEvent>;
}

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxPinchScaleView',
) as HostComponent<NativeProps>;

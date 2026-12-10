// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for AstryxPanZoomView: a native 2D pan and zoom surface with a programmatic camera (a map canvas, a large
 * diagram). Its children are the content, laid out at scale 1 in a `contentWidth` × `contentHeight` world; the view pans
 * them with one finger (the platform's own deceleration: UIScrollView on iOS, OverScroller on Android), zooms them about
 * the fingers with two (the content point under the fingers stays under them and follows them), zooms in on a double-tap
 * and out on a two-finger tap, all on the UI thread. The camera is the content point at the viewport's centre (`x`, `y`,
 * dp at scale 1) and the `scale`; targets out of reach clamp to the content's edges.
 *
 * Commands: `animateTo(animationId, x, y, scale, durationMs, easing)` runs natively (display link on iOS, ValueAnimator on
 * Android) and ends with exactly one `onCameraAnimationEnd {id, finished}` (`finished` false when a touch, a newer
 * `animateTo` or `setCamera` interrupts it); Reduce Motion (the system setting, or `reduceMotion`) jumps there and ends
 * finished. `setCamera(x, y, scale)` jumps. `onCameraChange {x, y, scale, settled, reason}` is sent when the camera comes
 * to rest after a gesture, an animation or a set (`settled` true), and while it moves only when `cameraChangeInterval` > 0
 * (at most once per that many ms; never per frame by default). Distances dp; durations ms.
 *
 * Revision 2: with `cameraFramesEnabled`, `onCameraFrame {x, y, scale}` is sent every frame the camera moves (a pan, its
 * glide and bounce, a pinch with its rubber band and ease back, a double-tap or two-finger tap zoom, `animateTo`, a set,
 * a new viewport or content size), once per change and never while it rests, for Animated's native driver
 * (`Animated.attachNativeEvent`, platform/src/controls/nativeFrameEvent.ts), so a frame never needs JavaScript; it is sent once with the current
 * camera when frames are turned on. iOS posts it through the gesture-frame route the swipe row, drag snap and zoom pager
 * use; Android dispatches an ordinary event.
 *
 * Revision 3: `onTap {x, y, viewX, viewY}`, a one-finger single tap from a native single-tap recognizer that requires the
 * double-tap recognizer to fail (iOS: a UITapGestureRecognizer with `requireGestureRecognizerToFail:`; Android:
 * GestureDetector's `onSingleTapConfirmed`), so it comes once the double-tap window has passed and never for either tap of
 * a double tap; never for a pan (past the touch slop), a pinch, a two-finger tap or a touch that stopped a glide; only
 * while `panZoomEnabled`. `x`, `y` = the tapped content point (dp at scale 1, the camera's space), `viewX`, `viewY` =
 * the point in the view (dp). It does not cancel React Native's touch: the library forwards it only when no child took
 * the touch (a pressed pin keeps its press and sends no tap).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-13. Stability: exploration.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type PanZoomCameraEvent = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  scale: CodegenTypes.Double;
  settled: boolean;
  /** 'gesture' | 'animation' | 'set' */
  reason: string;
}>;
export type PanZoomAnimationEndEvent = Readonly<{
  id: CodegenTypes.Int32;
  finished: boolean;
}>;
/** The camera on one frame: the content point at the viewport's centre (dp at scale 1) and the scale. */
export type PanZoomCameraFrameEvent = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  scale: CodegenTypes.Double;
}>;
/** Revision 3: a single tap: the content point (dp at scale 1) and the point in the view (dp). */
export type PanZoomTapEvent = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  viewX: CodegenTypes.Double;
  viewY: CodegenTypes.Double;
}>;

export interface NativeProps extends ViewProps {
  contentWidth?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  contentHeight?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  minScale?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  maxScale?: CodegenTypes.WithDefault<CodegenTypes.Double, 4>;
  /** The first camera (used once, before any gesture or command); a negative x/y = the content's centre. */
  initialX?: CodegenTypes.WithDefault<CodegenTypes.Double, -1>;
  initialY?: CodegenTypes.WithDefault<CodegenTypes.Double, -1>;
  initialScale?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  /** A double-tap multiplies the scale by this, a two-finger tap divides by it (clamped); 1 turns both off. */
  doubleTapScale?: CodegenTypes.WithDefault<CodegenTypes.Double, 2>;
  /** The pan's release glide: UIScrollView.DecelerationRate's `normal` (0.998 per ms) or `fast` (0.99). */
  decelerationRate?: CodegenTypes.WithDefault<'normal' | 'fast', 'normal'>;
  /** In-flight onCameraChange at most once per this many ms; 0 (the default): settled events only. */
  cameraChangeInterval?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  /** Treat the system's Reduce Motion as on (animateTo and double-tap zoom jump). */
  reduceMotion?: CodegenTypes.WithDefault<boolean, false>;
  /** Gestures on (commands work either way). */
  panZoomEnabled?: CodegenTypes.WithDefault<boolean, true>;
  /** Revision 2: send `onCameraFrame` every frame the camera moves (the library sets it when the caller gives `values`). */
  cameraFramesEnabled?: CodegenTypes.WithDefault<boolean, false>;
  onCameraChange?: CodegenTypes.DirectEventHandler<PanZoomCameraEvent>;
  /** Revision 2: the camera on every frame it moves, for Animated's native driver (only with `cameraFramesEnabled`). */
  onCameraFrame?: CodegenTypes.DirectEventHandler<PanZoomCameraFrameEvent>;
  onCameraAnimationEnd?: CodegenTypes.DirectEventHandler<PanZoomAnimationEndEvent>;
  /** Revision 3: a single tap that was not a double tap, a pan, a pinch or a glide stop. */
  onTap?: CodegenTypes.DirectEventHandler<PanZoomTapEvent>;
}

type NativePanZoomViewType = HostComponent<NativeProps>;

interface NativeCommands {
  /** easing: 'easeInOut' | 'easeOut' | 'linear'. */
  animateTo: (
    viewRef: React.ElementRef<NativePanZoomViewType>,
    animationId: CodegenTypes.Int32,
    x: CodegenTypes.Double,
    y: CodegenTypes.Double,
    scale: CodegenTypes.Double,
    durationMs: CodegenTypes.Double,
    easing: string,
  ) => void;
  setCamera: (
    viewRef: React.ElementRef<NativePanZoomViewType>,
    x: CodegenTypes.Double,
    y: CodegenTypes.Double,
    scale: CodegenTypes.Double,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['animateTo', 'setCamera'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxPanZoomView',
) as NativePanZoomViewType;

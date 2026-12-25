// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for AstryxDragSnap: the native drag-and-snap view (the gesture-view work, stage 2; the library's
 * platform/gestures/dragSnap seam). A view whose children are the component's surface (a sheet panel, a toast card);
 * it runs a one-axis drag between detents on the UI thread — the claim (and, for `either`, the axis lock), rubber bands
 * past the ends, the release judged where it would coast (one stop per fling), the dismiss lines, the settle spring,
 * interruption at touch-down, Reduce Motion, RTL, and the hand-off with a nested vertical scroll view — and emits its
 * position every frame as `onDragFrame` {x, y, progress}, which Animated's native driver maps, so no frame needs
 * JavaScript. iOS posts the frame through React Native's legacy event-dispatcher notification unless the C++ Animated
 * backend is on (as AstryxSwipeRow does); Android dispatches an ordinary event. The milestones are direct events.
 * Positions are dp along the axis (+ down, + right); velocities dp/ms; a dismiss line at ±1e9 or beyond is none.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * lab.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type DragFrameEvent = Readonly<{
  x: CodegenTypes.Double;
  y: CodegenTypes.Double;
  progress: CodegenTypes.Double;
}>;
export type DragStateEvent = Readonly<{state: string; axis: string}>;
export type DragSnapEvent = Readonly<{
  index: CodegenTypes.Int32;
  chosen: boolean;
}>;
export type DragDismissEvent = Readonly<{
  axis: string;
  direction: CodegenTypes.Int32;
  /** The release velocity along the locked axis (dp/ms, + down / + right), so the component's exit carries the finger's speed. Older binaries send none (read as 0). */
  velocity: CodegenTypes.Double;
}>;
export type DragAttemptEvent = Readonly<{}>;
export type DragThresholdEvent = Readonly<{
  target: CodegenTypes.Int32;
  axis: string;
}>;

export interface NativeProps extends ViewProps {
  dragAxis?: CodegenTypes.WithDefault<
    'vertical' | 'horizontal' | 'either',
    'vertical'
  >;
  detents?: ReadonlyArray<CodegenTypes.Double>;
  restIndex?: CodegenTypes.WithDefault<CodegenTypes.Int32, 0>;
  verticalBefore?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  verticalAfter?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  verticalDismissBefore?: CodegenTypes.WithDefault<
    CodegenTypes.Double,
    -1000000000
  >;
  verticalDismissAfter?: CodegenTypes.WithDefault<
    CodegenTypes.Double,
    1000000000
  >;
  horizontalBefore?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  horizontalAfter?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  horizontalDismissBefore?: CodegenTypes.WithDefault<
    CodegenTypes.Double,
    -1000000000
  >;
  horizontalDismissAfter?: CodegenTypes.WithDefault<
    CodegenTypes.Double,
    1000000000
  >;
  canDismiss?: CodegenTypes.WithDefault<boolean, true>;
  reduceMotion?: CodegenTypes.WithDefault<boolean, false>;
  dragEnabled?: CodegenTypes.WithDefault<boolean, true>;
  rtl?: CodegenTypes.WithDefault<boolean, false>;
  scrollHandoff?: CodegenTypes.WithDefault<boolean, false>;
  /** Android: the travel (dp) before the drag is taken; the travel up to it is the drag's first step. iOS: unused (UIKit's pan threshold decides, and its travel is likewise the first step). */
  claim?: CodegenTypes.WithDefault<CodegenTypes.Double, 6>;
  verticalIntent?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  projectionFactor?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  projectionMinTravel?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  stepPerFling?: CodegenTypes.WithDefault<boolean, false>;
  flickVelocity?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  flickMinTravel?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  rubberDimension?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  rubberCoefficient?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.55>;
  springStiffness?: CodegenTypes.WithDefault<CodegenTypes.Double, 158>;
  springDamping?: CodegenTypes.WithDefault<CodegenTypes.Double, 25>;
  springMass?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  /** A release at least this fast (dp/ms; 0: none), after stepFlickMinTravel, settles on the first detent beyond it in its direction (else the end detent); without stepPerFling only. */
  stepFlickVelocity?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  stepFlickMinTravel?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  /** The view's own moves (snapTo, an idle restIndex change) over this many ms on moveEasing (a cubic bezier's x1, y1, x2, y2); 0: the spring for snapTo, and an idle restIndex change anchors without motion. */
  moveDuration?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  moveEasing?: ReadonlyArray<CodegenTypes.Double>;
  /** A release's settle runs on the timed curve too (moveDuration > 0), from where it was let go. */
  moveSettles?: CodegenTypes.WithDefault<boolean, false>;
  /** A release exactly between two detents settles on the higher one (else the lower). */
  nearestTieHigher?: CodegenTypes.WithDefault<boolean, false>;
  /** Every frame of the position (dp) and the share of the view's size travelled: for Animated's native driver. */
  onDragFrame?: CodegenTypes.DirectEventHandler<DragFrameEvent>;
  onDragStateChange?: CodegenTypes.DirectEventHandler<DragStateEvent>;
  onDragSnap?: CodegenTypes.DirectEventHandler<DragSnapEvent>;
  onDragDismiss?: CodegenTypes.DirectEventHandler<DragDismissEvent>;
  onDragDismissAttempt?: CodegenTypes.DirectEventHandler<DragAttemptEvent>;
  /** Revision 2: the release target changed during a drag (−1: dismiss). */
  onDragThreshold?: CodegenTypes.DirectEventHandler<DragThresholdEvent>;
}

type NativeDragSnapType = HostComponent<NativeProps>;

interface NativeCommands {
  /** Moves to detent `index` (a spring, or a jump), then onDragSnap {chosen: false}. */
  snapTo: (
    viewRef: React.ElementRef<NativeDragSnapType>,
    index: CodegenTypes.Int32,
    animated: boolean,
  ) => void;
  /** Puts the view at `position` resting on `index`, with no event: a displaced start for a following snapTo. */
  placeAt: (
    viewRef: React.ElementRef<NativeDragSnapType>,
    position: CodegenTypes.Double,
    index: CodegenTypes.Int32,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['snapTo', 'placeAt'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxDragSnap',
) as NativeDragSnapType;

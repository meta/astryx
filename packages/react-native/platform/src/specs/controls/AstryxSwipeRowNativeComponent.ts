// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for AstryxSwipeRow: the native swipe row (the gesture-view work; the library's platform/gestures seam). A view
 * whose children are the component's panels and row; it runs the row's horizontal swipe on the UI thread — the pan
 * and its axis gate (a vertical drag stays the list's), the velocity-aware release (closed, leading open, trailing open,
 * out past an edge), the full-swipe commit, the spring and the slide-out, interruption at touch-down, Reduce Motion
 * and RTL — and emits the row's offset every frame as `onSwipeFrame`, which Animated's native driver maps
 * (`Animated.attachNativeEvent`, platform/src/controls/nativeFrameEvent.ts), so no frame needs JavaScript. iOS posts the frame through React
 * Native's legacy event-dispatcher notification (the default Animated backend observes only that; ScrollView's onScroll
 * uses the same route) unless the C++ Animated backend is on, then a Fabric direct event; Android dispatches an
 * ordinary event, which its NativeAnimatedNodesManager listens to. The milestones are direct events to JavaScript.
 * Widths and distances are dp; velocities dp/ms; durations ms.
 * - `leadingDrag` / `trailingDrag` (revision 2): what a closed row does with a horizontal drag toward that side.
 *   `panel` takes it when the side has a panel (revision 1's rule); `none` never takes it, so the row's pan fails and an
 *   enclosing gesture (iOS 26's full-width back swipe, a scroll view) has it — `snapTo` still opens that side, and a row
 *   open on it still drags closed; `hold` takes it even without a panel and the row stays put, so no enclosing gesture
 *   begins. An open or moving row takes either direction as before. (The back direction uncovers the leading side.)
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07. Stability:
 * exploration.
 * Version history: 1 — initial.
 */
import type * as React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, HostComponent, ViewProps} from 'react-native';

export type SwipeFrameEvent = Readonly<{offset: CodegenTypes.Double}>;
export type SwipeSideEvent = Readonly<{side: string}>;
export type SwipeThresholdEvent = Readonly<{armed: boolean}>;
export type SwipeSettleEvent = Readonly<{index: CodegenTypes.Int32}>;

export interface NativeProps extends ViewProps {
  leadingWidth?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  trailingWidth?: CodegenTypes.WithDefault<CodegenTypes.Double, 0>;
  swipeBehavior?: CodegenTypes.WithDefault<'reveal' | 'commit', 'reveal'>;
  rtl?: CodegenTypes.WithDefault<boolean, false>;
  reduceMotion?: CodegenTypes.WithDefault<boolean, false>;
  swipeEnabled?: CodegenTypes.WithDefault<boolean, true>;
  leadingDrag?: CodegenTypes.WithDefault<'panel' | 'none' | 'hold', 'panel'>;
  trailingDrag?: CodegenTypes.WithDefault<'panel' | 'none' | 'hold', 'panel'>;
  axisLock?: CodegenTypes.WithDefault<CodegenTypes.Double, 8>;
  commitPastPanel?: CodegenTypes.WithDefault<CodegenTypes.Double, 48>;
  commitFraction?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.5>;
  restFraction?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.5>;
  overshootResistance?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.35>;
  flingVelocity?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.6>;
  flingMin?: CodegenTypes.WithDefault<CodegenTypes.Double, 44>;
  slideOutOvershoot?: CodegenTypes.WithDefault<CodegenTypes.Double, 24>;
  slideOutMs?: CodegenTypes.WithDefault<CodegenTypes.Double, 200>;
  springStiffness?: CodegenTypes.WithDefault<CodegenTypes.Double, 400>;
  springDamping?: CodegenTypes.WithDefault<CodegenTypes.Double, 40>;
  springMass?: CodegenTypes.WithDefault<CodegenTypes.Double, 1>;
  /** Every frame of the row's offset (dp, + right): for Animated's native driver, not for JavaScript. */
  onSwipeFrame?: CodegenTypes.DirectEventHandler<SwipeFrameEvent>;
  onSwipeBegin?: CodegenTypes.DirectEventHandler<SwipeSideEvent>;
  onSwipeThreshold?: CodegenTypes.DirectEventHandler<SwipeThresholdEvent>;
  onSwipeSettle?: CodegenTypes.DirectEventHandler<SwipeSettleEvent>;
  onSwipeCommit?: CodegenTypes.DirectEventHandler<SwipeSideEvent>;
}

type NativeSwipeRowType = HostComponent<NativeProps>;

interface NativeCommands {
  /** 0 closed, 1 leading open, 2 trailing open, 3 out past the inline-end edge, 4 out past the inline-start edge. */
  snapTo: (
    viewRef: React.ElementRef<NativeSwipeRowType>,
    index: CodegenTypes.Int32,
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['snapTo'],
});

/** This view's behaviour revision: the latest entry of the version history above (contracts.json reads it; the native revision tables agree). */
export const REVISION = 1;

export default codegenNativeComponent<NativeProps>(
  'AstryxSwipeRow',
) as NativeSwipeRowType;

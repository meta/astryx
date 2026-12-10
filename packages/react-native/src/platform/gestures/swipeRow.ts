// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Native interaction primitives, stage 1: the swipe row (study docs/research/native-vs-js-tradeoff,
 * section 6). The platform's `SwipeRowView` (`@astryxdesign/react-native/controls`, read through
 * `AstryxPlatform.capability('controls')` in native.ts) runs a row's horizontal swipe on the UI thread: the pan with its
 * axis gate, the velocity-aware snap (closed, leading open, trailing open, out past either edge), the full-swipe commit,
 * interruption at touch-down, Reduce Motion and RTL. The row's offset reaches `offset` (an Animated.Value) through
 * Animated's native driver, so no frame crosses to JavaScript; only the gesture's milestones do (begin, threshold,
 * settle, commit). Without the view, components keep their drawn gesture (Item: internal/swipe, the responder system).
 * Exploration code, not a stable API.
 *
 *   const SwipeRow = useNativeSwipeRow();   // null: draw it (Jest, the web, an app without the controls package)
 *   <SwipeRow leadingWidth={…} trailingWidth={…} behavior="reveal" offset={travel} metrics={…} ref={ref} …>
 *   ref.current?.snapTo({index: SWIPE_ROW_SNAP.closed});
 */

// The platform layer's declarations: the names stay exported here for one build.
// The platform layer's declaration (platform/src/gestures/types.ts), on `/platform` as composition plumbing for hosts.
export {SWIPE_ROW_SNAP} from '../../../platform/src/gestures/types';
export type {
  SwipeRowDrag,
  SwipeRowSide,
  SwipeRowSnap,
  SwipeRowMetrics,
  NativeSwipeRowHandle,
  NativeSwipeRowProps,
} from '../../../platform/src/index';

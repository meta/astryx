// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's internal motion values: typed handles over native Animated nodes, derived natively, written only by
 * native sources, released with everything derived from them. Library components import from here; nothing here is
 * exported from a public entry.
 */
export {
  add,
  clamp,
  createMotionValue,
  createMotionValueXY,
  diffClamp,
  interpolate,
  interpolateAngle,
  interpolateColor,
  isMotionValue,
  motionAsAnimated,
  motionFromAnimated,
  motionKindOf,
  motionLiveCountForTesting,
  motionParentsOf,
  motionStateOf,
  multiply,
  release,
} from './motionValue';
export type {
  MotionAngle,
  MotionAttachment,
  MotionExtrapolate,
  MotionInterpolation,
  MotionAnimatedRead,
  MotionKind,
  MotionOperand,
  MotionOperands,
  MotionRoot,
  MotionState,
  MotionValue,
  MotionValueXY,
} from './motionValue';
export {motionStyle} from './style';
export type {MotionBoundStyle, MotionStyle, MotionTransform} from './style';
export {
  animate,
  attachMotionEvent,
  attachMotionScroll,
  stopMotion,
  useMotionEvent,
  useMotionGestureView,
  useMotionScroll,
} from './sources';
export type {
  MotionAnimation,
  MotionEventMapping,
  MotionGestureCommands,
  MotionGestureDrives,
  MotionGestureSource,
  MotionGestureViewNodes,
  MotionScrollOffset,
  MotionScrollSource,
  MotionSettled,
} from './sources';
export {nativeAnimationsReadFabricEvents} from './nativeAnimatedRoute';
export {scrollEndFadeRange, useScrollEndFade} from './scrollEndFade';
export type {ScrollEndFade} from './scrollEndFade';
export {resolveMotionTransitions, useMotionTransitions} from './transitions';
export type {
  MotionDecayOptions,
  MotionDuration,
  MotionEasing,
  MotionReduce,
  MotionSpringOptions,
  MotionTimingOptions,
  MotionTransition,
  MotionTransitionInputs,
  MotionTransitions,
} from './transitions';
export {compileDragSpec, useMotionDrag} from './drag';
export type {
  MotionDrag,
  MotionDragAxis,
  MotionDragContext,
  MotionDragEnd,
  MotionDragEvents,
  MotionDragSpec,
  MotionDragViewProps,
  MotionDragViewSpec,
} from './drag';
export {
  useDerivedMotion,
  useMotionStyle,
  useMotionTarget,
  useMotionValue,
  useMotionValueXY,
} from './hooks';

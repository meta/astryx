// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A library drag as data: where it rests, how a release is judged, what happens past its ends and how it settles,
 * compiled onto the platform's native drag-and-snap view (`DragSnapView`, AstryxDragSnap), which follows the finger and
 * settles on the UI thread and is the only writer of the drag's motion values. JavaScript hears milestones (state, snap,
 * threshold, dismiss with the release velocity) and writes only through `snapTo` / `placeAt`.
 *
 * Shaped like Jetpack Compose's `anchoredDraggable` (anchors, a positional rule, a velocity rule, a settle spec), with
 * the view's own rules: the nearest detent (or where the release would coast), a dismiss line or a flick toward one,
 * UIScrollView's rubber band past an end. No per-move callback of any kind: with one JavaScript runtime each would be a
 * JavaScript wake per frame. Reduce Motion is the theme's (the view jumps), RTL the theme's (a horizontal axis's ends
 * mirror), and accessibility stays with the component (custom actions, buttons), never depending on the drag.
 *
 *   const drag = useMotionDrag(spec, {x, y, progress: travel}, {onDismiss, onSnap});
 *   <DragSnap {...drag.viewProps}>{surface}</DragSnap>     // the view writes x, y and travel natively
 *   drag.snapTo({index: 0});                               // with placeAt, the only JavaScript writes
 */
import React from 'react';
import type {
  DragSnapDismissEvent,
  DragSnapEdges,
  DragSnapMetrics,
  DragSnapSnapEvent,
  DragSnapStateChangeEvent,
  DragSnapThresholdEvent,
  NativeDragSnapHandle,
  NativeDragSnapProps,
} from '../../../platform/src/index';
import {
  gestureViewNodesOf,
  useMotionGestureView,
  type MotionGestureDrives,
  type MotionGestureViewNodes,
} from './sources';
import type {MotionValue} from './motionValue';
import type {MotionTransition} from './transitions';
import {ASTRYX_SPRINGS, springPhysics} from '../../theme/springs';
import {useAstryx} from '../../theme/useAstryx';

/** Past an end of the detents: the drag follows the finger (`free`), stops (`held`) or rubber-bands at most `rubber` dp. */
export type MotionDragEnd = 'free' | 'held' | {readonly rubber: number};

/** One physical axis's ends and dismiss lines (dp along it, + down / + right; mirrored under RTL for a horizontal axis). */
export interface MotionDragAxis {
  readonly before: MotionDragEnd;
  readonly after: MotionDragEnd;
  /** A release (or a flick) past this line toward the before end dismisses; absent: no dismissal that way. */
  readonly dismissBefore?: number;
  /** A release (or a flick) past this line toward the after end dismisses; absent: no dismissal that way. */
  readonly dismissAfter?: number;
}

/** A drag, as data. */
export interface MotionDragSpec {
  /** The drag's axis; `either` locks to the dominant one at the claim. */
  readonly axis: 'x' | 'y' | 'either';
  /** `either`: a vertical claim needs |dy| > |dx| × this (default 1). */
  readonly verticalIntent?: number;
  /** Travel (dp) before the drag is taken (Android; on iOS UIKit's pan threshold decides). Default 6. */
  readonly claim?: number;
  /** Rest positions along the axis (dp), ascending. */
  readonly detents: readonly number[];
  /** The detent it rests on (anchored without motion while idle). */
  readonly rest: number;
  /** The horizontal axis's ends (`x` or `either`); default held both ways, no dismissal. */
  readonly x?: MotionDragAxis;
  /** The vertical axis's ends (`y` or `either`); default held both ways, no dismissal. */
  readonly y?: MotionDragAxis;
  /** UIScrollView's rubber band for `{rubber}` ends: overshoot moves (1 − 1 / (overshoot · coefficient / dimension + 1)) · dimension. */
  readonly rubber?: {readonly dimension: number; readonly coefficient: number};
  /** A release at least this fast (dp/ms) toward a dismiss line, after `minTravel` dp, dismisses. */
  readonly dismissFlick?: {
    readonly velocity: number;
    readonly minTravel: number;
  };
  /** How a release that does not dismiss picks its detent: where it would coast (UIKit's projection), one stop per fling. */
  readonly release?: {
    readonly project?: {readonly factor: number; readonly minTravel: number};
    readonly stepPerFling?: boolean;
    /**
     * A release at least `velocity` dp/ms (after `minTravel` dp) settles on the first detent beyond it in the fling's
     * direction, else the end detent (Compose's velocity threshold; a switch thrown toward on turns on). Not with
     * `stepPerFling`.
     */
    readonly flick?: {readonly velocity: number; readonly minTravel?: number};
    /** Which detent a release exactly between two settles on: the lower (default) or the higher index. */
    readonly tie?: 'lower' | 'higher';
  };
  /** false: a release past a dismiss line settles back (onDismissAttempt). Default true. */
  readonly canDismiss?: boolean;
  /** Gestures on. Default true; the commands work either way. */
  readonly isEnabled?: boolean;
  /** Hand the drag to and from a vertical scroll view inside (a sheet). Default false. */
  readonly isScrollHandoff?: boolean;
  /**
   * The settle spring, from the theme (`useMotionTransitions().spring(name)`): the view settles from the release
   * velocity with its numbers. Under Reduce Motion the transitions give a jump, and the view lands at once.
   */
  readonly settle: MotionTransition;
  /**
   * How the view moves on its own (a `snapTo`, or `rest` changing while idle): a timing from the theme
   * (`useMotionTransitions().timing(…)`) runs its curve natively. Omitted (or a spring): `snapTo` springs and a `rest`
   * change anchors without motion. Under Reduce Motion the view lands at once.
   */
  readonly move?: MotionTransition;
  /** A release settles on `move`'s timing too (a switch's thumb lands as a tap moves it), instead of `settle`. */
  readonly isMoveSettle?: boolean;
}

/** What `compileDragSpec` reads from the component's surroundings. */
export interface MotionDragContext {
  readonly isRTL: boolean;
  readonly isReduceMotion: boolean;
}

/** The view props a spec compiles to (`NativeDragSnapProps` without the values, events, ref and children). */
export type MotionDragViewSpec = Pick<
  NativeDragSnapProps,
  | 'axis'
  | 'detents'
  | 'index'
  | 'horizontal'
  | 'vertical'
  | 'canDismiss'
  | 'isReduceMotion'
  | 'isEnabled'
  | 'isRTL'
  | 'isScrollHandoff'
  | 'metrics'
>;

/** The view's free edge (platform/gestures DRAG_SNAP_FREE) and its rubber band with no limit (DRAG_SNAP_UNBOUNDED). */
const FREE = -1;
const UNBOUNDED = 1e9;
/** The view's settle spring where the spec's transition is the jump of Reduce Motion (the view lands at once anyway). */
const REDUCED_SETTLE = springPhysics(ASTRYX_SPRINGS.smooth);
const HELD_AXIS: MotionDragAxis = {before: 'held', after: 'held'};

function endOf(end: MotionDragEnd): number {
  if (end === 'free') {
    return FREE;
  }
  if (end === 'held') {
    return 0;
  }
  const limit = end.rubber;
  return Number.isFinite(limit) && limit > 0
    ? limit
    : limit > 0
      ? UNBOUNDED
      : 0;
}

function edgesOf(axis: MotionDragAxis | undefined): DragSnapEdges {
  const {before, after, dismissBefore, dismissAfter} = axis ?? HELD_AXIS;
  return {
    before: endOf(before),
    after: endOf(after),
    dismissBefore: dismissBefore ?? Number.NaN,
    dismissAfter: dismissAfter ?? Number.NaN,
  };
}

/**
 * The drag-and-snap view's props for [spec] (pure). A settle that is not a spring (a timing or a decay) is refused: the
 * view settles only on a spring from the release velocity.
 */
export function compileDragSpec(
  spec: MotionDragSpec,
  context: MotionDragContext,
): MotionDragViewSpec {
  const {settle} = spec;
  if (settle.type === 'timing' || settle.type === 'decay') {
    throw new Error(
      `Astryx: a drag settles on a spring from the release velocity; got a ${settle.type} transition.`,
    );
  }
  const spring =
    settle.type === 'spring'
      ? {
          stiffness: settle.stiffness,
          damping: settle.damping,
          mass: settle.mass,
        }
      : REDUCED_SETTLE;
  const metrics: DragSnapMetrics = {
    claim: spec.claim ?? 6,
    verticalIntent: spec.verticalIntent ?? 1,
    projectionFactor: spec.release?.project?.factor ?? 0,
    projectionMinTravel: spec.release?.project?.minTravel ?? 0,
    stepPerFling: spec.release?.stepPerFling ?? false,
    flickVelocity: spec.dismissFlick?.velocity ?? 0,
    flickMinTravel: spec.dismissFlick?.minTravel ?? 0,
    rubberDimension: spec.rubber?.dimension ?? 0,
    rubberCoefficient: spec.rubber?.coefficient ?? 0.55,
    spring,
    ...(spec.release?.tie === 'higher'
      ? {nearestTie: 'higher' as const}
      : null),
    ...(spec.release?.flick
      ? {
          stepFlickVelocity: spec.release.flick.velocity,
          stepFlickMinTravel: spec.release.flick.minTravel ?? 0,
        }
      : null),
    ...(spec.move?.type === 'timing'
      ? {
          move: {
            durationMs: spec.move.duration,
            easing: spec.move.bezier,
            ...(spec.isMoveSettle === true ? {isSettle: true} : null),
          },
        }
      : null),
  };
  return {
    axis:
      spec.axis === 'x'
        ? 'horizontal'
        : spec.axis === 'y'
          ? 'vertical'
          : 'either',
    detents: spec.detents,
    index: spec.rest,
    horizontal: edgesOf(spec.x),
    vertical: edgesOf(spec.y),
    canDismiss: spec.canDismiss ?? true,
    // A jump (the theme's Reduce Motion) lands at once whatever the system says; else the theme's setting.
    isReduceMotion: context.isReduceMotion || settle.type === 'jump',
    isEnabled: spec.isEnabled ?? true,
    isRTL: context.isRTL,
    isScrollHandoff: spec.isScrollHandoff ?? false,
    metrics,
  };
}

/** The drag's milestones (never a frame). */
export interface MotionDragEvents {
  readonly onStateChange?: (event: DragSnapStateChangeEvent) => void;
  readonly onSnap?: (event: DragSnapSnapEvent) => void;
  readonly onThreshold?: (event: DragSnapThresholdEvent) => void;
  /** A release crossed a dismiss line: the view holds where it was let go; `velocity` (dp/ms, + down / + right) is 0 from a binary that sends none. */
  readonly onDismiss?: (event: DragSnapDismissEvent) => void;
  readonly onDismissAttempt?: () => void;
}

/** The props `useMotionDrag` gives the drag-and-snap view (spread them; add the style, test id and children). */
export type MotionDragViewProps = MotionDragViewSpec &
  MotionGestureViewNodes &
  Required<
    Pick<
      NativeDragSnapProps,
      | 'onDragStateChange'
      | 'onSnap'
      | 'onThresholdCross'
      | 'onDismiss'
      | 'onDismissAttempt'
    >
  > & {readonly ref: React.RefObject<NativeDragSnapHandle | null>};

/** A spec bound to a component: the view's props, the drag's read-only values and its two commands. */
export interface MotionDrag {
  readonly viewProps: MotionDragViewProps;
  readonly values: {
    readonly x?: MotionValue<'number'>;
    readonly y?: MotionValue<'number'>;
    readonly progress?: MotionValue<'number'>;
  };
  /** Moves the view (and its values) to detent `index`: a spring, or a jump when `isAnimated` is false or under Reduce Motion. */
  snapTo(options: {
    readonly index: number;
    readonly isAnimated?: boolean;
  }): void;
  /** Places the view at `position` resting on `index`, with no event. */
  placeAt(options: {readonly position: number; readonly index: number}): void;
}

/**
 * Binds [spec] to the calling component's native drag-and-snap view: the view writes [drives] (motion roots the
 * component owns) natively, and [events] hear its milestones. Memoize [spec] (its object identity recompiles it); the
 * events may change every render (the latest are called). RTL and Reduce Motion are the theme's. The returned view props
 * keep their identity while the spec, the drives and those settings stay the same, so a re-render hands the view nothing
 * new.
 */
export function useMotionDrag(
  spec: MotionDragSpec,
  drives: MotionGestureDrives,
  events: MotionDragEvents,
): MotionDrag {
  const source = useMotionGestureView<NativeDragSnapHandle>(drives);
  const latest = React.useRef(events);
  React.useLayoutEffect(() => {
    latest.current = events;
  });
  const {isRTL, isReduceMotion} = useAstryx();
  const compiled = React.useMemo(
    () => compileDragSpec(spec, {isRTL, isReduceMotion}),
    [spec, isRTL, isReduceMotion],
  );
  const handlers = React.useMemo(
    () => ({
      onDragStateChange: (event: DragSnapStateChangeEvent) =>
        latest.current.onStateChange?.(event),
      onSnap: (event: DragSnapSnapEvent) => latest.current.onSnap?.(event),
      onThresholdCross: (event: DragSnapThresholdEvent) =>
        latest.current.onThreshold?.(event),
      onDismiss: (event: DragSnapDismissEvent) =>
        latest.current.onDismiss?.({
          axis: event.axis,
          direction: event.direction,
          velocity: Number.isFinite(event.velocity) ? event.velocity : 0,
        }),
      onDismissAttempt: () => latest.current.onDismissAttempt?.(),
    }),
    [],
  );
  const viewProps = React.useMemo<MotionDragViewProps>(
    () => ({
      ...compiled,
      ...gestureViewNodesOf(source),
      ...handlers,
      ref: source.ref,
    }),
    [compiled, source, handlers],
  );
  return React.useMemo(
    () => ({
      viewProps,
      values: source.values,
      snapTo: options => source.snapTo(options),
      placeAt: options => source.placeAt(options),
    }),
    [viewProps, source],
  );
}

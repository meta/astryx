// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Native interaction primitives, stage 2: drag-and-snap (study docs/research/native-vs-js-tradeoff,
 * section 6). The platform's `DragSnapView` (`@astryxdesign/react-native/controls`, read through
 * `AstryxPlatform.capability('controls')` in native.ts) runs a one-axis drag between detents on the UI thread: the claim, the velocity-aware snap (a release judged where it would coast, one stop per
 * fling), rubber bands at the ends, a dismiss line on either side, interruption at touch-down, Reduce Motion and RTL,
 * and the hand-off with a nested vertical scroll view (scroll-to-expand). The position reaches Animated.Values through
 * Animated's native driver, so no frame crosses to JavaScript; only the milestones do (drag state, snap, dismiss).
 * Without the view, components keep their drawn gesture (BottomSheet's and Toast's responder drags).
 *
 * The rules both platforms implement are this file's pure functions (dragSnapRelease, dragSnapHandoff, dragSnapBand):
 * the native views port them, and the tests hold them equal to the drawn components' own rules (BottomSheet's
 * sheetRelease, Toast's toastLeaves). Lab code, not a stable API.
 *
 *   const DragSnap = useNativeDragSnap();   // null: draw it (Jest, the web, an app without the controls package)
 *   <DragSnap axis="vertical" detents={[0, 300]} vertical={{...}} y={offset} metrics={…} ref={ref} …>{panel}</DragSnap>
 *   ref.current?.snapTo({index: 1, isAnimated: true});
 */
import React from 'react';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
} from 'react-native';
import type {
  DragSnapEdges,
  DragSnapMetrics,
  NativeDragSnapProps,
} from '../../../platform/src/index';
import {useStrings} from '../../i18n/strings';
import {usePlatformEnabled} from '../capabilities/context';
import {isIOS} from '../constants';
import {iosSheetTarget} from './iosSheetRelease';
import {nativeDragSnapView} from './native';

/** A free edge: the drag follows the finger past it. */
export const DRAG_SNAP_FREE = -1;
/** A rubber band with no limit (the resistance alone bounds it). */
export const DRAG_SNAP_UNBOUNDED = 1e9;

/**
 * Whether a component may fall back to its drawn drag (JavaScript responders setting a value per move) when the native
 * drag-and-snap view is absent: under Jest only (the recording host). Never on a device (motion never runs frame by frame
 * in JavaScript): there a component without the view rests at its stop, takes no drag and warns once (warnNoNativeDrag).
 */
export function isDrawnDragAllowed(): boolean {
  const host = globalThis as {process?: {env?: {NODE_ENV?: string}}};
  return host.process?.env?.NODE_ENV === 'test';
}

let warnedNoNativeDrag = false;

/**
 * One warning per process, in every build (Release logs included): the build has no native drag-and-snap view, so the
 * component named (the first to find it missing) and every other dragging component rest at their stops. The view
 * belongs to the `controls` capability; the warning names the line that links it.
 */
export function warnNoNativeDrag(component: string): void {
  if (warnedNoNativeDrag) {
    return;
  }
  warnedNoNativeDrag = true;
  console.warn(
    `Astryx: ${component} found no native drag-and-snap view, so it rests at its stop and does not drag (nor does any other sheet or toast in this app). The view is part of the "controls" capability, which this build does not link: add "controls" to package.json astryx.capabilities (or the plugin's capabilities in app.json), regenerate the native projects and rebuild. \`astryx-react-native doctor\` lists every component that needs it.`,
  );
}

/** @internal Test seam: the next missing view warns again. */
export function resetNoNativeDragWarningForTesting(): void {
  warnedNoNativeDrag = false;
}

/**
 * The platform's native drag-and-snap view in this subtree, or null (platform off, no controls package, or its view is
 * not registered here).
 * Placement: the view must sit INSIDE any gesture-owner frame that claims the same direction (a pager's or a story
 * viewer's horizontal owner, a vertical Slider's), never around it: a drag whose touch starts in an owner frame that
 * claims its axis belongs to that owner, so the view's pan never begins (iOS AstryxInnerGestureOwnerClaims, Android
 * GestureOwners.claims).
 */
export function useNativeDragSnap(): React.ComponentType<NativeDragSnapProps> | null {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(
    () => (isPlatformEnabled ? nativeDragSnapView() : null),
    [isPlatformEnabled],
  );
}

// ---- The rules (ported by the native views; tests hold them equal to the drawn components') ----------------------

/** UIScrollView's rubber band (BottomSheet internal/detents rubberBand). 0 for 0 or less. */
export function dragSnapRubber(
  overshoot: number,
  metrics: Pick<DragSnapMetrics, 'rubberDimension' | 'rubberCoefficient'>,
): number {
  const {rubberDimension: dimension, rubberCoefficient: coefficient} = metrics;
  if (overshoot <= 0 || dimension <= 0) {
    return 0;
  }
  return (1 - 1 / ((overshoot * coefficient) / dimension + 1)) * dimension;
}

/** Where a raw position (the finger's) is drawn: free, held or rubber-banded past the first and last detents. */
export function dragSnapBand(
  raw: number,
  detents: readonly number[],
  edges: Pick<DragSnapEdges, 'before' | 'after'>,
  metrics: Pick<DragSnapMetrics, 'rubberDimension' | 'rubberCoefficient'>,
): number {
  const first = detents[0] ?? 0;
  const last = detents[detents.length - 1] ?? 0;
  const past = (over: number, limit: number) =>
    limit < 0
      ? over
      : limit === 0
        ? 0
        : Math.min(limit, dragSnapRubber(over, metrics));
  if (raw < first) {
    return first - past(first - raw, edges.before);
  }
  if (raw > last) {
    return last + past(raw - last, edges.after);
  }
  return raw;
}

/**
 * The last stop a release at `at` has passed in the drag's direction (`dir` +1: the largest stop above `at`; −1: the
 * smallest stop below it); a release on a stop (within half a point) has not passed it. `fallback` without a direction
 * or when no stop lies behind the release. AstryxDragSnap.mm passedIndex.
 */
function passedIndex(
  at: number,
  dir: number,
  detents: readonly number[],
  fallback: number,
): number {
  const ON_STOP = 0.5;
  let passed = -1;
  detents.forEach((stop, i) => {
    if (
      dir > 0 &&
      stop <= at - ON_STOP &&
      (passed < 0 || stop > detents[passed]!)
    ) {
      passed = i;
    }
    if (
      dir < 0 &&
      stop >= at + ON_STOP &&
      (passed < 0 || stop < detents[passed]!)
    ) {
      passed = i;
    }
  });
  return passed < 0 ? fallback : passed;
}

/**
 * What a prop update does to the view (both native views port it: AstryxDragRelease.h AstryxDragIdleUpdate and
 * DragRelease.idleUpdate):
 * - `retarget`: a timed move of the view's own (not a release's) heads for a newer rest index at once;
 * - `none`: a drag or a move runs, the view holds after a dismissal (the component's exit runs on the values it drives;
 *   until the next drag or command), or the view already rests on its index;
 * - `move`: an index change while anchored moves there on the timed curve (with a timed move);
 * - `anchor`: the view rests on its index at once (first props, detents that moved, an index change without a timed move).
 */
export type DragSnapIdleUpdate = 'retarget' | 'none' | 'move' | 'anchor';

export function dragSnapIdleUpdate(state: {
  readonly isDragging: boolean;
  readonly isMoving: boolean;
  /** The running move is the view's own on the timed curve (a command or an index change), not a release's settle. */
  readonly isOwnTimedMove: boolean;
  readonly goalIndex: number;
  readonly isDismissHeld: boolean;
  readonly isAnchored: boolean;
  readonly wanted: number;
  readonly restIndex: number;
  /** The position is off the wanted detent (by more than 0.01). */
  readonly isOffRest: boolean;
  readonly hasTimedMove: boolean;
}): DragSnapIdleUpdate {
  if (
    state.isMoving &&
    state.isOwnTimedMove &&
    !state.isDragging &&
    state.wanted !== state.goalIndex
  ) {
    return 'retarget';
  }
  if (state.isDragging || state.isMoving || state.isDismissHeld) {
    return 'none';
  }
  if (
    !state.isAnchored ||
    state.wanted !== state.restIndex ||
    state.isOffRest
  ) {
    return state.isAnchored &&
      state.hasTimedMove &&
      state.wanted !== state.restIndex
      ? 'move'
      : 'anchor';
  }
  return 'none';
}

/**
 * The detent nearest `at`; exactly between two, the higher with `tieHigher`, else the lower. AstryxDragRelease.h
 * AstryxDragNearestIndex and DragRelease.nearestIndex port it.
 */
export function dragSnapNearestIndex(
  at: number,
  detents: readonly number[],
  tieHigher: boolean,
): number {
  let best = 0;
  for (let i = 1; i < detents.length; i++) {
    const d = Math.abs(detents[i]! - at);
    const b = Math.abs(detents[best]! - at);
    if (d < b || (tieHigher && d === b)) {
      best = i;
    }
  }
  return best;
}

/**
 * A finger still for longer than this (ms) before lifting has stopped: Android's VelocityTracker assumes a pointer
 * stopped after 40 ms without movement. The drawn drags (the Switch's) use the same number.
 */
export const DRAG_SNAP_STOP_MS = 40;

/**
 * The release velocity a drag decides with: none once the finger has been still for longer than DRAG_SNAP_STOP_MS
 * before lifting, so an earlier flick does not change the landing. AstryxDragRelease.h AstryxDragReleaseVelocity and
 * DragRelease.releaseVelocity port it; the drawn Switch drag calls it.
 */
export function dragSnapReleaseVelocity(
  velocity: number,
  sinceLastMoveMs: number,
): number {
  return sinceLastMoveMs > DRAG_SNAP_STOP_MS ? 0 : velocity;
}

/**
 * The step flick's detent: the first one beyond `at` (by more than half a point) in `direction`, else the end detent that
 * way. AstryxDragRelease.h AstryxDragStepFlickIndex and DragRelease.stepFlickIndex port it.
 */
export function dragSnapStepFlickIndex(
  at: number,
  direction: number,
  detents: readonly number[],
): number {
  const ON_STOP = 0.5;
  if (detents.length === 0) {
    return 0;
  }
  if (direction > 0) {
    const beyond = detents.findIndex(stop => stop > at + ON_STOP);
    return beyond < 0 ? detents.length - 1 : beyond;
  }
  for (let i = detents.length - 1; i >= 0; i--) {
    if (detents[i]! < at - ON_STOP) {
      return i;
    }
  }
  return 0;
}

export type DragSnapRelease =
  | {kind: 'dismiss'; direction: 1 | -1}
  | {kind: 'settle'; index: number; attempted: boolean};

/**
 * What a released drag does. `position` where the view is, `raw` where the finger would have taken it (before any
 * band), `velocity` dp/ms (+ along the axis), `travel` the drag's signed travel, `base` the detent it started from.
 * Dismiss when the projected position (or a flick) is past a dismiss line in the drag's direction; with stepPerFling a
 * throw from a taller stop steps to the next stop instead. Otherwise the detent nearest the projection, ahead of the
 * base in the drag's direction; with stepPerFling on Android at most one stop past the stop nearest the release
 * (Material's BottomSheetBehavior: a release at or past the half state flings on). On iOS a sheet (stepPerFling with a
 * projection) settles where UIKit's sheet settles (IOS_SHEET_RELEASE: a short coast and a return margin before the
 * release reaches the next stop, a longer one past it, and as many stops as the judged position covers). With canDismiss
 * false a release that would have dismissed (judged on `raw`) settles on the end detent and is an attempt.
 */
export function dragSnapRelease(
  input: {
    position: number;
    raw: number;
    velocity: number;
    travel: number;
    base: number;
    detents: readonly number[];
    edges: Pick<DragSnapEdges, 'dismissBefore' | 'dismissAfter'>;
    canDismiss: boolean;
  },
  metrics: Pick<
    DragSnapMetrics,
    | 'projectionFactor'
    | 'projectionMinTravel'
    | 'stepPerFling'
    | 'flickVelocity'
    | 'flickMinTravel'
    | 'stepFlickVelocity'
    | 'stepFlickMinTravel'
    | 'nearestTie'
  >,
): DragSnapRelease {
  const {position, raw, velocity, travel, base, detents, edges, canDismiss} =
    input;
  const first = detents[0] ?? 0;
  const last = detents[detents.length - 1] ?? 0;
  const dir = Math.sign(travel);
  const project = (at: number) =>
    metrics.projectionFactor > 0 &&
    Math.abs(travel) > metrics.projectionMinTravel
      ? at + velocity * metrics.projectionFactor
      : at;
  const nearestIndex = (value: number, among: readonly number[]) => {
    let best = 0;
    among.forEach((stop, i) => {
      if (Math.abs(stop - value) < Math.abs(among[best]! - value)) {
        best = i;
      }
    });
    return best;
  };
  const here = nearestIndex(Math.min(Math.max(position, first), last), detents);
  // The stop a fling counts from (stepPerFling): on iOS the last stop the release has passed, on Android the nearest.
  const from = isIOS() ? passedIndex(position, dir, detents, here) : here;
  /** The dismiss decision for a position: the side crossed (projection or flick), or 0. */
  const crossed = (at: number): 0 | 1 | -1 => {
    const projected = project(at);
    const flick =
      metrics.flickVelocity > 0 &&
      Math.abs(travel) >= metrics.flickMinTravel &&
      Math.abs(velocity) >= metrics.flickVelocity;
    if (
      dir > 0 &&
      Number.isFinite(edges.dismissAfter) &&
      (projected > edges.dismissAfter || (flick && velocity > 0))
    ) {
      return 1;
    }
    if (
      dir < 0 &&
      Number.isFinite(edges.dismissBefore) &&
      (projected < edges.dismissBefore || (flick && velocity < 0))
    ) {
      return -1;
    }
    return 0;
  };
  const side = crossed(position);
  if (side !== 0) {
    if (metrics.stepPerFling) {
      // A throw from a taller stop steps to the next stop; from the end stop (or past it) it dismisses.
      if (side > 0 && from < detents.length - 1 && position <= last) {
        return {kind: 'settle', index: from + 1, attempted: false};
      }
      if (side < 0 && from > 0 && position >= first) {
        return {kind: 'settle', index: from - 1, attempted: false};
      }
    }
    if (canDismiss) {
      return {kind: 'dismiss', direction: side};
    }
    return {
      kind: 'settle',
      index: side > 0 ? detents.length - 1 : 0,
      attempted: true,
    };
  }
  // A release that would have dismissed had the view been dismissible, judged where the finger would have taken it.
  const attempted =
    !canDismiss &&
    dragSnapRelease({...input, position: raw, canDismiss: true}, metrics)
      .kind === 'dismiss';
  const projected = project(position);
  if (!metrics.stepPerFling) {
    // A step flick (a switch's): the first detent beyond the release in the fling's direction, else the end detent.
    const stepFlick = metrics.stepFlickVelocity ?? 0;
    if (
      stepFlick > 0 &&
      Math.abs(travel) >= (metrics.stepFlickMinTravel ?? 0) &&
      Math.abs(velocity) >= stepFlick
    ) {
      return {
        kind: 'settle',
        index: dragSnapStepFlickIndex(position, Math.sign(velocity), detents),
        attempted,
      };
    }
    return {
      kind: 'settle',
      index: dragSnapNearestIndex(
        Math.min(Math.max(projected, first), last),
        detents,
        metrics.nearestTie === 'higher',
      ),
      attempted,
    };
  }
  // A sheet on iOS (with a projection): settled where UIKit's sheet settles it (IOS_SHEET_RELEASE), stops skipped as the
  // judged position covers them.
  if (isIOS() && metrics.projectionFactor > 0) {
    return {
      kind: 'settle',
      index: iosSheetTarget(position, velocity, dir, base, detents),
      attempted,
    };
  }
  const judged = projected;
  const ahead = (stop: number) =>
    dir > 0 ? stop >= base : dir < 0 ? stop <= base : true;
  const candidates = detents
    .map((stop, i) => ({stop, i}))
    .filter(({stop}) => ahead(stop));
  const pool =
    candidates.length > 0 ? candidates : detents.map((stop, i) => ({stop, i}));
  const clamped = Math.min(Math.max(judged, first), last);
  let target = pool[0]!;
  for (const entry of pool) {
    if (Math.abs(entry.stop - clamped) < Math.abs(target.stop - clamped)) {
      target = entry;
    }
  }
  const limit = Math.min(detents.length - 1, Math.max(0, from + dir));
  const index =
    dir > 0
      ? Math.min(target.i, limit)
      : dir < 0
        ? Math.max(target.i, limit)
        : target.i;
  return {kind: 'settle', index, attempted};
}

/**
 * Who moves for one step of a vertical drag over a nested scroll view (scroll-to-expand): the view (the sheet) while it
 * is below its first detent, or at it while the content is at its top and the finger pulls down; otherwise the content
 * scrolls. `delta` is the finger's step (+ down), `position` the view's, `contentAtTop` whether the content is at its top.
 * Content that runs out pulling down hands back to the view the next step (it is then at its top).
 */
export function dragSnapHandoff(input: {
  delta: number;
  position: number;
  firstDetent: number;
  contentAtTop: boolean;
}): 'view' | 'content' {
  const {delta, position, firstDetent, contentAtTop} = input;
  if (position > firstDetent + 0.5) {
    return 'view';
  }
  if (delta > 0 && contentAtTop) {
    return 'view';
  }
  return 'content';
}

/**
 * One finger step (`delta`, + down) shared between the view and its tracked scroll view, as UIKit's sheet shares it
 * with its tracked scroll view: the view takes the step while it is below its first detent, up to that detent, and the
 * rest scrolls the content; at the detent, a step up scrolls the content and a step down first scrolls the content back
 * to its top (`contentOffset`, its distance from the top) and moves the view with the rest. `view + content = delta`
 * on every step, so a drag across the boundary loses no travel. `content` is in finger terms (− = the content scrolls
 * forward). Precondition: `position >= firstDetent` (over a scroll view the view never moves above its first detent);
 * a negative `contentOffset` (an overscroll at the top) counts as at the top. The two native views port it
 * (dragSnapHandoff names the side of an unsplit step).
 */
export function dragSnapSplit(input: {
  delta: number;
  position: number;
  firstDetent: number;
  contentOffset: number;
}): {view: number; content: number} {
  const {delta, position, firstDetent} = input;
  const offset = Math.max(0, input.contentOffset);
  const above = position - firstDetent;
  if (above > 0.5 || (delta > 0 && offset <= 0.5)) {
    // Below the first detent (or pulling down with the content at its top): the view moves, but going up only as far as
    // the detent; the rest of the step scrolls the content.
    if (delta < 0 && above + delta < 0) {
      const view = -Math.max(0, above);
      return {view, content: delta - view};
    }
    return {view: delta, content: 0};
  }
  if (delta > 0) {
    // At the detent pulling down with the content scrolled: the content comes back to its top first.
    const content = Math.min(delta, offset);
    return {view: delta - content, content};
  }
  return {view: 0, content: delta};
}

/**
 * Whether a drag over a scroll view belongs to the content for its whole life, decided once at touch-down (UIKit's
 * tracked scroll view): it begins at the first detent with the content scrolled. Such a drag never moves the view; at
 * the content's top it overscrolls (rubber-bands) instead of handing back. A drag that begins with the content at its
 * top, or below the first detent, is shared step by step (dragSnapSplit).
 */
export function dragSnapLatchesContent(input: {
  position: number;
  firstDetent: number;
  contentOffset: number;
}): boolean {
  return input.position <= input.firstDetent + 0.5 && input.contentOffset > 0.5;
}

// The platform layer's declarations: the names stay exported here for one build.
export type {
  DragSnapAxis,
  DragSnapEdges,
  DragSnapLockedAxis,
  DragSnapState,
  DragSnapMetrics,
  DragSnapThresholdEvent,
  NativeDragSnapHandle,
  NativeDragSnapProps,
} from '../../../platform/src/index';

export interface DragSnapAccessibilityOptions {
  /** How many stops there are. */
  readonly count: number;
  /** The stop the view rests on (0 = the first detent). */
  readonly index: number;
  /** A stop's spoken name: the value screen readers read ("Half expanded", "2 of 3"). */
  readonly stopName: (index: number) => string;
  /** Move to a stop (the component's own path: its snapTo, its onDetentChange). */
  readonly onMove: (index: number) => void;
  /** A labelled dismiss action, when the view can be dismissed. */
  readonly dismiss?: {readonly label: string; readonly onDismiss: () => void};
  /** The adjust actions' names; the library's Expand / Collapse by default. */
  readonly labels?: {readonly increment: string; readonly decrement: string};
}

export interface DragSnapAccessibilityProps {
  readonly accessibilityRole: 'adjustable';
  readonly accessibilityValue: {
    readonly min: number;
    readonly max: number;
    readonly now: number;
    readonly text: string;
  };
  readonly accessibilityActions: ReadonlyArray<AccessibilityActionInfo>;
  readonly onAccessibilityAction: (event: AccessibilityActionEvent) => void;
}

/**
 * The accessibility of a drag-and-snap view's stops, for the element people focus (a sheet's grabber): spread the result
 * on it. It is an adjustable element whose value is the stop's name; increment moves one stop toward the first detent
 * (a sheet's taller stop), decrement one stop away (VoiceOver's swipe up/down, TalkBack's volume keys and actions),
 * and `dismiss` adds a labelled custom action (a dismissible view also wires `onAccessibilityEscape` to the same
 * `onDismiss`: iOS's escape gesture is the system's dismiss). The drag-snap view itself stays neutral: the component owns the element
 * (composition), as UIKit's grabber is adjustable and Material's sheet exposes expand / collapse / dismiss actions.
 */
export function useDragSnapAccessibility(
  options: DragSnapAccessibilityOptions,
): DragSnapAccessibilityProps {
  const strings = useStrings();
  const {count, index, stopName, onMove, dismiss, labels} = options;
  const last = Math.max(0, count - 1);
  const at = Math.min(Math.max(0, index), last);
  const live = React.useRef({at, last, onMove, dismiss});
  live.current = {at, last, onMove, dismiss};
  const onAccessibilityAction = React.useCallback(
    (event: AccessibilityActionEvent) => {
      const now = live.current;
      const name = event.nativeEvent.actionName;
      if (name === 'increment' && now.at > 0) {
        now.onMove(now.at - 1);
      } else if (name === 'decrement' && now.at < now.last) {
        now.onMove(now.at + 1);
      } else if (name === 'dismiss') {
        now.dismiss?.onDismiss();
      }
    },
    [],
  );
  const increment = labels?.increment ?? strings.sheetExpand;
  const decrement = labels?.decrement ?? strings.sheetCollapse;
  const dismissLabel = dismiss?.label;
  const accessibilityActions = React.useMemo(
    () => [
      {name: 'increment', label: increment},
      {name: 'decrement', label: decrement},
      ...(dismissLabel !== undefined
        ? [{name: 'dismiss', label: dismissLabel}]
        : []),
    ],
    [increment, decrement, dismissLabel],
  );
  return {
    accessibilityRole: 'adjustable',
    accessibilityValue: {
      min: 1,
      max: Math.max(1, count),
      now: Math.max(1, count) - at,
      text: stopName(at),
    },
    accessibilityActions,
    onAccessibilityAction,
  };
}

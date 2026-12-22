// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet detents (core snapOffsets.ts and useSheetGestures' release rule), as pure geometry: no React, no views.
 * A detent is an offset in dp from the fully open position (0 = fully open, larger = lower). Not exported.
 * Snap points here are viewport fractions in (0, 1] only: core's '<n>%' and '<n>px' strings have no portable form in
 * the RN contract (a number array), so they are not offered (BottomSheet's gaps).
 */
import {springFromResponseForm} from '@astryxdesign/react-native/theme';
import {springTimingCurve} from '@astryxdesign/react-native';
import {isIOS} from '../../internal/copies';
import {iosSheetTarget} from '../../platform/gestures/iosSheetRelease';
import {SHEET_DETENTS, SHEET_MOTION} from '../../internal/copies';

/** A fraction of the window height in (0, 1] as a visible height in dp, or null for anything else (core ignores it). */
export function snapHeight(point: number, windowHeight: number): number | null {
  return Number.isFinite(point) && point > 0 && point <= 1
    ? point * windowHeight
    : null;
}

export function isValidSnapPoint(point: number): boolean {
  return snapHeight(point, 1) !== null;
}

/**
 * The resting offsets of a sheet `sheetHeight` tall for the visible heights of its snap points: 0 first, ascending;
 * heights at or above the sheet are its fully open stop; offsets closer than `dedup` collapse to the taller one.
 */
export function detentOffsets(
  sheetHeight: number,
  snapPoints: ReadonlyArray<number> | undefined,
  windowHeight: number,
  dedup: number = SHEET_DETENTS.dedup,
): number[] {
  const collapsed = (snapPoints ?? [])
    .map(point => snapHeight(point, windowHeight))
    .filter(
      (height): height is number =>
        height !== null && height > 0 && height < sheetHeight,
    )
    .map(height => sheetHeight - height);
  const deduped: number[] = [];
  for (const offset of [0, ...collapsed].sort((a, b) => a - b)) {
    const last = deduped[deduped.length - 1];
    if (last === undefined || offset - last >= dedup) {
      deduped.push(offset);
    }
  }
  return deduped;
}

/** The peek's offset: the shortest stop when it shows a quarter of the sheet or less; null otherwise. */
export function peekOffset(
  offsets: ReadonlyArray<number>,
  sheetHeight: number,
): number | null {
  if (offsets.length < 2 || sheetHeight <= 0) {
    return null;
  }
  const shortest = offsets[offsets.length - 1]!;
  return sheetHeight - shortest <= SHEET_DETENTS.peekMaxRatio * sheetHeight
    ? shortest
    : null;
}

/** Past the lowest stop by this much (a share of the lowest stop's visible height) a release dismisses. */
export function dismissOffset(
  offsets: ReadonlyArray<number>,
  sheetHeight: number,
): number {
  const lowest = offsets[offsets.length - 1] ?? 0;
  return lowest + (sheetHeight - lowest) * SHEET_DETENTS.dismissOvershoot;
}

/**
 * The scrim's share (1 = full) at `offset`: full down to the shortest working stop, thinning onto a peek (to
 * SHEET_DETENTS.peekScrim) or, past the lowest stop, out toward the dismiss line (to 0). As a native-driver
 * interpolation: input offsets and output shares, clamped.
 */
export function scrimInterpolation(
  offsets: ReadonlyArray<number>,
  sheetHeight: number,
): {inputRange: number[]; outputRange: number[]} {
  const peek = peekOffset(offsets, sheetHeight);
  const fadeStart =
    peek !== null
      ? offsets[offsets.length - 2]!
      : (offsets[offsets.length - 1] ?? 0);
  const fadeEnd = peek !== null ? peek : dismissOffset(offsets, sheetHeight);
  const floor = peek !== null ? SHEET_DETENTS.peekScrim : 0;
  return fadeEnd > fadeStart
    ? {inputRange: [fadeStart, fadeEnd], outputRange: [1, floor]}
    : {inputRange: [fadeStart, fadeStart + 1], outputRange: [1, 1]};
}

export type SheetRelease = {kind: 'dismiss'} | {kind: 'settle'; offset: number};

/**
 * What a released drag does (core useSheetGestures settleFromDrag): it is judged where the sheet would coast to — the
 * release offset plus the velocity × UIKit's deceleration projection, for a drag longer than projectionMinTravel —
 * then: past the dismiss line downward, dismiss (or the lowest stop when the sheet may not); otherwise the stop
 * nearest the projection in the drag's direction (never back past the stop it started from). On Android a fling moves at
 * most one stop past the stop nearest where the finger let go. On iOS the settle stop is UIKit's sheet's
 * (platform/gestures/iosSheetRelease: a short coast before the release reaches the next stop, a longer one past it, as
 * many stops as it covers; `fromBottom`, the touch-down's height above the window's bottom edge, as there); the dismiss
 * line keeps the projection above.
 */
export function sheetRelease(input: {
  offset: number;
  velocity: number;
  travel: number;
  base: number;
  offsets: ReadonlyArray<number>;
  sheetHeight: number;
  canDismiss: boolean;
  fromBottom?: number;
}): SheetRelease {
  const {
    offset,
    velocity,
    travel,
    base,
    offsets,
    sheetHeight,
    canDismiss,
    fromBottom = Infinity,
  } = input;
  const lowest = offsets[offsets.length - 1] ?? 0;
  const projected =
    Math.abs(travel) > SHEET_DETENTS.projectionMinTravel
      ? projectedOffset(offset, velocity)
      : offset;
  const dir = Math.sign(travel);
  const here = offsets.indexOf(
    nearest(Math.min(Math.max(offset, 0), lowest), offsets),
  );
  // The stop a fling counts from (one stop per fling): the last stop the release has passed in the drag's direction on
  // iOS (UIKit's sheet keeps a stop the release lands on at any speed), the stop nearest the release on Android
  // (Material's BottomSheetBehavior). platform/gestures/dragSnap dragSnapRelease and AstryxDragSnap.mm hold the same rule.
  const from = isIOS() ? passedStop(offset, dir, offsets, here) : here;
  if (dir > 0 && projected > dismissOffset(offsets, sheetHeight)) {
    // A throw from a taller stop steps to the next stop; from the lowest stop (or below it) it dismisses.
    if (from < offsets.length - 1 && offset <= lowest) {
      return {kind: 'settle', offset: offsets[from + 1]!};
    }
    return canDismiss ? {kind: 'dismiss'} : {kind: 'settle', offset: lowest};
  }
  const ahead = (stop: number) =>
    dir > 0 ? stop >= base : dir < 0 ? stop <= base : true;
  const candidates = offsets.some(ahead) ? offsets.filter(ahead) : offsets;
  // On iOS the settle is UIKit's sheet's (platform/gestures/iosSheetRelease).
  if (isIOS()) {
    return {
      kind: 'settle',
      offset:
        offsets[
          iosSheetTarget(offset, velocity, dir, base, offsets, fromBottom)
        ]!,
    };
  }
  const target = nearest(Math.min(Math.max(projected, 0), lowest), candidates);
  // One stop per fling: no further than the neighbour, in the drag's direction, of the stop the fling counts from.
  const limit = offsets[Math.min(offsets.length - 1, Math.max(0, from + dir))]!;
  return {
    kind: 'settle',
    offset:
      dir > 0
        ? Math.min(target, limit)
        : dir < 0
          ? Math.max(target, limit)
          : target,
  };
}

/** The last stop (index) a release at `at` has passed in the drag's direction; a release on a stop (within half a point) has not passed it. */
function passedStop(
  at: number,
  dir: number,
  offsets: ReadonlyArray<number>,
  fallback: number,
): number {
  let passed = -1;
  offsets.forEach((stop, i) => {
    if (
      dir > 0 &&
      stop <= at - 0.5 &&
      (passed < 0 || stop > offsets[passed]!)
    ) {
      passed = i;
    }
    if (
      dir < 0 &&
      stop >= at + 0.5 &&
      (passed < 0 || stop < offsets[passed]!)
    ) {
      passed = i;
    }
  });
  return passed < 0 ? fallback : passed;
}

function nearest(value: number, offsets: ReadonlyArray<number>): number {
  return offsets.reduce(
    (best, stop) =>
      Math.abs(stop - value) < Math.abs(best - value) ? stop : best,
    offsets[0] ?? 0,
  );
}

/**
 * A spring in UIKit's response/damping-ratio form (`UISpringTimingParameters(dampingRatio:response:)` and SwiftUI's
 * `spring(response:dampingFraction:)`) as React Native's stiffness/damping/mass: with mass 1, stiffness = (2π / response)²
 * and damping = 4π · ratio / response. Response is in seconds; a ratio of 1 is critically damped (no bounce). The
 * library's springs are (duration, bounce) tokens now (theme/springs: response = duration, ratio = 1 − bounce); this
 * form stays for callers that have UIKit's numbers.
 */
export function springFromResponse({
  response,
  dampingRatio,
  mass = 1,
}: {
  response: number;
  dampingRatio: number;
  mass?: number;
}): {stiffness: number; damping: number; mass: number} {
  const omega = (2 * Math.PI) / response;
  return {
    stiffness: mass * omega * omega,
    damping: 2 * dampingRatio * mass * omega,
    mass,
  };
}

/**
 * The same spring as a timed curve (no initial velocity): theme/springs `springTimingCurve` for the response form.
 */
export function springCurve({
  response,
  dampingRatio,
}: {
  response: number;
  dampingRatio: number;
}): {duration: number; easing: (t: number) => number} {
  return springTimingCurve(
    springFromResponseForm({response, dampingRatio: Math.min(1, dampingRatio)}),
  );
}

/**
 * UIScrollView's rubber band: `overshoot` dp past an edge moves (1 − 1 / (overshoot · c / dimension + 1)) · dimension,
 * so the first points follow the finger at about `c` and the resistance grows toward `dimension`. 0 for 0 or less.
 */
export function rubberBand(
  overshoot: number,
  dimension: number,
  coefficient: number = SHEET_MOTION.rubberBand,
): number {
  if (overshoot <= 0 || dimension <= 0) {
    return 0;
  }
  return (1 - 1 / ((overshoot * coefficient) / dimension + 1)) * dimension;
}

/** Where a release at `offset` moving `velocity` dp/ms would coast to under UIKit's normal deceleration (0.998/ms). */
export function projectedOffset(offset: number, velocity: number): number {
  return offset + velocity * SHEET_DETENTS.projectionFactor;
}

export type NativeTallest = 'large' | 'fit' | 'height';

/**
 * The stops a native sheet host gets: the tallest — the platform's full height for `tall`, the content's own height
 * for `hug` (`budget` until it is measured), the budget for `capped` — then the snap points' visible heights below it
 * (same fractions, merging and order as the drawn sheet's detentOffsets). Heights in dp, tallest first.
 */
export function nativeStops(input: {
  height: 'hug' | 'capped' | 'tall';
  budget: number;
  fitHeight: number;
  snapPoints: ReadonlyArray<number> | undefined;
  windowHeight: number;
}): {tallest: NativeTallest; heights: number[]} {
  const {height, budget, fitHeight, snapPoints, windowHeight} = input;
  const tallestHeight =
    height === 'hug' && fitHeight > 0 ? Math.min(fitHeight, budget) : budget;
  const heights = detentOffsets(tallestHeight, snapPoints, windowHeight).map(
    offset => tallestHeight - offset,
  );
  return {
    tallest: height === 'tall' ? 'large' : height === 'hug' ? 'fit' : 'height',
    heights,
  };
}

/**
 * The stop a sheet opens at when no `detentIndex` is given, as an index into `visibleHeights` (tallest first): the stop
 * nearest the first snap point — UIKit's detent sheets open at the first detent the app lists (M2: the native sheet
 * opened at its tallest stop, so a peek-first sheet showed full height) — or 0, the full height, without snap points.
 * Heights are visible heights in dp; `windowHeight` turns the fraction into a height.
 */
export function firstSnapStop(
  visibleHeights: ReadonlyArray<number>,
  snapPoints: ReadonlyArray<number> | undefined,
  windowHeight: number,
): number {
  const target = snapHeight(snapPoints?.[0] ?? Number.NaN, windowHeight);
  if (target === null || visibleHeights.length === 0) {
    return 0;
  }
  let closest = 0;
  visibleHeights.forEach((height, index) => {
    if (
      Math.abs(height - target) < Math.abs(visibleHeights[closest]! - target)
    ) {
      closest = index;
    }
  });
  return closest;
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

export const IOS_SHEET_RELEASE = {
  coast: 0.99 / (1 - 0.99),
  returnMargin: 10,
  passedCoast: 170,
  passedReturnMargin: 30,
  pastStop: 25,
  returnMarginShare: 0.45,
  bottomBand: 120,
  bottomReturnMargin: 30,
} as const;

/** Within this of the drag's start, a stop is the start. */
const ON_STOP = 0.5;

/**
 * Whether a release at `at`, from a drag that began at the stop `base` moving `dir` (+1 / −1), is at least
 * IOS_SHEET_RELEASE.pastStop past a stop between its start and it.
 */
export function iosSheetPassedStop(
  at: number,
  dir: number,
  base: number,
  stops: readonly number[],
): boolean {
  const past = IOS_SHEET_RELEASE.pastStop;
  return stops.some(stop =>
    dir > 0
      ? stop > base + ON_STOP && stop <= at - past
      : dir < 0
        ? stop < base - ON_STOP && stop >= at + past
        : false,
  );
}

/**
 * IOS_SHEET_RELEASE's judged position for a release at `at` moving `velocity` (dp/ms), `dir` the drag's direction;
 * `fromBottom` is how far above the window's bottom edge the touch went down (unknown: Infinity).
 */
export function iosSheetJudged(
  at: number,
  velocity: number,
  dir: number,
  base: number,
  stops: readonly number[],
  fromBottom = Infinity,
): number {
  const first = stops[0] ?? 0;
  const last = stops[stops.length - 1] ?? 0;
  const here = Math.min(Math.max(at, first), last);
  let below = first;
  let above = last;
  for (const stop of stops) {
    if (stop <= here && stop > below) {
      below = stop;
    }
    if (stop >= here && stop < above) {
      above = stop;
    }
  }
  const passed = iosSheetPassedStop(at, dir, base, stops);
  const coast = passed
    ? IOS_SHEET_RELEASE.passedCoast
    : IOS_SHEET_RELEASE.coast;
  const nearBottom = dir < 0 && fromBottom < IOS_SHEET_RELEASE.bottomBand;
  const points = passed
    ? IOS_SHEET_RELEASE.passedReturnMargin
    : nearBottom
      ? IOS_SHEET_RELEASE.bottomReturnMargin
      : IOS_SHEET_RELEASE.returnMargin;
  const margin = Math.max(
    0,
    Math.min(points, (above - below) * IOS_SHEET_RELEASE.returnMarginShare),
  );
  return at + velocity * coast - dir * margin;
}

/**
 * The stop (index into ascending `stops`) UIKit's sheet settles a release on: the one nearest the judged position
 * among the stops from `base` on in the drag's direction (never back past the stop it started from); `fromBottom` as in
 * iosSheetJudged. Shared by dragSnapRelease (which has no window place: Infinity) and BottomSheet's sheetRelease.
 */
export function iosSheetTarget(
  at: number,
  velocity: number,
  dir: number,
  base: number,
  stops: readonly number[],
  fromBottom = Infinity,
): number {
  const first = stops[0] ?? 0;
  const last = stops[stops.length - 1] ?? 0;
  // Without travel there is no fling to judge: the stop nearest the release.
  const judged = Math.min(
    Math.max(
      dir === 0
        ? at
        : iosSheetJudged(at, velocity, dir, base, stops, fromBottom),
      first,
    ),
    last,
  );
  const ahead = (stop: number) =>
    dir > 0 ? stop >= base : dir < 0 ? stop <= base : true;
  let target = -1;
  stops.forEach((stop, i) => {
    if (!ahead(stop)) {
      return;
    }
    if (
      target < 0 ||
      Math.abs(stop - judged) < Math.abs(stops[target]! - judged)
    ) {
      target = i;
    }
  });
  if (target >= 0) {
    return target;
  }
  let nearest = 0;
  stops.forEach((stop, i) => {
    if (Math.abs(stop - judged) < Math.abs(stops[nearest]! - judged)) {
      nearest = i;
    }
  });
  return nearest;
}

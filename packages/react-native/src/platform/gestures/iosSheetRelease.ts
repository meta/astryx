// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Where UIKit's sheet settles a release, on iOS, for a sheet (a drag-and-snap view with stops and a projection):
 * the stop nearest the release's judged position, among the stops from the drag's start on in its direction, with no
 * limit on how many stops one fling covers. The judged position is the release position plus a coast of the release
 * velocity, less a return margin of points against the drag's direction (at most `returnMarginShare` of the gap
 * between the two stops around the release, so a release on the next stop still lands there):
 * - a release short of the next stop (no stop passed since the drag began): `coast` ms of velocity (UIScrollView's FAST
 *   deceleration, 0.99 per ms: 99 ms) and `returnMargin` pt;
 * - a release past a stop on the way (a stop between the drag's start and the release, the release at least
 *   `pastStop` pt past it): the longer `passedCoast` ms and `passedReturnMargin` pt, so a fast fling well past the
 *   middle stop carries on to the far stop, while the same speed short of it, or just past it, keeps it;
 * - a drag moving up that began within `bottomBand` pt of the window's bottom edge (a low stop's grabber), short of the
 *   next stop: `bottomReturnMargin` pt instead of `returnMargin`. UIKit's sheet there trails the finger by about 20 pt
 *   (measured from stops 80-88 pt above the bottom edge; about 6 pt from 145 pt), so a release goes back where the same
 *   finger from a stop higher on screen, or down from the top stop, moves on (measured: 150 pt at ~800 pt/s up
 *   from Showcase Maps' lowest stop goes back in UIKit). Dense SheetProbe grids (InlineSheetDragTests P1/P2: 100-200 pt
 *   x 400-1000 pt/s, eight runs per cell, at Maps' spacing in two places on screen and at 353/314) show the go-back
 *   boundary set by where on screen the drag starts, not by its direction or stop as such.
 * Measured on a non-modal UISheetPresentationController under the XCUITest finger (the example app's UI test SheetProbe,
 * iPhone 17 Pro iOS 26.2, InlineSheetDragTests): fraction and point grids from every stop and both ways from the middle
 * stop at 50-2500 pt/s, with the pan's own release velocity and translation read from the probe, over five stop
 * spacings (353/314, 75/112, 365/325 = Showcase Maps', 390/342 and the doc card's 131/81 pt): 1,514 of 1,560
 * releases alike. The release position `at` is where UIKit's pan places it: its translation from where it recognized,
 * without the finger's travel before that (its ~10 pt threshold, more on a fast drag), which the native view takes as its
 * first step and leaves out here (AstryxDragSnap.mm _preRecognition). AstryxDragSnap.mm (AstryxSheetTarget) ports it;
 * Android keeps Material's rule.
 */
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

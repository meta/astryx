// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The clock behind a story's progress segment, kept in JavaScript so pausing and resuming are exact, while the bar
 * itself animates on the native driver (./StoryProgress): JavaScript only starts, stops and restarts one animation per
 * segment; it never updates the bar per frame.
 *
 * A segment runs for `duration` ms. `fraction` is how much of it has played (0…1) as of the last pause; `startedAt` is
 * when it last started running (null while paused). Times are in ms on any monotonic clock (`performance.now()` in the
 * app, plain numbers in tests).
 */

export interface SegmentClock {
  /** Played share as of the last pause, 0…1. */
  readonly fraction: number;
  /** When it last started running, or null while paused. */
  readonly startedAt: number | null;
}

export const STOPPED_CLOCK: SegmentClock = {fraction: 0, startedAt: null};

const clamp01 = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

/** The played share at `now`. */
export function fractionAt(
  clock: SegmentClock,
  now: number,
  duration: number,
): number {
  if (clock.startedAt === null || !(duration > 0)) {
    return clamp01(clock.fraction);
  }
  return clamp01(clock.fraction + (now - clock.startedAt) / duration);
}

/** Starts (or resumes) the clock at `now`; already running, it is unchanged. */
export function resumeClock(clock: SegmentClock, now: number): SegmentClock {
  return clock.startedAt === null
    ? {fraction: clamp01(clock.fraction), startedAt: now}
    : clock;
}

/** Pauses the clock at `now`, keeping what has played. */
export function pauseClock(
  clock: SegmentClock,
  now: number,
  duration: number,
): SegmentClock {
  return {fraction: fractionAt(clock, now, duration), startedAt: null};
}

/** How long the segment still has to run, from `now`. */
export function remainingMs(
  clock: SegmentClock,
  now: number,
  duration: number,
): number {
  if (!(duration > 0)) {
    return 0;
  }
  return Math.max(0, (1 - fractionAt(clock, now, duration)) * duration);
}

/** A segment's fill outside the running one: full before it, empty after it. */
export function settledFill(index: number, current: number): 0 | 1 {
  return index < current ? 1 : 0;
}

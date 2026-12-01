// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file holdBegin.ts
 * @input What the held-finger proof records on the page: the landing, the
 *   timer tasks and the commit that shows the held look, on the page's clock
 * @output Where the hold began: the gesture arena's deadline timer, or an
 *   input dated after the deadline
 * @position Shared by the PageControl held-finger proof
 *   (PageControl.interaction.browser.spec.ts) and its unit test
 */

/** UIPageControl's interaction delay, ms. */
export const HOLD_MS = 155;
/** WebKit's page clocks keep whole milliseconds. */
export const CLOCK_SLOP_MS = 2;

/** A timer the page ran, on the page's clock. */
export interface TimerTask {
  id: number;
  delay: number;
  due: number;
  ranAt: number | null;
  scheduledAt: number;
  /** The timer task that set it, if any. */
  parentId: number | null;
}

/** The commit that shows the held look. */
export interface HeldFlip {
  at: number;
  task: TimerTask | null;
  /** The pointer or touch event being dispatched at the commit, if any. */
  input: {type: string; timeStamp: number} | null;
  fadedAt: number | null;
}

/** What the held-finger proof records on the page, on the page's clock. */
export interface HeldClock {
  /** The landing's pointer and touch event timeStamps. */
  landings: number[];
  /** When the page dispatched the landing, on the same clock. */
  dispatchedAt: number;
  /** The timer task that runs now. */
  task: TimerTask | null;
  timers: TimerTask[];
  frames: number[];
  flip: HeldFlip | null;
}

export interface HoldBegin {
  /** The timer task of the commit, and the task that set it. */
  task: TimerTask | null;
  parent: TimerTask | undefined;
  /** The earliest the deadline can be, as the gesture arena dates it. */
  earliest: number;
  /** The gesture arena's deadline timer, when the hold began from it. */
  holdTimer: TimerTask | undefined;
  /** An input dated after the deadline began the hold. */
  isLateInput: boolean;
}

/** Where the hold began, for the commit that shows the held look. */
export function holdBegin(clock: HeldClock, flip: HeldFlip): HoldBegin {
  // The hold begins where the gesture arena learns its deadline has passed.
  // That is the hold timer's own task, or the one 0 ms task the arena sets
  // after the deadline when that timer ran late. It is also any input dated
  // after the deadline that the page dispatches first. The look commits there.
  const task = flip.task;
  const parent = clock.timers.find(timer => timer.id === task?.parentId);
  // The deadline is 155 ms after the landing, as the gesture arena dates it.
  // The arena's clock never runs back, so a busy page that dispatches the
  // landing late can date it as late as that dispatch.
  const earliest = Math.min(...clock.landings) + HOLD_MS;
  const latest = Math.max(clock.dispatchedAt, ...clock.landings) + HOLD_MS;
  const candidate =
    task != null &&
    task.delay === 0 &&
    parent != null &&
    task.scheduledAt >= earliest
      ? parent
      : task;
  const holdTimer =
    candidate != null &&
    candidate.due >= earliest - CLOCK_SLOP_MS &&
    candidate.due <= latest + CLOCK_SLOP_MS
      ? candidate
      : undefined;
  const isLateInput =
    holdTimer == null &&
    flip.input != null &&
    flip.input.timeStamp >= earliest - CLOCK_SLOP_MS;
  return {task, parent, earliest, holdTimer, isLateInput};
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  holdBegin,
  type HeldClock,
  type HeldFlip,
  type TimerTask,
} from './holdBegin';

/** A timer the page ran or cleared. */
function timer(
  id: number,
  scheduledAt: number,
  delay: number,
  ranAt: number | null,
  parentId: number | null = null,
): TimerTask {
  return {id, delay, due: scheduledAt + delay, ranAt, scheduledAt, parentId};
}

function clockOf(
  landing: number,
  dispatchedAt: number,
  timers: TimerTask[],
): HeldClock {
  return {
    landings: [landing, landing],
    dispatchedAt,
    task: null,
    timers,
    frames: [],
    flip: null,
  };
}

function flipAt(
  at: number,
  task: TimerTask | null,
  input: HeldFlip['input'] = null,
): HeldFlip {
  return {at, task, input, fadedAt: null};
}

describe('holdBegin', () => {
  it('finds the deadline timer when the look commits in its own task', () => {
    const deadline = timer(1, 551, 144, 695);
    const result = holdBegin(
      clockOf(540, 551, [deadline]),
      flipAt(698, deadline),
    );
    expect(result.holdTimer).toBe(deadline);
    expect(result.isLateInput).toBe(false);
  });

  it('finds the deadline timer when the look commits in the 0 ms yield it sets after running late', () => {
    const deadline = timer(1, 551, 144, 720);
    const yieldTask = timer(2, 720, 0, 720.5, 1);
    const result = holdBegin(
      clockOf(540, 551, [deadline, yieldTask]),
      flipAt(721, yieldTask),
    );
    expect(result.holdTimer).toBe(deadline);
  });

  // A Chromium run under load: a move from before the deadline reached the
  // page late, so the arena waited 50 ms after its on-time deadline.
  it('finds the deadline timer when the look commits in the 50 ms wait for input still queued', () => {
    const deadline = timer(1, 875.7, 147.6, 1022.9);
    const wait = timer(2, 1023, 50, 1073.2, 1);
    const result = holdBegin(
      clockOf(868.3, 876.2, [deadline, wait]),
      flipAt(1073.5, wait),
    );
    expect(result.holdTimer).toBe(deadline);
  });

  // A WebKit run: the wait was pending when a move dated after the deadline
  // came, and that move ended it.
  it('finds the deadline timer when an input dated after the deadline ends a pending wait', () => {
    const deadline = timer(1, 590, 153, 743);
    const wait = timer(2, 743, 50, null, 1);
    const result = holdBegin(
      clockOf(586, 590, [deadline, wait]),
      flipAt(782, null, {type: 'pointermove', timeStamp: 777}),
    );
    expect(result.holdTimer).toBe(deadline);
  });

  it('finds the deadline timer through a wait that a later late input extended', () => {
    const deadline = timer(1, 551, 144, 695);
    const wait = timer(2, 695, 50, 745, 1);
    const extended = timer(3, 745, 50, 795, 2);
    const result = holdBegin(
      clockOf(540, 551, [deadline, wait, extended]),
      flipAt(796, extended),
    );
    expect(result.holdTimer).toBe(deadline);
  });

  it('takes no input dated before the deadline as the one that ends a pending wait', () => {
    const deadline = timer(1, 551, 144, 695);
    const wait = timer(2, 695, 50, null, 1);
    const result = holdBegin(
      clockOf(540, 551, [deadline, wait]),
      flipAt(720, null, {type: 'pointermove', timeStamp: 650}),
    );
    expect(result.holdTimer).toBeUndefined();
    expect(result.isLateInput).toBe(false);
  });

  it('takes no other 50 ms timer for the hold', () => {
    const other = timer(1, 600, 50, 650);
    const result = holdBegin(clockOf(540, 551, [other]), flipAt(651, other));
    expect(result.holdTimer).toBeUndefined();
    expect(result.isLateInput).toBe(false);
  });

  it('keeps a deadline timer that ran late as the hold timer, so the proof judges its own lateness', () => {
    const deadline = timer(1, 551, 144, 777);
    const wait = timer(2, 777, 50, 827, 1);
    const result = holdBegin(
      clockOf(540, 551, [deadline, wait]),
      flipAt(828, wait),
    );
    expect(result.holdTimer).toBe(deadline);
    expect((result.holdTimer?.ranAt ?? 0) - (result.holdTimer?.due ?? 0)).toBe(
      82,
    );
  });
});

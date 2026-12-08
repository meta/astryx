// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sheetCloseWait.test.ts
 * @input Uses vitest, sheetCloseWait and a recording animator
 * @output Unit tests for the wait at the peek: where it waits, how it moves
 *   there and back, the release it continues, and how it follows the sheet
 * @position Testing; validates sheetCloseWait.ts with jsdom
 *
 * SYNC: When sheetCloseWait.ts changes, update these tests to match.
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {springs} from '../motion/uikit/springs';
import {
  createSheetCloseWait,
  refusalWaitOffset,
  type SheetCloseWait,
  type SheetRelease,
} from './sheetCloseWait';

interface AnimatorCall {
  method: 'animate' | 'set';
  args: unknown[];
}

// The animator the wait moves the panel with, recorded.
const recorded = vi.hoisted(() => ({
  calls: [] as AnimatorCall[],
  crossFades: false,
  y: 0,
}));

vi.mock('../motion/animator', () => ({
  animatorFor: () => ({
    set: ({y}: {y: number}) => {
      recorded.calls.push({method: 'set', args: [{y}]});
      recorded.y = y;
    },
    animate: (...args: unknown[]) => {
      // A move with no options passes none.
      if (args[2] === undefined) {
        args.length = 2;
      }
      recorded.calls.push({method: 'animate', args});
      recorded.y = (args[0] as {y: number}).y;
      return {finished: Promise.resolve(true)};
    },
    reducedMotion: () => (recorded.crossFades ? 'crossfade' : 'none'),
  }),
}));

describe('refusalWaitOffset', () => {
  // The grabber's band, `--spacing-6` in the default theme.
  const GRABBER_BAND = 24;

  it('waits at the height the caller gave a peek, however short', () => {
    expect(refusalWaitOffset(790, 800, GRABBER_BAND)).toBe(790);
  });

  it('does not move a sheet shorter than the grabber band', () => {
    expect(refusalWaitOffset(null, 20, GRABBER_BAND)).toBe(0);
  });
});

describe('createSheetCloseWait', () => {
  let dialog: HTMLDialogElement;
  let panel: HTMLElement;
  let grabber: HTMLElement;
  // The sheet as useSheetGestures reads it: 400 px tall with no surface
  // below the screen, resting fully open.
  let height: number;
  let peekOffset: number | null;
  const inset = {current: 0};
  const active = {current: 0};
  const drag: {current: unknown} = {current: null};
  const release: {current: SheetRelease | null} = {current: null};
  const waits: SheetCloseWait[] = [];

  function makeWait() {
    const wait = createSheetCloseWait([
      {current: panel},
      () => height,
      () => ({peekOffset}),
      inset,
      active,
      drag,
      release,
    ]);
    waits.push(wait);
    return wait;
  }

  /**
   * A swipe that asks to close the sheet, letting go `offset` px down at
   * `velocity` px/s, as useSheetGestures notes it.
   */
  function letGo(offset: number, velocity: number, isTouch = false) {
    release.current = {offset, velocity, isTouch};
  }

  beforeEach(() => {
    recorded.calls = [];
    recorded.crossFades = false;
    recorded.y = 0;
    height = 400;
    peekOffset = null;
    inset.current = 0;
    active.current = 0;
    drag.current = null;
    release.current = null;
    dialog = document.createElement('dialog');
    panel = document.createElement('div');
    grabber = document.createElement('div');
    grabber.getBoundingClientRect = vi.fn(
      () => ({height: 24, bottom: 24}) as DOMRect,
    );
    panel.append(grabber);
    dialog.append(panel);
    document.body.append(dialog);
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => {
        callback(0);
        return 1;
      }),
    );
  });

  afterEach(() => {
    for (const wait of waits.splice(0)) {
      wait.clear();
    }
    dialog.remove();
    vi.unstubAllGlobals();
  });

  it('waits at the peek detent, continuing the swipe that asked from where it let go', () => {
    // Stops at 300 and a 60px sliver of a 400px sheet: the sliver's offset,
    // 340, is the peek. The finger let go 390 px down and still.
    peekOffset = 340;
    const wait = makeWait();
    wait.sync(true, false);
    letGo(390, 0);
    wait.sync(true, true);
    expect(recorded.calls).toEqual([
      // From where the finger let go...
      {method: 'set', args: [{y: 390}]},
      // ...back up to the peek, at the release's velocity: under the
      // fast-release speed the settle is critically damped.
      {
        method: 'animate',
        args: [
          {y: 340},
          {spring: springs.sheetDetent, velocity: {y: 0}},
          {touchRelease: false},
        ],
      },
    ]);
  });

  it("takes UIKit's fast settle and the touch release after a finger's flick", () => {
    const wait = makeWait();
    wait.sync(true, false);
    letGo(120, 1400, true);
    wait.sync(true, true);
    expect(recorded.calls.at(-1)).toEqual({
      method: 'animate',
      args: [
        {y: 300},
        {spring: springs.sheetReleaseFast, velocity: {y: 1400}},
        {touchRelease: true},
      ],
    });
  });

  it('spends the release in the commit that starts asking; any other commit drops it', () => {
    const wait = makeWait();
    wait.sync(true, false);
    letGo(200, 600);
    wait.sync(true, true);
    expect(recorded.calls[0]).toEqual({method: 'set', args: [{y: 200}]});
    expect(release.current).toBeNull();
    // A release whose commit asks nothing, such as one the owner refuses, is
    // dropped: a later asking moves from rest.
    const later = makeWait();
    later.sync(true, false);
    letGo(200, 600);
    later.sync(true, false);
    recorded.calls = [];
    later.sync(true, true);
    expect(recorded.calls).toEqual([
      {method: 'animate', args: [{y: 300}, {spring: springs.sheetDetent}]},
    ]);
  });

  it('waits once a drag that runs when the asking starts ends', () => {
    const wait = makeWait();
    wait.sync(true, false);
    drag.current = {};
    wait.sync(true, true);
    expect(recorded.calls).toEqual([]);
    // The drag ends on its detent; the sheet syncs again and waits.
    drag.current = null;
    wait.sync(true, true);
    expect(recorded.y).toBe(300);
  });

  it('follows a new peek on each sync, reading the grab handle once', () => {
    // A resize, a rotation or new snap points move the peek; the host syncs
    // after the commit each makes.
    peekOffset = 320;
    const wait = makeWait();
    wait.sync(true, true);
    expect(recorded.y).toBe(320);
    peekOffset = 340;
    wait.sync(true, true);
    expect(recorded.calls.at(-1)).toEqual({method: 'set', args: [{y: 340}]});
    // A move under half a pixel is not one.
    recorded.calls = [];
    wait.sync(true, true);
    expect(recorded.calls).toEqual([]);
    expect(grabber.getBoundingClientRect).toHaveBeenCalledTimes(1);
  });

  it('keeps a quarter of the sheet in view with no peek detent, moving from rest', () => {
    const wait = makeWait();
    wait.sync(true, true);
    expect(recorded.calls).toEqual([
      {method: 'animate', args: [{y: 300}, {spring: springs.sheetDetent}]},
    ]);
  });

  it('waits below the detent it rests at, the surface below the screen left out', () => {
    // A half detent, 200 px down, of a sheet that keeps 40 px below the
    // screen: a quarter of 360 px stays in view, 270 px below full.
    active.current = 200;
    inset.current = 40;
    const wait = makeWait();
    wait.sync(true, true);
    expect(recorded.y).toBe(70);
  });

  it('never keeps less than the grab handle in view', () => {
    // A 64px sheet: a quarter is 16 px, under the 24px handle.
    height = 64;
    const wait = makeWait();
    wait.sync(true, true);
    expect(recorded.y).toBe(40);
  });

  it('returns to the detent it left, from rest, when the asking ends', () => {
    const wait = makeWait();
    wait.sync(true, true);
    wait.sync(true, false);
    expect(recorded.calls.at(-1)).toEqual({
      method: 'animate',
      args: [{y: 0}, {spring: springs.sheetDetent}],
    });
    // Nothing more to return from.
    recorded.calls = [];
    wait.sync(true, false);
    expect(recorded.calls).toEqual([]);
  });

  it("keeps the panel's opacity transition off while Reduce Motion cross-fades a move", async () => {
    recorded.crossFades = true;
    panel.style.transitionProperty = 'transform, opacity';
    const wait = makeWait();
    wait.sync(true, true);
    expect(panel.style.transitionProperty).toBe('transform');
    // The fade has ended and its opacity is cleared: the transition is back.
    await Promise.resolve();
    await Promise.resolve();
    expect(panel.style.transitionProperty).toBe('transform, opacity');
  });

  it('does not wait while a drag runs or before the sheet is measured', () => {
    height = 0;
    const wait = makeWait();
    wait.sync(true, true);
    expect(recorded.calls).toEqual([]);
  });
});

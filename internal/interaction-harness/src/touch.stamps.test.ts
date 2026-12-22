// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touch.stamps.test.ts
 * @input touch.ts's check of a WebKit `scriptedStamps` play's page counts
 * @output Unit cases: a page that stamped one touch event per step and one
 *   touch pointer event per finger a step changed passes. A lost or an added
 *   event, or one that matched no step, fails by name, since stamps pair
 *   events with steps in order. A page that lost its stamps fails too.
 * @position Node unit tests beside the harness's browser self-tests.
 *
 * SYNC: When modified, update touch.ts (scriptedStampLoss,
 *   scriptedStampsScript).
 */

import {describe, expect, it} from 'vitest';
import {drag, toTouchEvents} from './scripts';
import {scriptedStampLoss, type ScriptedStampCounts} from './touch';

// A one-finger drag: a touch-down, 6 moves and a lift.
const steps = toTouchEvents(
  drag({x: 200, y: 400}, {x: 200, y: 300}, {durationMs: 100, hz: 60}),
);

const exact = (): ScriptedStampCounts => ({
  touch: {start: 1, move: 6, end: 1, cancel: 0},
  pointer: {start: 1, move: 6, end: 1, cancel: 0},
  unmatched: 0,
});

describe('scriptedStampLoss', () => {
  it('passes a page that stamped every event of the script once', () => {
    expect(steps.filter(step => step.type === 'touchMove')).toHaveLength(6);
    expect(scriptedStampLoss(steps, exact())).toBeNull();
  });

  it('fails a page that lost a move, which would shift the stamps after it', () => {
    const counts = exact();
    const lost = {...counts, pointer: {...counts.pointer, move: 5}};
    expect(scriptedStampLoss(steps, lost)).toMatch(
      /stamped 5 of 6 pointer move events: a lost or added event shifts/,
    );
  });

  it('fails a page that stamped an event the script does not send', () => {
    const counts = exact();
    const added = {...counts, touch: {...counts.touch, move: 7}};
    expect(scriptedStampLoss(steps, added)).toMatch(/7 of 6 touch move events/);
  });

  it('fails a page with an event that matched no step', () => {
    expect(scriptedStampLoss(steps, {...exact(), unmatched: 1})).toMatch(
      /1 events that match no step/,
    );
  });

  it('fails a page that lost its stamps', () => {
    expect(scriptedStampLoss(steps, null)).toMatch(/lost its stamps/);
  });
});

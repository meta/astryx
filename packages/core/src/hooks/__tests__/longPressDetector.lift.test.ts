// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {
  createLongPressDetector,
  type LongPressTouchEvent,
} from '../longPressDetector';

/**
 * A touch event the detector reads, with the lift's cancel recorded. `id`
 * names a finger; `changed` lists the fingers a start adds or a lift ends.
 */
function touch(
  timeStamp: number,
  points: ReadonlyArray<{x: number; y: number; id?: number}>,
  changed?: ReadonlyArray<number>,
): {event: LongPressTouchEvent; prevented: () => boolean} {
  let prevented = false;
  const event = {
    cancelable: true,
    preventDefault: () => {
      prevented = true;
    },
    timeStamp,
    touches: points.map(point => ({
      clientX: point.x,
      clientY: point.y,
      identifier: point.id,
    })),
    ...(changed == null
      ? {}
      : {changedTouches: changed.map(identifier => ({identifier}))}),
  };
  return {event, prevented: () => prevented};
}

describe('createLongPressDetector: the lift of a press that fired', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('cancels the lift of a touch press that fired', () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10}]).event);
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    const lift = touch(600, []);
    detector.touchEnd(lift.event);
    expect(lift.prevented()).toBe(true);
  });

  it('arms the click guard at that cancel, so the late mousedown, mouseup and click reach nothing (spec:AST-094 FR21)', () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10}]).event);
    vi.advanceTimersByTime(500);
    const link = document.createElement('a');
    link.href = '#';
    document.body.append(link);
    const heard = vi.fn();
    const types = ['mousedown', 'mouseup', 'click'] as const;
    for (const type of types) {
      link.addEventListener(type, heard);
    }
    try {
      detector.touchEnd({...touch(600, []).event, view: window});
      // WebKit sends these after a cancelled lift, aimed at what is under the
      // finger.
      for (const type of types) {
        link.dispatchEvent(
          new MouseEvent(type, {bubbles: true, cancelable: true, detail: 1}),
        );
      }
      expect(heard).not.toHaveBeenCalled();
    } finally {
      link.remove();
    }
  });

  it("leaves a tap's lift alone", () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10}]).event);
    vi.advanceTimersByTime(100);
    const lift = touch(100, []);
    detector.touchEnd(lift.event);
    vi.advanceTimersByTime(1_000);
    expect(onLongPress).not.toHaveBeenCalled();
    expect(lift.prevented()).toBe(false);
  });

  it('leaves the next press alone: only the lift of the press that fired is cancelled', () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10}]).event);
    vi.advanceTimersByTime(500);
    detector.touchEnd(touch(600, []).event);
    detector.touchStart(touch(1_000, [{x: 10, y: 10}]).event);
    vi.advanceTimersByTime(100);
    const tap = touch(1_100, []);
    detector.touchEnd(tap.event);
    expect(tap.prevented()).toBe(false);
  });

  it('leaves the lift alone when a press started by hand fires: its caller owns its pointer events', () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.start({x: 10, y: 10});
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    const lift = touch(600, []);
    detector.touchEnd(lift.event);
    expect(lift.prevented()).toBe(false);
  });

  it('cancels nothing a touch cancel cannot cancel', () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10}]).event);
    vi.advanceTimersByTime(500);
    const cancel = {
      ...touch(600, []).event,
      cancelable: false,
      preventDefault: vi.fn(),
    };
    detector.touchEnd(cancel);
    expect(cancel.preventDefault).not.toHaveBeenCalled();
  });

  it("leaves a disabled detector's tap alone after a fired press whose lift it never saw", () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10, id: 1}]).event);
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    // Finger 1's lift never reaches the detector. Then the detector is off,
    // and its handlers are inert. The next touch reuses identifier 1.
    detector.setOptions({onLongPress, disabled: true});
    detector.touchStart(touch(1_000, [{x: 10, y: 10, id: 1}], [1]).event);
    const tap = touch(1_100, [], [1]);
    detector.touchEnd(tap.event);
    expect(tap.prevented()).toBe(false);
  });

  it('leaves the lift of a second finger alone, and cancels the lift of the finger that fired', () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10, id: 1}]).event);
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    const both = [
      {x: 10, y: 10, id: 1},
      {x: 40, y: 40, id: 2},
    ];
    detector.touchStart(touch(600, both).event);
    const second = touch(700, [{x: 10, y: 10, id: 1}], [2]);
    detector.touchEnd(second.event);
    expect(second.prevented()).toBe(false);
    const lift = touch(800, [], [1]);
    detector.touchEnd(lift.event);
    expect(lift.prevented()).toBe(true);
  });

  it('leaves the lift of a new touch alone when it reuses the identifier of the touch that fired', () => {
    const onLongPress = vi.fn();
    const detector = createLongPressDetector({onLongPress});
    detector.touchStart(touch(0, [{x: 10, y: 10, id: 0}], [0]).event);
    vi.advanceTimersByTime(500);
    expect(onLongPress).toHaveBeenCalledTimes(1);
    // A second finger joins while the first is still down.
    const both = [
      {x: 10, y: 10, id: 0},
      {x: 40, y: 40, id: 1},
    ];
    detector.touchStart(touch(600, both, [1]).event);
    // Finger 0's lift never reaches the detector. A new touch then takes the
    // free identifier 0 beside finger 1, and lifts.
    const again = [
      {x: 40, y: 40, id: 1},
      {x: 10, y: 10, id: 0},
    ];
    detector.touchStart(touch(800, again, [0]).event);
    const lift = touch(900, [{x: 40, y: 40, id: 1}], [0]);
    detector.touchEnd(lift.event);
    expect(lift.prevented()).toBe(false);
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {
  createLongPressDetector,
  type LongPressTouchEvent,
} from '../longPressDetector';

/** A touch event the detector reads, with the lift's cancel recorded. */
function touch(
  timeStamp: number,
  points: ReadonlyArray<{x: number; y: number}>,
): {event: LongPressTouchEvent; prevented: () => boolean} {
  let prevented = false;
  const event = {
    cancelable: true,
    preventDefault: () => {
      prevented = true;
    },
    timeStamp,
    touches: points.map(point => ({clientX: point.x, clientY: point.y})),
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
});

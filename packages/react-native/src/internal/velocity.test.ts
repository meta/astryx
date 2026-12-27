// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The recent-velocity tracker (internal/velocity): arithmetic only. */
import {
  createVelocityTracker,
  VELOCITY_MIN_SPAN_MS,
  VELOCITY_WINDOW_MS,
} from './velocity';

describe('createVelocityTracker', () => {
  it('reads the last 100 ms only: a slow drag that ends fast is fast; one that pauses is still', () => {
    expect(VELOCITY_WINDOW_MS).toBe(100);
    const tracker = createVelocityTracker();
    for (let t = 0; t <= 1000; t += 50) {
      tracker.add(t / 10, 0, t);
    } // 0.1 dp/ms for a second
    tracker.add(160, 0, 1020);
    tracker.add(220, 0, 1040);
    expect(tracker.velocity().vx).toBeCloseTo((220 - 95) / (1040 - 950)); // from the oldest sample inside the window
    tracker.add(220, 0, 1300); // held still, then nothing new
    expect(tracker.velocity()).toEqual({vx: 0, vy: 0});
  });

  it('is zero with fewer than two samples; a repeated timestamp replaces the last sample', () => {
    const tracker = createVelocityTracker();
    expect(tracker.velocity()).toEqual({vx: 0, vy: 0});
    tracker.add(0, 0, 0);
    tracker.add(10, 20, 20);
    tracker.add(24, 60, 20);
    expect(tracker.velocity()).toEqual({vx: 1.2, vy: 3});
    tracker.reset();
    expect(tracker.velocity()).toEqual({vx: 0, vy: 0});
  });

  it('G2: a velocity needs two samples at least 16 ms apart inside the window — one coarse step is not a flick', () => {
    expect(VELOCITY_MIN_SPAN_MS).toBe(16);
    // A synthetic swipe (adb input swipe, a coarse HID driver): a slow drag whose last step lands 2 ms after the one
    // before it. Read over those two samples alone it is 2.5 dp/ms; over the window's 16 ms floor there is no second
    // sample, so the drag reads as still rather than as a flick.
    const coarse = createVelocityTracker();
    for (let step = 0; step <= 8; step++) {
      coarse.add(step * 7.5, 0, step * 100);
    }
    coarse.add(65, 0, 802);
    expect(coarse.velocity()).toEqual({vx: 0, vy: 0});
    // Two samples 16 ms apart do count.
    const quick = createVelocityTracker();
    quick.add(0, 0, 0);
    quick.add(32, 0, 16);
    expect(quick.velocity().vx).toBe(2);
    // So does a real flick sampled every frame: the oldest sample in the window to the newest.
    const flick = createVelocityTracker();
    for (let t = 0; t <= 64; t += 8) {
      flick.add(t * 1.5, 0, t);
    }
    expect(flick.velocity().vx).toBeCloseTo(1.5);
  });
});

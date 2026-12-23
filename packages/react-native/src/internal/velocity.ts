// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A drag's recent velocity (dp per ms), from the samples of the last `VELOCITY_WINDOW_MS` only — as UIKit's and
 * Android's velocity trackers do — so a slow drag that ends with a short flick reads as a flick, and a quick start that
 * ends still reads as still. Samples are page coordinates with the event timestamp (ms). The samples must span at least
 * one frame (`VELOCITY_MIN_SPAN_MS`), so one coarse step never reads as a flick; every release rule that reads this
 * velocity also asks for a minimum travel. `createVelocityTracker` and `VelocityTracker` are on the root API
 * (src/helpers); the constants stay internal.
 */

/** How far back the velocity looks: the platforms' trackers use about this horizon. A gesture parameter, not a style. */
export const VELOCITY_WINDOW_MS = 100;

/**
 * The shortest time the samples a velocity is read from may span: one frame at 60 Hz. A drag whose samples inside the
 * window span less (one coarse step from a synthetic driver, two events of one frame) has no velocity: a single step
 * cannot count as a flick (G2: an Android synthetic swipe's last step read as one). A gesture parameter, not a style.
 */
export const VELOCITY_MIN_SPAN_MS = 16;

/** @since 0.1.0 */
export interface VelocityTracker {
  /** Adds a sample (page x, page y, timestamp in ms); a sample at or before the last one's time replaces it. */
  add(x: number, y: number, t: number): void;
  /**
   * The velocity over the recent window (dp/ms): from the oldest sample inside it to the newest. Zero with fewer than
   * two samples in the window (a finger that paused) or when they span less than `VELOCITY_MIN_SPAN_MS`. Add moves,
   * not the release (its point repeats the last move's).
   */
  velocity(): {vx: number; vy: number};
  reset(): void;
}

/**
 * A tracker of a drag's recent velocity (dp per ms) over the last `windowMs` of samples (default
 * VELOCITY_WINDOW_MS), as the library's sheets, pagers and swipe rows read a flick. Public on the root API:
 *
 *   const tracker = React.useRef(createVelocityTracker()).current;
 *   onResponderMove: e => tracker.add(e.nativeEvent.pageX, e.nativeEvent.pageY, e.nativeEvent.timestamp),
 *   onResponderRelease: () => { const {vy} = tracker.velocity(); tracker.reset(); if (vy > 0.5) dismiss(); },
 *
 * @since 0.1.0
 */
export function createVelocityTracker(
  windowMs = VELOCITY_WINDOW_MS,
): VelocityTracker {
  let samples: {x: number; y: number; t: number}[] = [];
  return {
    add(x, y, t) {
      const last = samples[samples.length - 1];
      if (last && t <= last.t) {
        samples[samples.length - 1] = {x, y, t: last.t};
      } else {
        samples.push({x, y, t});
      }
      const newest = samples[samples.length - 1]!.t;
      while (samples.length > 1 && samples[0]!.t < newest - windowMs) {
        samples.shift();
      }
    },
    velocity() {
      if (samples.length < 2) {
        return {vx: 0, vy: 0};
      }
      const newest = samples[samples.length - 1]!;
      const oldest = samples[0]!;
      const dt = newest.t - oldest.t;
      if (!(dt >= VELOCITY_MIN_SPAN_MS)) {
        return {vx: 0, vy: 0};
      }
      return {vx: (newest.x - oldest.x) / dt, vy: (newest.y - oldest.y) / dt};
    },
    reset() {
      samples = [];
    },
  };
}

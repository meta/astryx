// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file busy.clock.test.ts
 * @input Synthetic control frames (no browser)
 * @output The control's clock. Its readings follow the control's animation
 *   time across turns and gaps, whatever the stamps say, also for frames
 *   stamped late and put out of order. A frame near a turn, or one that
 *   repeats the position before it, gets no reading. Includes the cases of
 *   the animator spec's former clock. With the control ahead, a frame
 *   stamped late after a stall is dated on its own leg, and stale frames
 *   presented out of order are dated in draw order between their neighbours.
 * @position Unit test of ./busy's controlClock and pageTimesOnControls
 */

import {describe, expect, it} from 'vitest';
import {controlClock, pageTimesOnControls} from './busy';
import {inPresentationOrder, type TrackedFrame} from './frames';

const FRAME = 1000 / 60;

/** The control's x at animation time `ms`: 240 px one way every 400 ms. */
function xAt(ms: number): number {
  const leg = Math.floor(ms / 400);
  const along = ((ms % 400) / 400) * 240;
  return leg % 2 === 0 ? along : 240 - along;
}

/** One frame per animation time in `times`, stamped `late(i)` ms after it. */
function control(
  times: readonly number[],
  late: (i: number) => number = () => 0,
): TrackedFrame[] {
  return times.map((ms, i) => ({
    t: 5000 + ms + late(i),
    box: {x: xAt(ms), y: 0, width: 12, height: 12},
    pixels: 144,
  }));
}

/** Animation times one frame apart, from `from` to `to`. */
function frameTimes(from: number, to: number): number[] {
  const out: number[] = [];
  for (let ms = from; ms <= to; ms += FRAME) {
    out.push(ms);
  }
  return out;
}

/** Each frame's animation time, by its stamp (frames as `control` made them). */
function timesByStamp(
  times: readonly number[],
  frames: readonly TrackedFrame[],
): Map<number, number> {
  return new Map(frames.map((frame, i) => [frame.t, times[i]]));
}

/**
 * Expects every reading to equal its frame's animation time, both measured
 * from the earliest frame read, and returns the readings.
 */
function expectAnimationTimes(
  clock: Map<number, number>,
  times: Map<number, number>,
): {ms: number; at: number}[] {
  const read = [...clock].map(([t, at]) => ({ms: times.get(t) ?? NaN, at}));
  read.sort((a, b) => a.ms - b.ms);
  for (const reading of read) {
    expect(reading.at - read[0].at).toBeCloseTo(reading.ms - read[0].ms, 6);
  }
  return read;
}

describe('controlClock', () => {
  it('reads the animation time across turns, whatever the stamps say', () => {
    // Three turns, at 400, 800 and 1200 ms; every other frame stamped 12 ms
    // late, as a loaded machine presents them.
    const times = frameTimes(250, 1450);
    const frames = control(times, i => (i % 2) * 12);
    const clock = controlClock(frames);
    expectAnimationTimes(clock, timesByStamp(times, frames));
    // Every frame at least 36 px from both ends is read, and no other.
    for (const frame of frames) {
      const x = frame.box?.x ?? -1;
      expect(clock.has(frame.t)).toBe(x >= 36 && x <= 204);
    }
  });

  it('gives no reading to a frame near a turn', () => {
    // The turn is at 400 ms. At 360 and 410 ms the box is 24 and 6 px from
    // the end, where the two times that its position gives are close.
    const frames = control([300, 360, 410, 470]);
    const clock = controlClock(frames);
    expect(clock.has(frames[1].t)).toBe(false);
    expect(clock.has(frames[2].t)).toBe(false);
    expect(clock.get(frames[3].t)! - clock.get(frames[0].t)!).toBeCloseTo(
      170,
      6,
    );
  });

  it('reads across a gap of a whole leg or more', () => {
    const times = [100, 120, 540, 560, 1300];
    const frames = control(times);
    const read = expectAnimationTimes(
      controlClock(frames),
      timesByStamp(times, frames),
    );
    expect(read).toHaveLength(times.length);
  });

  it('reads late frames that inPresentationOrder put out of order at their own time', () => {
    // Frames one frame apart across the turn at 400 ms. Their stamps run 20
    // to 50 ms late in turn, so a frame can land after later frames.
    const times = frameTimes(50, 750);
    const late = [0, 45, 22, 0, 30, 50, 0, 20];
    const made = control(times, i => late[i % late.length]);
    const byStamp = timesByStamp(times, made);
    const frames = inPresentationOrder(made);
    // The stamps did reorder the frames.
    expect(
      frames.some(
        (frame, i) =>
          i > 0 && byStamp.get(frame.t)! < byStamp.get(frames[i - 1].t)!,
      ),
    ).toBe(true);
    const read = expectAnimationTimes(controlClock(frames), byStamp);
    expect(read.length).toBeGreaterThan(frames.length / 2);
  });

  it('reads the first usable frame and the next one right when a turn lies between them', () => {
    // At 338.3 ms the box is at 203 px on its way out, just inside the band.
    // The frames after it sit within 36 px of the end until 466.3 ms. There
    // the next usable frame is at 200.2 px, on its way back.
    const times = Array.from({length: 60}, (_, i) => 338 + 1 / 3 + i * 16);
    const frames = control(times);
    const clock = controlClock(frames);
    expect(clock.has(frames[0].t)).toBe(true);
    expect(frames.slice(1, 8).some(frame => clock.has(frame.t))).toBe(false);
    expect(clock.has(frames[8].t)).toBe(true);
    expectAnimationTimes(clock, timesByStamp(times, frames));
  });

  it('reads every frame at its own time when the first frame is stamped 50 ms late', () => {
    // The late first frame does not set the origin, so it moves no reading.
    const times = Array.from({length: 60}, (_, i) => 100 + i * 16);
    const frames = control(times, i => (i === 0 ? 50 : 0));
    const clock = controlClock(frames);
    expect(clock.has(frames[0].t)).toBe(true);
    expectAnimationTimes(clock, timesByStamp(times, frames));
  });

  it('gives no reading to a frame that repeats the position before it', () => {
    // The second frame shows the first frame's position, stamped a frame later.
    const frames = control([100, 100, 150], i => (i === 1 ? FRAME : 0));
    const clock = controlClock(frames);
    expect(clock.has(frames[1].t)).toBe(false);
    expect(clock.get(frames[2].t)! - clock.get(frames[0].t)!).toBeCloseTo(
      50,
      6,
    );
  });
});

describe('pageTimesOnControls', () => {
  it('dates a frame stamped late after a stall on the leg the control ahead shows', () => {
    // The frame drawn at 1050 ms comes after a stall, stamped 300 ms late.
    // The first control is then 250 ms into its cycle, on its way out. On its
    // way back it shows the same place at 550 ms, nearer the stamp. The
    // control ahead, 200 ms ahead, is near its far end only on the way out.
    const start = 5000;
    const drawn = [
      ...frameTimes(600, 1040),
      1050,
      ...frameTimes(1350 + FRAME, 1800),
    ];
    const stampOf = (ms: number) => start + ms + (ms === 1050 ? 300 : 0);
    const box = (x: number) => ({x, y: 0, width: 12, height: 12});
    const first = drawn.map(ms => ({
      t: stampOf(ms),
      box: box(xAt(ms)),
      pixels: 144,
    }));
    const ahead = drawn.map(ms => ({
      t: stampOf(ms),
      box: box(xAt(ms + 200)),
      pixels: 144,
    }));
    const times = pageTimesOnControls(first, {
      ahead,
      controlStarts: [start, start - 200],
    });
    expect(times.get(stampOf(1050))).toBeCloseTo(start + 1050, 6);
    for (const ms of drawn) {
      expect(times.get(stampOf(ms)) ?? start + ms).toBeCloseTo(start + ms, 6);
    }
  });

  it('dates frames drawn before a capture gap and presented after it between their neighbours, not a cycle off', () => {
    // The cast stops for 1.5 s. Its first two frames after that were drawn
    // just after the last frame before it, and carry the stamps of their
    // presentation, 1.5 s late and 2 ms apart. Fresh frames follow.
    const start = 5000;
    const box = (x: number) => ({x, y: 0, width: 12, height: 12});
    const shots = [
      ...frameTimes(600, 1040).map(ms => ({at: ms, stamp: ms})),
      {at: 1050, stamp: 2550},
      {at: 1050 + FRAME, stamp: 2552},
      ...frameTimes(2565, 2800).map(ms => ({at: ms, stamp: ms})),
    ];
    const first = shots.map(({at, stamp}) => ({
      t: start + stamp,
      box: box(xAt(at)),
      pixels: 144,
    }));
    const ahead = shots.map(({at, stamp}) => ({
      t: start + stamp,
      box: box(xAt(at + 200)),
      pixels: 144,
    }));
    const times = pageTimesOnControls(first, {
      ahead,
      controlStarts: [start, start - 200],
    });
    for (const [stamp, at] of [
      [2550, 1050],
      [2552, 1050 + FRAME],
    ]) {
      const late = times.get(start + stamp);
      expect(late == null || Math.abs(late - (start + at)) < 1e-6).toBe(true);
    }
    for (const {at, stamp} of shots) {
      if (stamp !== 2550 && stamp !== 2552) {
        expect(times.get(start + stamp) ?? start + at).toBeCloseTo(
          start + at,
          6,
        );
      }
    }
  });

  it('places a burst that opens the cast after notBefore, and leaves it undated when more than one cycle fits', () => {
    // The cast's first two frames were drawn just after the thaw at 1000 and
    // are presented 1.5 s late. Fresh frames follow from 2565 on.
    const start = 5000;
    const box = (x: number) => ({x, y: 0, width: 12, height: 12});
    const shots = [
      {at: 1010, stamp: 2510},
      {at: 1010 + FRAME, stamp: 2512},
      ...frameTimes(2565, 2800).map(ms => ({at: ms, stamp: ms})),
    ];
    const track = (aheadMs: number) =>
      shots.map(({at, stamp}) => ({
        t: start + stamp,
        box: box(xAt(at + aheadMs)),
        pixels: 144,
      }));
    const dated = (notBefore?: number) =>
      pageTimesOnControls(track(0), {
        ahead: track(200),
        controlStarts: [start, start - 200],
        notBefore,
      });
    // Without notBefore, the stamps keep their cycle: a cycle or more off.
    const kept = dated();
    expect(
      Math.abs((kept.get(start + 2510) ?? 0) - (start + 1010)),
    ).toBeGreaterThan(700);
    // After a thaw at 1000, two cycles fit before 2565 (1010 and 1810): no
    // time.
    const after = dated(start + 1000);
    expect(after.has(start + 2510)).toBe(false);
    expect(after.has(start + 2512)).toBe(false);
    // Drawn just after a thaw at 2000 instead, one cycle fits: its own.
    const lateShots = [
      {at: 2010, stamp: 2510},
      {at: 2010 + FRAME, stamp: 2512},
      ...frameTimes(2565, 2800).map(ms => ({at: ms, stamp: ms})),
    ];
    const lateTrack = (aheadMs: number) =>
      lateShots.map(({at, stamp}) => ({
        t: start + stamp,
        box: box(xAt(at + aheadMs)),
        pixels: 144,
      }));
    const lateTimes = pageTimesOnControls(lateTrack(0), {
      ahead: lateTrack(200),
      controlStarts: [start, start - 200],
      notBefore: start + 2000,
    });
    expect(lateTimes.get(start + 2510)).toBeCloseTo(start + 2010, 6);
    expect(lateTimes.get(start + 2512)).toBeCloseTo(start + 2010 + FRAME, 6);
    for (const {at, stamp} of lateShots.slice(2)) {
      expect(lateTimes.get(start + stamp) ?? start + at).toBeCloseTo(
        start + at,
        6,
      );
    }
  });

  it('dates a frame a stalled renderer presents a display interval after a capture burst between its neighbours, not a cycle late', () => {
    // The renderer stalls for 470 ms. It then presents the frame it drew at
    // 1135, and 13 ms later the one it drew at 1151.7, before fresh frames
    // from 1620 on. The second stale frame is too far after the first for a
    // capture burst, and its stamp is 469 ms late.
    const start = 5000;
    const box = (x: number) => ({x, y: 0, width: 12, height: 12});
    const shots = [
      ...frameTimes(600, 1126).map(ms => ({at: ms, stamp: ms + 7})),
      {at: 1135, stamp: 1607.7},
      {at: 1151.7, stamp: 1620.9},
      ...frameTimes(1620, 1900).map(ms => ({at: ms, stamp: ms + 17.5})),
    ];
    const track = (aheadMs: number) =>
      shots.map(({at, stamp}) => ({
        t: start + stamp,
        box: box(xAt(at + aheadMs)),
        pixels: 144,
      }));
    const times = pageTimesOnControls(track(0), {
      ahead: track(200),
      controlStarts: [start, start - 200],
    });
    const late = times.get(start + 1620.9);
    expect(late == null || Math.abs(late - (start + 1151.7)) < 1e-6).toBe(true);
    for (const {at, stamp} of shots) {
      expect(times.get(start + stamp) ?? start + at).toBeCloseTo(start + at, 6);
    }
  });

  it('dates a run of frames a stalled renderer presents one display interval apart, each between its neighbours, not a cycle late', () => {
    // After a 470 ms stall the renderer presents three frames it queued,
    // 16.7 ms apart, then fresh frames.
    const start = 5000;
    const box = (x: number) => ({x, y: 0, width: 12, height: 12});
    const queued = [1151.7, 1151.7 + FRAME, 1151.7 + 2 * FRAME];
    const shots = [
      ...frameTimes(600, 1126).map(ms => ({at: ms, stamp: ms + 7})),
      {at: 1135, stamp: 1607.7},
      ...queued.map((at, i) => ({at, stamp: 1620.9 + i * FRAME})),
      ...frameTimes(1660, 1900).map(ms => ({at: ms, stamp: ms + 17.5})),
    ];
    const track = (aheadMs: number) =>
      shots.map(({at, stamp}) => ({
        t: start + stamp,
        box: box(xAt(at + aheadMs)),
        pixels: 144,
      }));
    const times = pageTimesOnControls(track(0), {
      ahead: track(200),
      controlStarts: [start, start - 200],
    });
    for (const [i, at] of queued.entries()) {
      const dated = times.get(start + 1620.9 + i * FRAME);
      expect(dated == null || Math.abs(dated - (start + at)) < 1e-6).toBe(true);
    }
    expect(
      queued.filter((_, i) => times.has(start + 1620.9 + i * FRAME)).length,
    ).toBeGreaterThan(0);
    for (const {at, stamp} of shots) {
      expect(times.get(start + stamp) ?? start + at).toBeCloseTo(start + at, 6);
    }
  });
});

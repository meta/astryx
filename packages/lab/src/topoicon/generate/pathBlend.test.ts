// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pathBlend.test.ts
 * @input Small runs of lines, curves and arcs
 * @output Tests the blend of two runs
 * @position Internal to Lab; colocated test for pathBlend.ts
 */

import {describe, expect, it} from 'vitest';

import {parse, pointAt, type Segment} from './modulate';
import {blendPaths} from './pathBlend';

const run = (d: string): Segment[] => parse(d).slice(1);
const points = (segs: readonly Segment[]) =>
  segs.flatMap(s => Array.from({length: 21}, (_, i) => pointAt(s, i / 20)));

const ARC = run('M0 10A10 10 0 0 1 10 0');
const DRAWN = run('M0 9.9Q0 6.1 2.9 3L3 2.9Q6.1 0 9.9 0');

describe('blendPaths', () => {
  it('is the first run at 0 and the arc at 1', () => {
    const first = points(blendPaths(DRAWN, ARC, 0));
    for (const p of points(DRAWN)) {
      const nearest = Math.min(
        ...first.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])),
      );
      expect(nearest).toBeLessThan(0.3);
    }
    expect(first[0]).toEqual([0, 9.9]);
    for (const [x, y] of points(blendPaths(DRAWN, ARC, 1))) {
      expect(Math.hypot(x - 10, y - 10)).toBeCloseTo(10, 2);
    }
  });

  it('is one connected run between them, and moves evenly', () => {
    const ends = [0, 0.5, 1].map(share => {
      const segs = blendPaths(DRAWN, ARC, share);
      segs.slice(1).forEach((s, i) => {
        expect(
          Math.hypot(s.p0[0] - segs[i].end[0], s.p0[1] - segs[i].end[1]),
        ).toBeLessThan(1e-9);
      });
      return points(segs);
    });
    ends[1].forEach((p, i) => {
      expect(p[0]).toBeCloseTo((ends[0][i][0] + ends[2][i][0]) / 2, 9);
      expect(p[1]).toBeCloseTo((ends[0][i][1] + ends[2][i][1]) / 2, 9);
    });
  });

  it('shrinks to a point', () => {
    const point = run('M3 4L3 4');
    for (const p of points(blendPaths(DRAWN, point, 1))) {
      expect(p[0]).toBeCloseTo(3, 9);
      expect(p[1]).toBeCloseTo(4, 9);
    }
  });
});

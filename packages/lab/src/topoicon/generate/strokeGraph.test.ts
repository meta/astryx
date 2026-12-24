// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file strokeGraph.test.ts
 * @input Every outline drawing of the Lucide and Heroicons fixtures, and
 *   small hand-made strokes
 * @output Tests the outline loops, the measured stroke width, the node
 *   degrees and Euler's formula
 * @position Internal to Lab; colocated test for strokeGraph.ts
 */

import {describe, expect, it} from 'vitest';

import {
  eulerHolds,
  outlineLoops,
  resolveGraphParams,
  strokeGraph,
} from './strokeGraph';
import {exactPathsOf} from '../__tests__/harness';
import type {ExactPath} from '../format/types';

const graphOf = (d: string, rule: ExactPath['rule'] = 'evenodd') =>
  strokeGraph(outlineLoops([{rule, d}]));
const degrees = (d: string) =>
  graphOf(d)
    .nodes.map(n => n.degree)
    .sort((a, b) => a - b);

const LINE = 'M5 11h14a1 1 0 0 1 0 2H5a1 1 0 0 1 0-2z';
const PLUS =
  'M11 5a1 1 0 0 1 2 0v6h6a1 1 0 0 1 0 2h-6v6a1 1 0 0 1-2 0v-6H5a1 1 0 0 1 0-2h6z';
const RING =
  'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20zM12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z';

describe('stroke graph', () => {
  it.each([
    ['lucide-tests.bin', 81, 2, 0.05],
    ['heroicons-tests.bin', 25, 1.5, 0.15],
  ])(
    '%s: every outline drawing pairs all its strokes and fits V - E = parts - holes',
    (file, count, strokeWidth, tolerance) => {
      const drawings = exactPathsOf(file, 'outline');
      expect(drawings.length).toBe(count);
      for (const {name, paths, parts, holes} of drawings) {
        const g = strokeGraph(outlineLoops(paths));
        expect([g.parts, g.holes], name).toEqual([parts, holes]);
        expect(g.unpaired, name).toBe(0);
        expect(g.vertices - g.edges, name).toBe(parts - holes);
        if (g.sides.length) {
          expect(
            Math.abs((g.width ?? 0) - strokeWidth),
            name + ' stroke width',
          ).toBeLessThanOrEqual(tolerance);
        }
      }
    },
  );

  it('reads line ends, junctions, bends and rings', () => {
    expect(degrees(LINE)).toEqual([1, 1]);
    expect(degrees(PLUS)).toEqual([1, 1, 1, 1, 4]);
    // An open corner: one bend and two ends.
    expect(degrees('M4 5a1 1 0 0 1 2 0v13h13a1 1 0 0 1 0 2H4z')).toEqual([
      1, 1, 2,
    ]);
    const ring = graphOf(RING);
    expect([ring.rings, ring.nodes.length, ring.edges]).toEqual([1, 0, 0]);
    expect(eulerHolds(ring)).toBe(true);
  });

  it('a dot is one vertex and does not count as a stroke', () => {
    const dots = graphOf('M12 10a2 2 0 1 1 0 4a2 2 0 1 1 0-4z');
    expect(dots.width).toBeNull();
    expect(dots.solids).toEqual([0]);
    expect(eulerHolds(dots)).toBe(true);
  });

  it('reads the stroke width from the drawing, and takes a given one', () => {
    const thin = 'M5 11h14a.75.75 0 0 1 0 1.5H5a.75.75 0 0 1 0-1.5z';
    expect(graphOf(thin).width).toBeCloseTo(1.5, 5);
    const wide = outlineLoops([{rule: 'evenodd', d: 'M4 8h16v4H4z'}]);
    expect(strokeGraph(wide).width).toBeNull();
    expect(strokeGraph(wide, resolveGraphParams({strokeWidth: 4})).width).toBe(
      4,
    );
    expect(() => resolveGraphParams({nope: 1})).toThrow(/unknown/);
  });

  it('a contour drawn in either direction gives the same loops', () => {
    const cw = outlineLoops([{rule: 'nonzero', d: 'M4 4H20V20H4z'}])[0];
    const ccw = outlineLoops([{rule: 'nonzero', d: 'M4 4V20H20V4z'}])[0];
    expect(cw.hole).toBe(false);
    expect(ccw.hole).toBe(false);
    const turns = [cw, ccw].map(l => {
      const [a, b] = l.segs;
      return Math.sign(
        (a.end[0] - a.p0[0]) * (b.end[1] - b.p0[1]) -
          (a.end[1] - a.p0[1]) * (b.end[0] - b.p0[0]),
      );
    });
    expect(turns).toEqual([1, 1]);
  });

  it('cuts arcs into quarter circles and keeps an elliptic arc on its ellipse', () => {
    const [ring] = outlineLoops([{rule: 'evenodd', d: RING}]);
    expect(ring.segs.length).toBe(4);
    expect(ring.length).toBeCloseTo(2 * Math.PI * 10, 0);
    const [oval] = outlineLoops([
      {rule: 'evenodd', d: 'M12 8a8 4 0 1 1 0 8a8 4 0 1 1 0-8z'},
    ]);
    for (const {end} of oval.segs) {
      expect(((end[0] - 12) / 8) ** 2 + ((end[1] - 12) / 4) ** 2).toBeCloseTo(
        1,
        6,
      );
    }
  });
});

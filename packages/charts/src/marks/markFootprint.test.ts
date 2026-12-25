// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/markFootprint.test.ts
 * @input Uses vitest and the footprint tests of marks/markFootprint.ts
 * @output Geometry tests for whether a box meets a bar, a dot, a line point or
 *   a line segment. Expected results come from hand-placed shapes.
 * @position Colocated test for marks/markFootprint.ts
 */

import {describe, expect, it} from 'vitest';
import type {ResolvedPoint} from '../types';
import {
  barFootprint,
  boxesOverlap,
  dotFootprint,
  footprintOf,
  lineFootprint,
  segmentMeetsBox,
  withFootprint,
} from './markFootprint';
import {bar} from './bar';
import {dot} from './dot';
import {line} from './line';
import {linePath, linePieces, type CurveType} from './linePath';
import {area} from './area';
import {dotGL} from './dotGL';
import {dotGLInteractive} from './dotGLInteractive';
import {referenceLine} from './referenceLine';
import {streamGL} from './streamGL';

const box = {x: 10, y: 10, width: 20, height: 10};
const pt = (px: number, py: number, py0 = py): ResolvedPoint => ({
  px,
  py,
  py0,
  dataIndex: 0,
});

describe('segmentMeetsBox', () => {
  it('meets a segment that crosses the box', () => {
    expect(segmentMeetsBox(0, 15, 40, 15, box)).toBe(true);
    expect(segmentMeetsBox(20, 0, 20, 40, box)).toBe(true);
  });

  it('meets a segment with one end inside the box', () => {
    expect(segmentMeetsBox(15, 15, 100, 100, box)).toBe(true);
  });

  it('misses a segment that passes beside the box', () => {
    expect(segmentMeetsBox(0, 5, 40, 5, box)).toBe(false);
    // The diagonal passes the box's top-left corner on the outside.
    expect(segmentMeetsBox(0, 15, 15, 0, box)).toBe(false);
  });

  it('misses a segment that stops short of the box', () => {
    expect(segmentMeetsBox(0, 15, 9, 15, box)).toBe(false);
  });
});

describe('boxesOverlap', () => {
  it('needs a shared area; boxes that only touch do not overlap', () => {
    expect(boxesOverlap(box, {x: 29, y: 19, width: 5, height: 5})).toBe(true);
    expect(boxesOverlap(box, {x: 30, y: 10, width: 5, height: 5})).toBe(false);
  });
});

describe('footprints', () => {
  it('reads a bar as the rect from its point to its baseline', () => {
    const meets = barFootprint(() => 8);
    // The bar spans 16..24 × 30..50, below the box.
    expect(meets([pt(20, 30, 50)], box)).toBe(false);
    // The bar spans 16..24 × 15..50 and enters the box.
    expect(meets([pt(20, 15, 50)], box)).toBe(true);
    // A bar with no width draws nothing.
    expect(barFootprint(() => 0)([pt(20, 15, 50)], box)).toBe(false);
  });

  it('reads a dot as the box around its circle', () => {
    expect(dotFootprint(4)([pt(33, 15)], box)).toBe(true);
    expect(dotFootprint(4)([pt(35, 15)], box)).toBe(false);
    expect(dotFootprint(4)([pt(Number.NaN, 15)], box)).toBe(false);
  });

  it('reads a line as its segments, grown by half its stroke, and breaks at a gap', () => {
    const meets = lineFootprint(2, 0, pts => linePieces(pts, 'linear'));
    // A segment 0.5px above the box meets it once the 1px half stroke is added.
    expect(meets([pt(0, 9.5), pt(40, 9.5)], box)).toBe(true);
    expect(meets([pt(0, 5), pt(40, 5)], box)).toBe(false);
    // A gap between the two points draws no segment across the box.
    expect(meets([pt(0, 15), pt(5, Number.NaN), pt(40, 15)], box)).toBe(false);
  });

  it('reads the dots of a line with dots', () => {
    // A lone point inside the box, with no segment, still meets it.
    expect(
      lineFootprint(2, 3, pts => linePieces(pts, 'linear'))([pt(20, 15)], box),
    ).toBe(true);
  });
});

describe('line footprints follow the drawn curve', () => {
  const footprint = (curve: CurveType) =>
    footprintOf(line('v', {curve, strokeWidth: 2}))!;

  it('reads a step line as its steps, not as the straight chord', () => {
    // The step from (0, 0) to (100, 100) draws M0,0 L50,0 L50,100 L100,100.
    const points = [pt(0, 0), pt(100, 100)];
    expect(linePath(points, 'step')).toBe('M0,0L50,0L50,100L100,100');
    // On the vertical step at x 50, away from the chord.
    expect(
      footprint('step')(points, {x: 45, y: 20, width: 10, height: 10}),
    ).toBe(true);
    // On the chord only, which the step line does not draw.
    expect(
      footprint('step')(points, {x: 20, y: 20, width: 10, height: 10}),
    ).toBe(false);
    // The linear line draws that chord.
    expect(
      footprint('linear')(points, {x: 20, y: 20, width: 10, height: 10}),
    ).toBe(true);
  });

  /** The start and first cubic of a drawn path, as eight numbers. */
  function firstCubic(d: string): number[] {
    const n = String.raw`(-?[\d.]+(?:e-?\d+)?)`;
    const m = new RegExp(`^M${n},${n}C${n},${n},${n},${n},${n},${n}`).exec(d);
    expect(m).not.toBeNull();
    return m!.slice(1, 9).map(Number);
  }

  it.each(['monotone', 'natural'] as const)(
    'reads a %s curve as the curve the path draws',
    curve => {
      const points = [pt(0, 100), pt(50, 0), pt(100, 100), pt(150, 0)];
      // The drawn path is the oracle: its first cubic at t = 0.5 is
      // (P0 + 3 P1 + 3 P2 + P3) / 8.
      const [x0, y0, x1, y1, x2, y2, x3, y3] = firstCubic(
        linePath(points, curve),
      );
      const onCurve = {
        x: (x0 + 3 * x1 + 3 * x2 + x3) / 8,
        y: (y0 + 3 * y1 + 3 * y2 + y3) / 8,
      };
      const onChord = {x: (x0 + x3) / 2, y: (y0 + y3) / 2};
      // The two points are far apart compared with the 1px half stroke.
      expect(
        Math.hypot(onCurve.x - onChord.x, onCurve.y - onChord.y),
      ).toBeGreaterThan(4);
      const at = (p: {x: number; y: number}) => ({
        x: p.x - 1,
        y: p.y - 1,
        width: 2,
        height: 2,
      });
      expect(footprint(curve)(points, at(onCurve))).toBe(true);
      expect(footprint(curve)(points, at(onChord))).toBe(false);
    },
  );
});

describe('line footprint regression cases', () => {
  it('follows a natural curve that runs back past its first point', () => {
    // The first cubic is M100,50 C89.444,50 78.889,50 101,50: its control
    // points lie on the chord's line but before its start, so the curve runs
    // back to x 88.25 at t = 0.5 although the chord spans only x 100..101.
    const points = [pt(100, 50), pt(101, 50), pt(200, 50), pt(201, 50)];
    const meets = footprintOf(line('v', {curve: 'natural', strokeWidth: 2}))!;
    expect(meets(points, {x: 70, y: 40, width: 25, height: 20})).toBe(true);
    // A box that ends at x 85 stays clear of the curve, which turns at x 88.2.
    expect(meets(points, {x: 60, y: 40, width: 25, height: 20})).toBe(false);
  });

  it('reads repeated identical points on a curve as no ink', () => {
    // Three points at (20, 15) draw cubics whose points all coincide; with
    // butt caps they paint nothing.
    const points = [pt(20, 15), pt(20, 15), pt(20, 15)];
    for (const curve of ['natural', 'monotone', 'step', 'linear'] as const) {
      expect(
        footprintOf(line('v', {curve, strokeWidth: 2}))!(points, box),
      ).toBe(false);
    }
    // With dots, the line draws a dot there.
    expect(
      footprintOf(line('v', {curve: 'natural', strokeWidth: 2, dots: true}))!(
        points,
        box,
      ),
    ).toBe(true);
  });

  it('keeps a cubic whose ends meet but whose curve draws a loop', () => {
    // A repeated point inside a natural line draws a loop from (40, 40) back
    // to itself: C44.444,48 35.556,48 40,40, which reaches (40, 46) at
    // t = 0.5. The pieces on either side stay above y 40 there.
    const points = [pt(0, 0), pt(40, 40), pt(40, 40), pt(80, 0)];
    expect(linePath(points, 'natural')).toContain('C44.444,48,35.556,48,40,40');
    const meets = footprintOf(line('v', {curve: 'natural', strokeWidth: 2}))!;
    expect(meets(points, {x: 39, y: 45, width: 2, height: 0.6})).toBe(true);
    expect(meets(points, {x: 39, y: 47.5, width: 2, height: 0.5})).toBe(false);
  });

  it('includes the miter a sharp join paints past both strokes', () => {
    // Legs (0, 0)–(10, 30)–(20, 0) meet at an angle whose half has sine
    // 1/√10, under the miter limit of 4. With a 2px stroke the tip lies
    // √10 ≈ 3.162px below the join, at (10, 33.162); each leg's stroke ends
    // 1px below it, at y 31.
    const points = [pt(0, 0), pt(10, 30), pt(20, 0)];
    const meets = footprintOf(line('v', {strokeWidth: 2}))!;
    // At y 32 the miter spans x 9.613..10.387.
    expect(meets(points, {x: 9.5, y: 32, width: 1, height: 0.5})).toBe(true);
    // Past the tip, and beside the miter.
    expect(meets(points, {x: 9.5, y: 33.5, width: 1, height: 0.5})).toBe(false);
    expect(meets(points, {x: 10.6, y: 32, width: 1, height: 0.5})).toBe(false);
  });

  it('bevels a join sharper than the miter limit', () => {
    // Legs (0, 0)–(10, 40)–(20, 0): the half angle's sine is 0.2425, so the
    // miter would be 4.12 strokes long; the join bevels inside both strokes.
    const points = [pt(0, 0), pt(10, 40), pt(20, 0)];
    const meets = footprintOf(line('v', {strokeWidth: 2}))!;
    expect(meets(points, {x: 9.5, y: 42, width: 1, height: 1})).toBe(false);
  });
});

describe('marks that paint no ink cover nothing', () => {
  it('gives a box with no width or height no area', () => {
    expect(boxesOverlap({x: 15, y: 15, width: 0, height: 0}, box)).toBe(false);
    expect(boxesOverlap(box, {x: 15, y: 15, width: 5, height: 0})).toBe(false);
  });

  it('reads a bar with no height as covering nothing', () => {
    expect(barFootprint(() => 8)([pt(20, 15, 15)], box)).toBe(false);
  });

  it('reads a dot with no radius as covering nothing', () => {
    expect(dotFootprint(0)([pt(20, 15)], box)).toBe(false);
  });

  it('reads a line with no stroke and no dots as covering nothing', () => {
    const meets = lineFootprint(0, 0, pts => linePieces(pts, 'linear'));
    expect(meets([pt(0, 15), pt(40, 15)], box)).toBe(false);
  });

  it('reads a lone line point with no dots as covering nothing', () => {
    // A one-point run draws a zero-length subpath with butt caps: no ink.
    const meets = lineFootprint(2, 0, pts => linePieces(pts, 'linear'));
    expect(meets([pt(20, 15)], box)).toBe(false);
  });

  it('reads fully transparent dots and bars as covering nothing', () => {
    const inBox = [pt(20, 15, 50)];
    expect(footprintOf(dot('v', {opacity: 0}))!(inBox, box)).toBe(false);
    expect(footprintOf(dot('v'))!(inBox, box)).toBe(true);
  });
});

describe('footprint registration', () => {
  it('gives bars, dots and lines a footprint and other marks none', () => {
    expect(footprintOf(bar('v'))).toBeTypeOf('function');
    expect(footprintOf(dot('v'))).toBeTypeOf('function');
    expect(footprintOf(line('v'))).toBeTypeOf('function');
    expect(footprintOf(area('v'))).toBeUndefined();
    expect(footprintOf(referenceLine({y: 1}))).toBeUndefined();
  });

  it('gives WebGL marks no footprint, so they never back an annotation label', () => {
    expect(footprintOf(dotGL('v', {color: '#4f46e5'}))).toBeUndefined();
    expect(
      footprintOf(dotGLInteractive('v', {color: '#4f46e5'})),
    ).toBeUndefined();
    expect(footprintOf(streamGL({color: '#4f46e5'}))).toBeUndefined();
  });

  it('keeps the footprint on a shallow copy and drops it on a retyped one', () => {
    const def = withFootprint(line('v'), () => true);
    expect(footprintOf({...def})).toBeTypeOf('function');
    expect(footprintOf({...def, type: 'area'})).toBeUndefined();
  });
});

/** A seeded generator, so a failing case reproduces. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Points along the path a `d` string draws, at most 0.25px apart, and the
 * points where one piece joins the next. It reads the M, L and C commands d3
 * writes and evaluates each cubic directly. A piece whose points all
 * coincide paints nothing with butt caps and gives no points.
 */
function samplePath(d: string): {
  samples: [number, number][];
  joins: [number, number][];
} {
  const samples: [number, number][] = [];
  const joins: [number, number][] = [];
  const tokens = d.match(/[MLCZ]|-?[\d.]+(?:e-?\d+)?/g) ?? [];
  let i = 0;
  let x = 0;
  let y = 0;
  let drawn = false;
  const num = () => Number(tokens[i++]);
  const piece = (p: number[], at: (t: number) => [number, number]) => {
    if (p.every((v, k) => v === p[k % 2])) {
      return;
    }
    if (drawn) {
      joins.push([p[0], p[1]]);
    }
    drawn = true;
    let length = 0;
    for (let k = 2; k < p.length; k += 2) {
      length += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
    }
    const steps = Math.max(1, Math.ceil(length / 0.25));
    for (let k = 0; k <= steps; k++) {
      samples.push(at(k / steps));
    }
  };
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'M') {
      x = num();
      y = num();
      drawn = false;
    } else if (cmd === 'L') {
      const [x0, y0, x1, y1] = [x, y, num(), num()];
      piece([x0, y0, x1, y1], t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      x = x1;
      y = y1;
    } else if (cmd === 'C') {
      const p = [x, y, num(), num(), num(), num(), num(), num()];
      piece(p, t => {
        const u = 1 - t;
        const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        return [
          w[0] * p[0] + w[1] * p[2] + w[2] * p[4] + w[3] * p[6],
          w[0] * p[1] + w[1] * p[3] + w[2] * p[5] + w[3] * p[7],
        ];
      });
      x = p[6];
      y = p[7];
    }
  }
  return {samples, joins};
}

type Shape = (next: () => number) => ResolvedPoint[];

/** The point-set partitions the generated check draws lines through. */
const SHAPES: Record<string, Shape> = {
  'random, x ascending': next =>
    Array.from({length: 4 + Math.floor(next() * 8)}, () => next() * 400)
      .sort((a, b) => a - b)
      .map(px => pt(px, next() * 200)),
  'random, with gaps': next =>
    Array.from({length: 5 + Math.floor(next() * 8)}, () => next() * 400)
      .sort((a, b) => a - b)
      .map(px => pt(px, next() < 0.25 ? Number.NaN : next() * 200)),
  'collinear level, uneven x': next => {
    const y = next() * 200;
    let x = next() * 100;
    return Array.from({length: 3 + Math.floor(next() * 6)}, () => {
      x += next() < 0.5 ? next() * 2 : next() * 120;
      return pt(x, y);
    });
  },
  'collinear sloped, uneven x': next => {
    const y0 = next() * 200;
    const slope = next() * 2 - 1;
    let x = next() * 100;
    return Array.from({length: 3 + Math.floor(next() * 6)}, () => {
      x += next() < 0.5 ? next() * 2 : next() * 120;
      return pt(x, y0 + slope * x * 0.3);
    });
  },
  'repeated points': next => {
    const out: ResolvedPoint[] = [];
    let x = next() * 50;
    for (let k = 0; k < 4 + Math.floor(next() * 5); k++) {
      x += next() * 80;
      const p = pt(x, next() * 200);
      for (let r = 0; r < 1 + Math.floor(next() * 3); r++) {
        out.push({...p});
      }
    }
    return out;
  },
  'one point repeated': next => {
    const p = pt(next() * 400, next() * 200);
    return Array.from({length: 2 + Math.floor(next() * 4)}, () => ({...p}));
  },
  'vertical jumps': next => {
    const out: ResolvedPoint[] = [];
    let x = next() * 50;
    for (let k = 0; k < 3 + Math.floor(next() * 4); k++) {
      x += next() * 100;
      out.push(pt(x, next() * 200), pt(x, next() * 200));
    }
    return out;
  },
  // A reversed x domain draws the data right to left.
  'x descending': next =>
    Array.from({length: 4 + Math.floor(next() * 8)}, () => next() * 400)
      .sort((a, b) => b - a)
      .map(px => pt(px, next() * 200)),
  'x out of order': next =>
    Array.from({length: 4 + Math.floor(next() * 7)}, () =>
      pt(next() * 400, next() * 200),
    ),
  'lone points between gaps': next =>
    Array.from({length: 3 + Math.floor(next() * 5)}, (_, k) =>
      pt(k * 60 + next() * 40, k % 2 ? Number.NaN : next() * 200),
    ),
};

describe('generated boxes against drawn lines', () => {
  const curves: CurveType[] = ['linear', 'step', 'monotone', 'natural'];

  it.each(curves.flatMap(c => Object.keys(SHAPES).map(s => [c, s] as const)))(
    'a %s line through %s points covers a box exactly when its drawn path, grown by half the stroke, reaches the box',
    (curve, shape) => {
      const next = random(
        curves.indexOf(curve) * 100 + Object.keys(SHAPES).indexOf(shape) + 1,
      );
      let decided = 0;
      let hits = 0;
      for (let round = 0; round < 30; round++) {
        const points = SHAPES[shape](next);
        const strokeWidth = 1 + Math.floor(next() * 3);
        const half = strokeWidth / 2;
        const meets = footprintOf(line('v', {curve, strokeWidth}))!;
        const {samples, joins} = samplePath(linePath(points, curve));
        for (let k = 0; k < 30; k++) {
          // Half the boxes land near the drawn path, where the curve's own
          // turns, loops and run-backs decide; the rest anywhere.
          const near =
            samples.length > 0 && k % 2 === 0
              ? samples[Math.floor(next() * samples.length)]
              : undefined;
          const width = next() < 0.3 ? 0.5 + next() * 2 : 1 + next() * 40;
          const height = next() < 0.3 ? 0.5 + next() * 2 : 1 + next() * 20;
          const b = near
            ? {
                x: near[0] + next() * 16 - 8 - width / 2,
                y: near[1] + next() * 16 - 8 - height / 2,
                width,
                height,
              }
            : {x: next() * 440 - 20, y: next() * 240 - 20, width, height};
          const distance = (q: [number, number]) => {
            const dx = Math.max(b.x - q[0], 0, q[0] - (b.x + b.width));
            const dy = Math.max(b.y - q[1], 0, q[1] - (b.y + b.height));
            return [Math.max(dx, dy), Math.hypot(dx, dy)];
          };
          let cheb = Infinity;
          let euclid = Infinity;
          for (const q of samples) {
            const [c, e] = distance(q);
            cheb = Math.min(cheb, c);
            euclid = Math.min(euclid, e);
          }
          // Skip boxes at the stroke's edge, where the 0.25px sampling, the
          // flatness tolerance and the stroke's corners decide, and boxes
          // the stroke misses but a join's miter (up to 4 half strokes
          // long) could reach; the literal miter tests cover those.
          const nearJoin = joins.some(q => distance(q)[0] <= half * 4 + 0.6);
          if (
            Math.abs(cheb - half) < 0.6 ||
            cheb <= half !== euclid <= half ||
            (cheb > half && nearJoin)
          ) {
            continue;
          }
          decided++;
          const expected = cheb <= half;
          hits += expected ? 1 : 0;
          expect(meets(points, b), JSON.stringify({curve, points, b})).toBe(
            expected,
          );
        }
      }
      // The run must decide many boxes. A shape that draws ink must see both
      // answers; one that draws none must never be covered.
      expect(decided).toBeGreaterThan(300);
      if (
        shape === 'one point repeated' ||
        shape === 'lone points between gaps'
      ) {
        expect(hits).toBe(0);
      } else {
        expect(hits).toBeGreaterThan(20);
        expect(decided - hits).toBeGreaterThan(20);
      }
    },
  );

  it('marks that paint no ink cover no generated box', () => {
    const next = random(99);
    for (let round = 0; round < 200; round++) {
      const b = {
        x: next() * 440 - 20,
        y: next() * 240 - 20,
        width: 1 + next() * 60,
        height: 1 + next() * 30,
      };
      const count = 2 + Math.floor(next() * 8);
      const points = Array.from({length: count}, (_, i) =>
        pt((i / count) * 400, next() * 200),
      );
      const flat = points.map(p => ({...p, py0: p.py}));
      expect(footprintOf(line('v', {strokeWidth: 0}))!(points, b)).toBe(false);
      expect(footprintOf(dot('v', {radius: 0}))!(points, b)).toBe(false);
      expect(footprintOf(dot('v', {opacity: 0}))!(points, b)).toBe(false);
      expect(barFootprint(() => 8)(flat, b)).toBe(false);
      // Lone points: every other point is missing, so no segment draws.
      const lone = points.map((p, i) => (i % 2 ? pt(p.px, Number.NaN) : p));
      expect(footprintOf(line('v'))!(lone, b)).toBe(false);
      // One point repeated draws only collapsed pieces under every curve.
      const same = points.map(() => ({...points[0]}));
      for (const curve of ['linear', 'step', 'monotone', 'natural'] as const) {
        expect(footprintOf(line('v', {curve}))!(same, b)).toBe(false);
      }
    }
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file encodeModel.test.ts
 * @position TopoIcon playground upload; model files through Lab's own readers
 */

import {describe, expect, it} from 'vitest';
import {topoiconGlyphs} from '../../../../../../../../packages/lab/src/IconNext/glyphs';
import {parse} from '../../../../../../../../packages/lab/src/topoicon/format/core';
import {decode} from '../../../../../../../../packages/lab/src/topoicon/format/decoder';
import type {
  Loop,
  Master,
  Point,
} from '../../../../../../../../packages/lab/src/topoicon/format/types';
import {
  render,
  standard,
} from '../../../../../../../../packages/lab/src/topoicon/generate/iconSet';
import {
  parse as parsePath,
  pointAt,
} from '../../../../../../../../packages/lab/src/topoicon/generate/modulate';
import {countParts} from '../../../../../../../../packages/lab/src/topoicon/generate/topology';
import {
  encodeModel,
  MOST_ERROR,
  packDrawing,
  strokeOfWeight,
  weightOfStroke,
  type ModelEntry,
} from './encodeModel';

const box = (from: number, to: number, isBack = false): string =>
  isBack
    ? `M${from} ${from}V${to}H${to}V${from}Z`
    : `M${from} ${from}H${to}V${to}H${from}Z`;
/** A circle of four curves. */
const circle = (x: number, y: number, r: number): string => {
  const k = r * 0.5523;
  return (
    `M${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}` +
    `C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}` +
    `C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}` +
    `C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}Z`
  );
};

const RING = circle(12, 12, 9) + circle(12, 12, 7);
const DRAWINGS = {
  ring: RING,
  // Quadratic curves, and a contour that its path does not close.
  leaf: 'M3 12Q12 1 21 12Q12 23 3 12M8 12Q12 7.5 16 12Q12 16.5 8 12Z',
  // An island in the hole of an island.
  nested: box(1, 23) + box(4, 20) + box(6, 18) + box(9, 15) + box(11, 13),
  star: 'M12 2L14.5 9.2L22 9.2L16 13.7L18.3 21L12 16.6L5.7 21L8 13.7L2 9.2L9.5 9.2Z',
  fine: 'M3.123 4.567C9.876 1.234 15.432 8.765 20.111 3.333C22.2 9.1 18.7 15.9 20.5 20.5C14 18.123 9 22.9 3.3 20.7Z',
};

function entry(name: string, d: string, width: number | null = 2): ModelEntry {
  const drawing = packDrawing(d);
  if (!drawing) {
    throw new Error(`${name} has no ink`);
  }
  return {name, variants: {outline: {drawing, strokeWidth: width}}};
}

const masterOf = (bytes: Uint8Array, name: string, style = 'outline') =>
  decode(bytes).icons[name].variants[style] as Master;

/** Points on the curves of path data. */
function pointsOf(d: string): Point[] {
  return parsePath(d).flatMap(s =>
    s.kind === 'M'
      ? []
      : Array.from({length: 40}, (_, i) => pointAt(s, (i + 1) / 40)),
  );
}

function distance([x, y]: Point, loops: readonly Loop[]): number {
  return Math.min(
    ...loops.flatMap(loop =>
      loop.map(([ax, ay], i) => {
        const [bx, by] = loop[(i + 1) % loop.length];
        const [dx, dy] = [bx - ax, by - ay];
        const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
        const k = Math.min(1, Math.max(0, t));
        return Math.hypot(ax + k * dx - x, ay + k * dy - y);
      }),
    ),
  );
}

const shoelace = (loop: Loop): number =>
  loop.reduce((sum, [x, y], i) => {
    const next = loop[(i + 1) % loop.length];
    return sum + x * next[1] - next[0] * y;
  }, 0);

describe('encodeModel', () => {
  const bytes = encodeModel(
    Object.entries(DRAWINGS).map(([name, d]) => entry(name, d)),
  );

  it.each(Object.entries(DRAWINGS))(
    'keeps %s within the limit in both forms',
    (name, d) => {
      const master = masterOf(bytes, name);
      const loops = master.surfaces.flatMap(({outer, holes}) => [
        outer,
        ...holes,
      ]);
      const drawn = pointsOf(d);
      const exact = pointsOf(master.exact?.[0].d ?? '');
      for (const point of [...drawn, ...exact]) {
        expect(distance(point, loops)).toBeLessThanOrEqual(MOST_ERROR);
      }
      for (const point of exact) {
        // One hundredth for the coordinates, and the space between samples.
        expect(distance(point, [drawn])).toBeLessThanOrEqual(0.02);
      }
      expect(countParts(master.exact ?? [])).toEqual(
        countParts([{rule: 'evenodd', d}]),
      );
    },
  );

  it('nests surfaces and turns their loops as Lab does', () => {
    const {surfaces} = masterOf(bytes, 'nested');
    expect(surfaces.map(s => [s.depth, s.holes.length])).toEqual([
      [0, 1],
      [1, 1],
      [2, 0],
    ]);
    for (const {outer, holes} of surfaces) {
      expect(shoelace(outer)).toBeGreaterThan(0);
      holes.forEach(hole => expect(shoelace(hole)).toBeLessThan(0));
    }
    // The direction in the source does not matter.
    const turned = encodeModel([
      entry('x', box(1, 23, true) + box(4, 20, true)),
    ]);
    const [surface] = masterOf(turned, 'x').surfaces;
    expect(shoelace(surface.outer)).toBeGreaterThan(0);
    expect(shoelace(surface.holes[0])).toBeLessThan(0);
  });

  it('nests by most points, because contours can touch', () => {
    const [surface, ...more] = masterOf(
      encodeModel([entry('x', `${box(4, 20)}M4 4L15 9L9 15Z`)]),
      'x',
    ).surfaces;
    expect(more).toHaveLength(0);
    expect(surface.holes).toHaveLength(1);
  });

  it('stores a loop once', () => {
    const icons = [
      entry('a', RING),
      entry('b', RING),
      entry('c', circle(12, 12, 9)),
    ];
    expect(parse(encodeModel(icons)).loops).toHaveLength(2);
  });

  it('keeps names that are not ASCII, and names of object members', () => {
    const names = ['日本語', 'smile 😀', 'é', 'constructor', "*/ '` ${x}"];
    const model = encodeModel(names.map(name => entry(name, RING)));
    expect(Object.keys(parse(model).icons)).toEqual(names);
    expect(topoiconGlyphs(model).constructor.name).toBe('constructor');
  });

  it.each([['__proto__'], [''], ['\ud800']])(
    'refuses the name %j, which a reader would lose',
    name => {
      expect(() => encodeModel([entry(name, RING)])).toThrow(TypeError);
    },
  );

  it('refuses one name for two icons', () => {
    expect(() => encodeModel([entry('a', RING), entry('a', RING)])).toThrow(
      TypeError,
    );
  });

  it('writes no icons, and one icon', () => {
    expect(parse(encodeModel([]))).toMatchObject({icons: {}, loops: []});
    expect(Object.keys(parse(encodeModel([entry('a', RING)])).icons)).toEqual([
      'a',
    ]);
  });

  it('writes an outline and a filled drawing', () => {
    const model = encodeModel([
      {
        name: 'a',
        variants: {
          ...entry('a', RING, 1.5).variants,
          filled: {
            drawing: packDrawing(circle(12, 12, 9))!,
            strokeWidth: null,
          },
        },
      },
    ]);
    expect(masterOf(model, 'a').axes).toEqual({weight: 300, size: 24});
    expect(masterOf(model, 'a', 'filled')).toMatchObject({
      axes: {weight: null, size: 24},
      surfaces: [{holes: []}],
    });
  });

  it('finds the weight of a stroke in the terms of Lab', () => {
    expect([1, 1.5, 2, 2.5, 3].map(weightOfStroke)).toEqual([
      100, 300, 500, 700, 900,
    ]);
    expect(weightOfStroke(0.1)).toBe(1);
    expect(strokeOfWeight(weightOfStroke(1.5))).toBe(1.5);
  });

  it('follows the weight in Lab, and is as drawn at its own', () => {
    const glyph = topoiconGlyphs(encodeModel([entry('a', RING, 1.5)])).a;
    const areaAt = (weight: number, size = 24) => {
      const {svg, warnings} = render(standard, glyph, {weight, size});
      expect(warnings).toEqual([]);
      const d = /\sd="([^"]+)"/.exec(svg)?.[1] ?? '';
      const [outer, hole] = (d.match(/M[^M]*/g) ?? []).map(contour =>
        Math.abs(shoelace(pointsOf(contour))),
      );
      return (outer - hole) / 2;
    };
    const ring = Math.PI * (9 ** 2 - 7 ** 2);
    expect(areaAt(300)).toBeCloseTo(ring, 0);
    // Lab adds 0.5 units of stroke from 300 to 500, around a line of 16.
    expect(areaAt(500)).toBeCloseTo(ring + Math.PI * 16 * 0.5, 0);
    expect(areaAt(700)).toBeCloseTo(ring + Math.PI * 16, 0);
    expect(areaAt(500, 16)).toBeGreaterThan(0);
  });
});

describe('packDrawing', () => {
  it.each([[''], ['M4 4'], ['M4 4L9 9Z'], ['M4 4H4V4Z']])(
    'finds no ink in %j',
    d => {
      expect(packDrawing(d)).toBeNull();
    },
  );

  it('refuses arcs and numbers that are too large', () => {
    expect(() => packDrawing('M0 0A5 5 0 0 1 9 9Z')).toThrow(TypeError);
    expect(() => packDrawing('M0 0L1e300 4L9 9Z')).toThrow(RangeError);
  });
});

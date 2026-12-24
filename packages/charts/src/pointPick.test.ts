// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointPick.test.ts
 * @input Dot series registered by the pick module, resolved points and chart
 *   data built in each test
 * @output Proof that the index returns the dot an independent brute-force
 *   oracle returns: the nearest eligible dot within its reach (painted radius
 *   + 8 CSS px), ties to the dot drawn on top; that eligibility follows the
 *   point-mode record; that the mode is point only for dot-only charts; and
 *   that copies of the module share one registry
 * @position Charts unit tests for the package-private pick module.
 */

import {describe, it, expect, vi, afterEach} from 'vitest';
import {scaleBand, scaleLinear} from 'd3-scale';
import {
  attachOverlayCanvas,
  buildPointIndex,
  collectEligibleDots,
  isEligibleDot,
  isPointModeChart,
  overlayStackVersion,
  registerDotGeometry,
  readDotGeometry,
  type DotSurface,
} from './pointPick';
import type {ChartScale, ResolvedPoint, SeriesDef} from './types';

const WIDTH = 400;
const HEIGHT = 300;
const REACH_PADDING = 8;

function makeDef(
  uid: string,
  radius: number,
  surface: DotSurface,
  type = surface === 'svg' ? 'dot' : 'dotGL',
): SeriesDef {
  const def: SeriesDef = {
    type,
    key: uid,
    dataKeys: [uid],
    layout: {},
    resolve: () => [],
    render: () => null,
    _uid: uid,
  };
  registerDotGeometry(def, {radius, surface});
  return def;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Fixture {
  series: SeriesDef[];
  radii: Map<SeriesDef, number>;
  surfaces: Map<SeriesDef, DotSurface>;
  data: Record<string, unknown>[];
  resolved: Map<string, ResolvedPoint[]>;
  xScale: ChartScale;
}

/**
 * The brute-force oracle: every rule restated from the record, over every
 * point, with no grid. Paint order: SVG series in series order, then overlay
 * series in series order (no canvases are attached in these fixtures), and
 * the later datum within a series.
 */
function oracle(
  f: Fixture,
  x: number,
  y: number,
): {series: SeriesDef; dataIndex: number} | null {
  const svg = f.series.filter(s => f.surfaces.get(s) === 'svg');
  const overlay = f.series.filter(s => f.surfaces.get(s) !== 'svg');
  const order = [...svg, ...overlay];
  let best: {series: SeriesDef; dataIndex: number} | null = null;
  let bestDistance = Infinity;
  let bestOrder: [number, number] = [-1, -1];
  order.forEach((s, seriesOrder) => {
    const r = f.radii.get(s)!;
    for (const p of f.resolved.get(s._uid!)!) {
      const raw = f.data[p.dataIndex][s.dataKeys[0]];
      if (typeof raw !== 'number' || !Number.isFinite(raw)) {
        continue;
      }
      // The fixtures use a linear x scale. Chart places a number, a Date or a
      // numeric string there; a null, undefined, boolean or blank x is missing.
      const rawX = f.data[p.dataIndex].x;
      if (
        rawX == null ||
        typeof rawX === 'boolean' ||
        (typeof rawX === 'string' && rawX.trim() === '') ||
        !Number.isFinite(Number(rawX))
      ) {
        continue;
      }
      if (!Number.isFinite(p.px) || !Number.isFinite(p.py)) {
        continue;
      }
      if (!Number.isFinite(r) || r <= 0) {
        continue;
      }
      // Some area of the disc lies inside the plot rectangle: a disc that only
      // touches its edge shows none.
      const qx = Math.min(Math.max(p.px, 0), WIDTH);
      const qy = Math.min(Math.max(p.py, 0), HEIGHT);
      if ((p.px - qx) ** 2 + (p.py - qy) ** 2 >= r * r) {
        continue;
      }
      const d = (p.px - x) ** 2 + (p.py - y) ** 2;
      if (d > (r + REACH_PADDING) ** 2) {
        continue;
      }
      const later =
        seriesOrder > bestOrder[0] ||
        (seriesOrder === bestOrder[0] && p.dataIndex > bestOrder[1]);
      if (d < bestDistance || (d === bestDistance && later)) {
        best = {series: s, dataIndex: p.dataIndex};
        bestDistance = d;
        bestOrder = [seriesOrder, p.dataIndex];
      }
    }
  });
  return best;
}

function randomFixture(seed: number): Fixture {
  const rnd = seededRandom(seed);
  const series = [
    makeDef(`a${seed}`, 3, 'svg'),
    makeDef(`b${seed}`, 1 + rnd() * 6, 'webgl-overlay'),
    makeDef(`c${seed}`, rnd() < 0.2 ? 0 : 2 + rnd() * 4, 'svg'),
    // Radii no factory should register, which no dot may use.
    makeDef(
      `d${seed}`,
      [3, 0, -2, Number.NaN, Infinity, -Infinity][seed % 6],
      'svg',
    ),
  ];
  const count = 120;
  const data: Record<string, unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const xRoll = rnd();
    // A numeric string or a Date is placed and picked. NaN, an invalid date, a
    // non-numeric string and a missing x (undefined, null, a boolean or a
    // blank string) are never picked.
    const x =
      xRoll < 0.04
        ? String(i)
        : xRoll < 0.06
          ? new Date(i)
          : xRoll < 0.07
            ? Number.NaN
            : xRoll < 0.08
              ? undefined
              : xRoll < 0.085
                ? null
                : xRoll < 0.09
                  ? true
                  : xRoll < 0.095
                    ? ' '
                    : xRoll < 0.1
                      ? new Date(Number.NaN)
                      : xRoll < 0.105
                        ? 'n/a'
                        : i;
    const row: Record<string, unknown> = {x};
    for (const s of series) {
      const roll = rnd();
      row[s.dataKeys[0]] =
        roll < 0.05
          ? undefined
          : roll < 0.08
            ? Number.NaN
            : roll < 0.1
              ? 'n/a'
              : rnd();
    }
    data.push(row);
  }
  const resolved = new Map<string, ResolvedPoint[]>();
  for (const s of series) {
    resolved.set(
      s._uid!,
      data.map((_, i) => {
        // Coarse coordinates make exact ties and duplicates common; some fall
        // outside the plot, partly or wholly.
        const px = Math.round(-20 + rnd() * (WIDTH + 40));
        const py = Math.round(-20 + rnd() * (HEIGHT + 40));
        return {px, py, py0: HEIGHT, dataIndex: i};
      }),
    );
  }
  const radii = new Map(series.map(s => [s, readDotGeometry(s)!.radius]));
  const surfaces = new Map(series.map(s => [s, readDotGeometry(s)!.surface]));
  const xScale = scaleLinear().domain([0, count]).range([0, WIDTH]);
  return {series, radii, surfaces, data, resolved, xScale};
}

function indexFor(f: Fixture) {
  return buildPointIndex(
    collectEligibleDots(f.series, f.resolved, {
      data: f.data,
      xKey: 'x',
      xScale: f.xScale,
      width: WIDTH,
      height: HEIGHT,
    }),
  );
}

describe('point pick index', () => {
  it('matches the brute-force oracle on randomized sets', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const f = randomFixture(seed);
      const index = indexFor(f);
      const rnd = seededRandom(seed * 7919);
      for (let q = 0; q < 300; q++) {
        const x = -30 + rnd() * (WIDTH + 60);
        const y = -30 + rnd() * (HEIGHT + 60);
        const got = index.nearest(x, y);
        const want = oracle(f, x, y);
        expect(
          got && {series: got.series._uid, dataIndex: got.dataIndex},
        ).toEqual(
          want && {series: want.series._uid, dataIndex: want.dataIndex},
        );
      }
      // Queries on dot centres hit exact ties and the zero distance.
      for (const s of f.series) {
        for (const p of f.resolved.get(s._uid!)!.slice(0, 40)) {
          const got = index.nearest(p.px, p.py);
          const want = oracle(f, p.px, p.py);
          expect(
            got && {series: got.series._uid, dataIndex: got.dataIndex},
          ).toEqual(
            want && {series: want.series._uid, dataIndex: want.dataIndex},
          );
        }
      }
    }
  });

  function fixed(
    defs: SeriesDef[],
    points: Record<string, [number, number][]>,
  ): Fixture {
    const length = Math.max(...Object.values(points).map(p => p.length));
    const data = Array.from({length}, (_, i) => {
      const row: Record<string, unknown> = {x: i};
      for (const d of defs) {
        row[d.dataKeys[0]] = 1;
      }
      return row;
    });
    const resolved = new Map(
      defs.map(d => [
        d._uid!,
        points[d._uid!].map(([px, py], i) => ({
          px,
          py,
          py0: HEIGHT,
          dataIndex: i,
        })),
      ]),
    );
    return {
      series: defs,
      radii: new Map(defs.map(d => [d, readDotGeometry(d)!.radius])),
      surfaces: new Map(defs.map(d => [d, readDotGeometry(d)!.surface])),
      data,
      resolved,
      xScale: scaleLinear().domain([0, length]).range([0, WIDTH]),
    };
  }

  it('gives a tie to the later datum in one series', () => {
    const a = makeDef('tie-a', 3, 'svg');
    const f = fixed([a], {
      'tie-a': [
        [50, 50],
        [50, 50],
      ],
    });
    expect(indexFor(f).nearest(50, 50)?.dataIndex).toBe(1);
  });

  it('gives a tie to the later SVG series', () => {
    const a = makeDef('tie-b1', 3, 'svg');
    const b = makeDef('tie-b2', 3, 'svg');
    const f = fixed([a, b], {'tie-b1': [[60, 60]], 'tie-b2': [[60, 60]]});
    expect(indexFor(f).nearest(60, 60)?.series).toBe(b);
  });

  it('gives a tie to a WebGL overlay dot over an SVG dot, whatever the series order', () => {
    const overlay = makeDef('tie-c1', 3, 'webgl-overlay');
    const svg = makeDef('tie-c2', 3, 'svg', 'dotGLInteractive');
    const f = fixed([overlay, svg], {
      'tie-c1': [[70, 70]],
      'tie-c2': [[70, 70]],
    });
    expect(indexFor(f).nearest(70, 70)?.series).toBe(overlay);
  });

  it('follows the stacking of overlay canvases, not series order', () => {
    const first = makeDef('tie-d1', 3, 'webgl-overlay');
    const second = makeDef('tie-d2', 3, 'webgl-overlay');
    const host = document.createElement('div');
    document.body.append(host);
    const canvasFirst = document.createElement('canvas');
    const canvasSecond = document.createElement('canvas');
    // The second series' canvas mounted first, so the first series is on top.
    host.append(canvasSecond, canvasFirst);
    const detachFirst = attachOverlayCanvas(first, canvasFirst);
    const detachSecond = attachOverlayCanvas(second, canvasSecond);
    const f = fixed([first, second], {
      'tie-d1': [[80, 80]],
      'tie-d2': [[80, 80]],
    });
    expect(indexFor(f).nearest(80, 80)?.series).toBe(first);
    // Reordered canvases change the winner.
    host.append(canvasSecond);
    expect(indexFor(f).nearest(80, 80)?.series).toBe(second);
    detachFirst();
    detachSecond();
    host.remove();
  });

  it('picks within reach and nothing beyond it', () => {
    const a = makeDef('reach', 3, 'svg');
    const f = fixed([a], {reach: [[100, 100]]});
    const index = indexFor(f);
    expect(index.nearest(100 + 3 + REACH_PADDING, 100)?.series).toBe(a);
    expect(index.nearest(100 + 3 + REACH_PADDING + 0.01, 100)).toBeNull();
  });
});

describe('point eligibility', () => {
  const linear = scaleLinear().domain([0, 10]).range([0, WIDTH]);
  const ctx = (
    data: Record<string, unknown>[],
    xScale: ChartScale = linear,
  ) => ({
    data,
    xKey: 'x',
    xScale,
    width: WIDTH,
    height: HEIGHT,
  });
  const def = makeDef('elig', 3, 'svg');
  const at = (px: number, py: number): ResolvedPoint => ({
    px,
    py,
    py0: HEIGHT,
    dataIndex: 0,
  });

  it('rejects a missing, non-numeric or non-finite y, including a dot painted at 0', () => {
    for (const value of [undefined, null, 'n/a', Number.NaN, Infinity]) {
      expect(
        isEligibleDot(def, at(10, HEIGHT), 3, ctx([{x: 1, elig: value}])),
      ).toBe(false);
    }
  });

  it('rejects a radius that is not finite and positive, and a non-finite centre', () => {
    for (const radius of [0, -1, Number.NaN, Infinity, -Infinity]) {
      expect(
        isEligibleDot(def, at(10, 10), radius, ctx([{x: 1, elig: 4}])),
      ).toBe(false);
    }
    expect(
      isEligibleDot(def, at(Number.NaN, 10), 3, ctx([{x: 1, elig: 4}])),
    ).toBe(false);
  });

  it('accepts a partly visible dot and rejects a wholly clipped one', () => {
    const row = [{x: 1, elig: 4}];
    expect(isEligibleDot(def, at(-2, 50), 3, ctx(row))).toBe(true);
    expect(isEligibleDot(def, at(WIDTH + 2.9, 50), 3, ctx(row))).toBe(true);
    expect(isEligibleDot(def, at(-3.5, 50), 3, ctx(row))).toBe(false);
    expect(isEligibleDot(def, at(50, HEIGHT + 4), 3, ctx(row))).toBe(false);
  });

  it('rejects a disc that only touches the clip edge, and every dot in a zero-area clip', () => {
    const row = [{x: 1, elig: 4}];
    // Tangent to the left edge and to the bottom-right corner.
    expect(isEligibleDot(def, at(-3, 50), 3, ctx(row))).toBe(false);
    expect(
      isEligibleDot(
        def,
        at(WIDTH + 3 * Math.SQRT1_2, HEIGHT + 3 * Math.SQRT1_2),
        3,
        ctx(row),
      ),
    ).toBe(false);
    expect(isEligibleDot(def, at(-2.99, 50), 3, ctx(row))).toBe(true);
    const flat = {...ctx(row), height: 0};
    expect(isEligibleDot(def, at(10, 0), 3, flat)).toBe(false);
    const narrow = {...ctx(row), width: 0};
    expect(isEligibleDot(def, at(0, 10), 3, narrow)).toBe(false);
  });

  it('accepts a number, a Date or a numeric string x that Chart places on a continuous scale', () => {
    for (const x of [0, '1', ' 2 ', new Date(5)]) {
      expect(isEligibleDot(def, at(10, 10), 3, ctx([{x, elig: 4}]))).toBe(true);
    }
  });

  it('rejects a missing or unplaceable x on a continuous scale', () => {
    for (const x of [
      null,
      undefined,
      true,
      false,
      '',
      '  ',
      'n/a',
      Number.NaN,
      Infinity,
      new Date(Number.NaN),
    ]) {
      expect(isEligibleDot(def, at(10, 10), 3, ctx([{x, elig: 4}]))).toBe(
        false,
      );
    }
  });

  it('accepts a band category and rejects an unknown one', () => {
    const band = scaleBand<string>().domain(['Jan', 'Feb']).range([0, WIDTH]);
    expect(
      isEligibleDot(def, at(100, 10), 3, ctx([{x: 'Feb', elig: 4}], band)),
    ).toBe(true);
    expect(
      isEligibleDot(def, at(100, 10), 3, ctx([{x: 'Mar', elig: 4}], band)),
    ).toBe(false);
  });

  it('rejects a missing x on a band scale, though Chart makes it a category', () => {
    // Chart builds the band domain from String(x), so each of these is a
    // category that the dot paints in.
    const missing = [null, undefined, true, false, '', '  '];
    const band = scaleBand<string>()
      .domain(['Jan', ...missing.map(String)])
      .range([0, WIDTH]);
    for (const x of missing) {
      expect(
        isEligibleDot(def, at(100, 10), 3, ctx([{x, elig: 4}], band)),
      ).toBe(false);
    }
  });
});

describe('overlay stacking changes', () => {
  it('changes the stack version on every canvas attach and detach', () => {
    const def = makeDef('stack-a', 3, 'webgl-overlay');
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    const before = overlayStackVersion();
    const detach = attachOverlayCanvas(def, canvas);
    const attached = overlayStackVersion();
    expect(attached).not.toBe(before);
    detach();
    expect(overlayStackVersion()).not.toBe(attached);
    canvas.remove();
  });
});

describe('point mode classification', () => {
  const dot = () => makeDef(`m${Math.random()}`, 3, 'svg');
  const plain = (type: string): SeriesDef => ({
    type,
    key: type,
    dataKeys: type === 'heatmapGL' ? [] : [type],
    layout: {},
    resolve: () => [],
    render: () => null,
  });

  it('is point mode only when every primary series is a registered dot series', () => {
    expect(isPointModeChart([dot()])).toBe(true);
    expect(isPointModeChart([dot(), dot()])).toBe(true);
    expect(isPointModeChart([dot(), plain('line')])).toBe(false);
    expect(isPointModeChart([dot(), plain('heatmapGL')])).toBe(false);
    expect(isPointModeChart([dot(), plain('streamGL')])).toBe(false);
  });

  it('ignores utility annotations but never counts them as primary', () => {
    expect(isPointModeChart([dot(), plain('referenceLine')])).toBe(true);
    expect(isPointModeChart([plain('referenceLine'), plain('band')])).toBe(
      false,
    );
    expect(isPointModeChart([])).toBe(false);
  });

  it('never treats a definition as a dot series because of its type string', () => {
    expect(isPointModeChart([plain('dot')])).toBe(false);
    expect(isPointModeChart([plain('dotGLInteractive')])).toBe(false);
  });
});

describe('dot geometry registry across package copies', () => {
  afterEach(() => {
    vi.resetModules();
  });

  it('shares registrations between two copies of the module, both ways', async () => {
    vi.resetModules();
    const copyA = await import('./pointPick');
    vi.resetModules();
    const copyB = await import('./pointPick');
    expect(copyA).not.toBe(copyB);

    const fromA = {type: 'dot', key: 'a', dataKeys: ['a']} as SeriesDef;
    copyA.registerDotGeometry(fromA, {radius: 4, surface: 'svg'});
    expect(copyB.readDotGeometry(fromA)).toEqual({radius: 4, surface: 'svg'});
    expect(copyB.isPointModeChart([fromA])).toBe(true);

    const fromB = {type: 'dotGL', key: 'b', dataKeys: ['b']} as SeriesDef;
    copyB.registerDotGeometry(fromB, {radius: 3, surface: 'webgl-overlay'});
    expect(copyA.readDotGeometry(fromB)).toEqual({
      radius: 3,
      surface: 'webgl-overlay',
    });
  });
  it('keeps one registry of its own when the slot holds a value of another shape', async () => {
    const slot = Symbol.for('@astryxdesign/charts/point-pick/registry/v2');
    const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
    const previous = realm[slot];
    realm[slot] = {foreign: true};
    try {
      vi.resetModules();
      const copy = await import('./pointPick');
      const def = {type: 'dotGL', key: 'f', dataKeys: ['f']} as SeriesDef;
      copy.registerDotGeometry(def, {radius: 3, surface: 'webgl-overlay'});
      expect(copy.readDotGeometry(def)).toEqual({
        radius: 3,
        surface: 'webgl-overlay',
      });
      expect(copy.isPointModeChart([def])).toBe(true);
      const before = copy.overlayStackVersion();
      const detach = copy.attachOverlayCanvas(
        def,
        document.createElement('canvas'),
      );
      expect(copy.overlayStackVersion()).toBe(before + 1);
      detach();
      expect(copy.overlayStackVersion()).toBe(before + 2);
      // The foreign value stays in place.
      expect(realm[slot]).toEqual({foreign: true});
    } finally {
      realm[slot] = previous;
    }
  });

  it('reads no geometry that an older copy registered under the v1 key', async () => {
    // A copy from before point mode moved into the dot factories registers
    // geometry under v1 and installs no point mode.
    const slot = Symbol.for('@astryxdesign/charts/point-pick/registry/v1');
    const realm = globalThis as typeof globalThis & {[key: symbol]: unknown};
    const hadSlot = Object.hasOwn(realm, slot);
    const previous = realm[slot];
    const older = {type: 'dot', key: 'old', dataKeys: ['old']} as SeriesDef;
    realm[slot] = {
      records: new WeakMap([
        [older, {geometry: {radius: 4, surface: 'svg'}, canvas: null}],
      ]),
      overlayVersion: 0,
    };
    try {
      vi.resetModules();
      const copy = await import('./pointPick');
      expect(copy.readDotGeometry(older)).toBeUndefined();
      expect(copy.isPointModeChart([older])).toBe(false);
    } finally {
      if (hadSlot) {
        realm[slot] = previous;
      } else {
        delete realm[slot];
      }
    }
  });
});

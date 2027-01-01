// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file nearestX.test.tsx
 * @input Resolved layouts built in each test, some from a seeded generator
 * @output Proof that the nearest-x lookup returns exactly what a scan of every
 *   point in series order returns, ties and null cases included, and that
 *   Chart's pointer events carry that point after data and size changes
 * @position Charts unit tests for the package-private nearest-x lookup and
 *   Chart's pointer dispatch.
 */

import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import {act, render} from '@testing-library/react';
import {Chart} from './Chart';
import {useChart} from './ChartContext';
import {line} from './marks';
import {
  INDEX_MIN_POINTS,
  buildNearestX,
  needsIndex,
  scanNearestX,
} from './nearestX';
import type {
  ChartContext,
  ChartPointerEvent,
  ResolvedPoint,
  SeriesDef,
} from './types';

type Layout = Map<string, ResolvedPoint[]>;

/** Chart's pointer scan before the lookup existed, kept here as the oracle. */
function scanNearest(
  resolved: Layout,
  x: number,
): ChartPointerEvent['nearest'] {
  let nearest: ChartPointerEvent['nearest'] = null;
  let bestXDist = Infinity;
  for (const [seriesKey, points] of resolved) {
    for (const p of points) {
      const xDist = Math.abs(p.px - x);
      if (xDist < bestXDist) {
        bestXDist = xDist;
        nearest = {...p, seriesKey};
      }
    }
  }
  return nearest;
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

/** A point that also carries a field a mark may add, to check the copy. */
function pt(px: number, dataIndex: number, tag = ''): ResolvedPoint {
  return {px, py: dataIndex, py0: 0, dataIndex, tag} as ResolvedPoint;
}

const WIDTH = 600;

const PX_MODES = [
  'ascending',
  'descending',
  'shuffled',
  'band',
  'grouped',
  'integerGrid',
  'clipped',
  'roundingTies',
  'huge',
  'signedZero',
] as const;
type PxMode = (typeof PX_MODES)[number];

function pxFor(
  mode: PxMode,
  i: number,
  n: number,
  s: number,
  rnd: () => number,
) {
  const step = WIDTH / Math.max(n, 1);
  switch (mode) {
    case 'ascending':
      return i * step;
    case 'descending':
      return WIDTH - i * step;
    case 'shuffled':
      return rnd() * WIDTH;
    case 'band':
      // Every series sits at the same category centers.
      return (i % 12) * 50 + 25;
    case 'grouped':
      return (i % 12) * 50 + 10 + s * 8;
    case 'integerGrid':
      return Math.floor(rnd() * 20);
    case 'clipped':
      return -200 + rnd() * (WIDTH + 400);
    case 'roundingTies':
      // Gaps far below the rounding step of the distances.
      return 1e6 + Math.floor(rnd() * 8) * 1e-10;
    case 'huge':
      return (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.5 ? 1.7e308 : rnd() * 1e300);
    case 'signedZero':
      return rnd() < 0.5 ? -0 : rnd() < 0.5 ? 0 : rnd() * 3;
  }
}

const NON_FINITE = [Number.NaN, Infinity, -Infinity];

interface Case {
  layout: Layout;
  cursors: number[];
  partitions: string[];
}

function generate(seed: number): Case {
  const rnd = seededRandom(seed);
  const mode = PX_MODES[seed % PX_MODES.length];
  const seriesCount = Math.floor(rnd() * 7);
  const big = seed % 97 === 0;
  // The rate cycles over a different digit of the seed than the mode, so
  // every x mode meets every rate.
  const rateSlot = Math.floor(seed / PX_MODES.length) % 5;
  const nonFiniteRate = rateSlot === 0 ? 0.3 : rateSlot === 1 ? 1 : 0;
  const partitions = [
    `mode:${mode}`,
    `mode:${mode}:rate:${nonFiniteRate}`,
    `series:${Math.min(seriesCount, 3)}`,
  ];
  if (big) {
    partitions.push('points:large');
  }
  if (nonFiniteRate === 1) {
    partitions.push('px:allNonFinite');
  }
  if (nonFiniteRate === 0.3) {
    partitions.push('px:someNonFinite');
  }

  const layout: Layout = new Map();
  for (let s = 0; s < seriesCount; s++) {
    const n = big ? 2000 : Math.floor(rnd() * 40);
    if (n === 0) {
      partitions.push('series:empty');
    }
    const points: ResolvedPoint[] = [];
    for (let i = 0; i < n; i++) {
      const px =
        rnd() < nonFiniteRate
          ? NON_FINITE[Math.floor(rnd() * 3)]
          : pxFor(mode, i, n, s, rnd);
      points.push(pt(px, i, `${s}:${i}`));
    }
    layout.set(`k${seed}-${s}`, points);
  }

  const finite = [...layout.values()]
    .flat()
    .map(p => p.px)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const cursors: number[] = [Number.NaN, Infinity, -Infinity, -0, 0, 1e308];
  for (let k = 0; k < 12; k++) {
    cursors.push(-100 + rnd() * (WIDTH + 200));
  }
  for (let k = 0; k < 8 && finite.length > 0; k++) {
    const j = Math.floor(rnd() * finite.length);
    // Exactly on a point, and exactly between two neighbours.
    cursors.push(finite[j]);
    if (j + 1 < finite.length) {
      cursors.push((finite[j] + finite[j + 1]) / 2);
    }
  }
  if (mode === 'roundingTies') {
    // Far from the points, distances round together on both sides.
    cursors.push(1e6 + 0.5e-10, 1e6 - 1, 1e6 + 3e-10);
    for (let k = 0; k < 6; k++) {
      cursors.push(-1e6 - rnd() * 1e9, 3e6 + rnd() * 1e9);
    }
  }
  return {layout, cursors, partitions};
}

describe('nearest x lookup', () => {
  it('returns what the series-order scan returns on generated layouts', () => {
    const seen = new Map<string, number>();
    let comparisons = 0;
    let picks = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const {layout, cursors, partitions} = generate(seed);
      const count = (key: string) => seen.set(key, (seen.get(key) ?? 0) + 1);
      const nearest = buildNearestX(layout);
      if (needsIndex(layout)) {
        count('phase:indexReady');
      }
      for (const x of cursors) {
        const expected = scanNearest(layout, x);
        const actual = nearest(x);
        // Chart scans until a layout's index exists.
        expect(scanNearestX(layout, x), `scan, seed ${seed}, x ${x}`).toEqual(
          expected,
        );
        if (expected) {
          picks++;
          const d = Math.abs(expected.px - x);
          const tied = new Set<number>();
          for (const points of layout.values()) {
            for (const p of points) {
              if (Math.abs(p.px - x) === d) {
                tied.add(p.px);
              }
            }
          }
          const tiedPx = [...tied];
          if (tiedPx.filter(px => px < x).length > 1) {
            count('tie:roundedLeft');
          }
          if (tiedPx.filter(px => px > x).length > 1) {
            count('tie:roundedRight');
          }
          if (tiedPx.some(px => px < x) && tiedPx.some(px => px > x)) {
            count('tie:bothSides');
          }
        } else {
          count('result:null');
        }
        expect(actual, `seed ${seed}, x ${x}`).toEqual(expected);
        comparisons++;
      }
      for (const p of partitions) {
        seen.set(p, (seen.get(p) ?? 0) + 1);
      }
    }
    expect(comparisons).toBeGreaterThan(80_000);
    expect(picks).toBeGreaterThan(40_000);
    for (const p of [
      ...PX_MODES.flatMap(m => [
        `mode:${m}`,
        `mode:${m}:rate:0`,
        `mode:${m}:rate:0.3`,
        `mode:${m}:rate:1`,
      ]),
      'series:0',
      'series:1',
      'series:2',
      'series:3',
      'series:empty',
      'points:large',
      'px:allNonFinite',
      'px:someNonFinite',
      'result:null',
      'tie:roundedLeft',
      'tie:roundedRight',
      'tie:bothSides',
      'phase:indexReady',
    ]) {
      expect(seen.get(p) ?? 0, p).toBeGreaterThan(5);
    }
  });

  it('gives a layout an index from INDEX_MIN_POINTS points', () => {
    const layout = (n: number) =>
      new Map([['a', Array.from({length: n}, (_, i) => pt(i, i))]]);
    expect(needsIndex(layout(INDEX_MIN_POINTS - 1))).toBe(false);
    expect(needsIndex(layout(INDEX_MIN_POINTS))).toBe(true);
  });
});

// ─── Chart pointer events ────────────────────────────────────────────────

let resizeCallback: ResizeObserverCallback | undefined;
let observedElement: Element | undefined;
let chartContext: ChartContext | undefined;

const svgRootProto = SVGSVGElement.prototype as unknown as {
  createSVGPoint?: () => unknown;
};
const svgElementProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};

describe('Chart pointer events', () => {
  let originalCreateSVGPoint: typeof svgRootProto.createSVGPoint;
  let originalGetScreenCTM: typeof svgElementProto.getScreenCTM;

  beforeEach(() => {
    resizeCallback = undefined;
    observedElement = undefined;
    chartContext = undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          resizeCallback = cb;
        }
        observe(element: Element) {
          observedElement = element;
        }
        unobserve() {}
        disconnect() {}
      },
    );
    // jsdom has no SVG geometry. An identity transform maps clientX straight
    // to the plot x.
    originalCreateSVGPoint = svgRootProto.createSVGPoint;
    originalGetScreenCTM = svgElementProto.getScreenCTM;
    svgRootProto.createSVGPoint = () => {
      const point = {
        x: 0,
        y: 0,
        matrixTransform: () => ({x: point.x, y: point.y}),
      };
      return point;
    };
    svgElementProto.getScreenCTM = () => ({inverse: () => ({})});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    svgRootProto.createSVGPoint = originalCreateSVGPoint;
    svgElementProto.getScreenCTM = originalGetScreenCTM;
  });

  function CaptureContext() {
    chartContext = useChart();
    return null;
  }

  function reportWidth(width: number) {
    if (!observedElement) {
      throw new Error('Chart did not subscribe to ResizeObserver');
    }
    const target = observedElement;
    act(() => {
      resizeCallback?.(
        [{target, contentRect: {width}} as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    });
  }

  function chartElement(
    rows: Record<string, unknown>[],
    series: SeriesDef[],
    xDomain?: [number, number],
  ) {
    return (
      <Chart data={rows} xKey="x" xDomain={xDomain} series={series} tooltip>
        <CaptureContext />
      </Chart>
    );
  }

  /** Moves the pointer across the plot; each event must carry the scan's point. */
  function expectSweepMatchesScan() {
    const ctx = chartContext!;
    const eventRect = document.querySelector('svg rect[fill="transparent"]');
    if (!eventRect) {
      throw new Error('No event-capture rect');
    }
    const events: ChartPointerEvent[] = [];
    const stop = ctx.onPointer(e => events.push(e));
    const xs: number[] = [];
    for (let x = -20; x <= ctx.width + 20; x += 0.5) {
      xs.push(x);
    }
    act(() => {
      for (const x of xs) {
        eventRect.dispatchEvent(
          new MouseEvent('pointermove', {
            bubbles: true,
            clientX: x,
            clientY: 5,
          }),
        );
      }
    });
    stop();
    expect(events).toHaveLength(xs.length);
    events.forEach((e, i) => {
      expect(e.nearest, `x ${xs[i]}`).toEqual(scanNearest(ctx.resolved, xs[i]));
    });
    return events;
  }

  const rnd = seededRandom(7);
  const continuousRows = Array.from({length: 80}, (_, i) => ({
    // Repeated x values, one missing x and an unsorted order.
    x: i === 13 ? null : Math.floor(rnd() * 40),
    a: Math.round(rnd() * 100),
    b: Math.round(rnd() * 100),
  }));
  it("carries the scan's point on a line chart, then after data and size change", () => {
    const series = [line('a'), line('b')];
    const {rerender} = render(chartElement(continuousRows, series, [0, 40]));
    reportWidth(600);
    const first = expectSweepMatchesScan();
    expect(first.some(e => e.nearest?.seriesKey === series[0]._uid)).toBe(true);

    const reversed = continuousRows.map(row => ({
      ...row,
      x: row.x == null ? null : 40 - row.x,
    }));
    rerender(chartElement(reversed, series, [0, 40]));
    expectSweepMatchesScan();

    reportWidth(333);
    expectSweepMatchesScan();
  });

  function stubIdle() {
    const idle = new Map<number, () => void>();
    const cancelled: number[] = [];
    let next = 0;
    vi.stubGlobal('requestIdleCallback', (task: () => void) => {
      idle.set(++next, task);
      return next;
    });
    vi.stubGlobal('cancelIdleCallback', (handle: number) => {
      cancelled.push(handle);
      idle.delete(handle);
    });
    // Runs the pending idle tasks and returns how many Float64Array sorts,
    // the index build's only one, they ran.
    const runIdle = () => {
      const sort = vi.spyOn(Float64Array.prototype, 'sort');
      try {
        act(() => {
          const tasks = [...idle.values()];
          idle.clear();
          for (const task of tasks) {
            task();
          }
        });
        return sort.mock.calls.length;
      } finally {
        sort.mockRestore();
      }
    };
    return {idle, cancelled, runIdle};
  }

  const largeRows = (shift: number) =>
    Array.from({length: INDEX_MIN_POINTS + 200}, (_, i) => ({
      x: (i * 7919 + shift) % 1200,
      a: i % 50,
    }));

  it("carries the scan's point before and after a large layout's idle index", () => {
    const {idle, cancelled, runIdle} = stubIdle();
    const rows = largeRows;
    const series = [line('a')];
    const {rerender, unmount} = render(
      chartElement(rows(0), series, [0, 1200]),
    );
    reportWidth(600);
    expect(idle.size).toBe(1);
    expectSweepMatchesScan();
    expect(runIdle()).toBe(1);
    expectSweepMatchesScan();

    // A new layout cancels the build of the one it replaces.
    rerender(chartElement(rows(3), series, [0, 1200]));
    const pending = [...idle.keys()];
    expect(pending).toHaveLength(1);
    rerender(chartElement(rows(5), series, [0, 1200]));
    expect(cancelled).toContain(pending[0]);
    expectSweepMatchesScan();
    expect(runIdle()).toBe(1);
    expectSweepMatchesScan();
    // Unmounting cancels a pending build too.
    rerender(chartElement(rows(7), series, [0, 1200]));
    const last = [...idle.keys()];
    unmount();
    expect(cancelled).toContain(last[0]);
  });

  it('builds no index for a chart without a pointer subscriber', () => {
    const {idle, runIdle} = stubIdle();
    const {unmount} = render(
      <Chart
        data={largeRows(0)}
        xKey="x"
        xDomain={[0, 1200]}
        series={[line('a')]}
      />,
    );
    reportWidth(600);
    expect(idle.size).toBe(1);
    expect(runIdle()).toBe(0);
    unmount();
  });
});

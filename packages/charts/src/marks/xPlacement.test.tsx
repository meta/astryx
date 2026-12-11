// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/xPlacement.test.tsx
 * @input Every built-in point mark, literal d3 scales, and Chart with a
 *   continuous x axis
 * @output Tests that a row with a missing x has no position on a continuous x
 *   scale, on each mark family, in the drawn paths, for the pointer and in the
 *   hidden data table
 * @position Colocated test for the x placement shared by the marks
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act, screen, within} from '@testing-library/react';
import {scaleBand, scaleLinear} from 'd3-scale';
import {Chart} from '../Chart';
import {useChart} from '../ChartContext';
import type {
  ChartContext,
  ChartPointerEvent,
  SeriesContext,
  SeriesDef,
} from '../types';
import {area} from './area';
import {band} from './band';
import {candlestick} from './candlestick';
import {dot} from './dot';
import {dotGL} from './dotGL';
import {dotGLInteractive} from './dotGLInteractive';
import {errorBar} from './errorBar';
import {line} from './line';
import {trendLine} from './trendLine';

const MISSING: ReadonlyArray<[string, unknown]> = [
  ['null', null],
  ['undefined', undefined],
  ['true', true],
  ['false', false],
  ['an empty string', ''],
  ['a space', ' '],
  ['a non-breaking space', '\u00a0'],
];

/** One row that every mark below can read. */
const row = (x: unknown) => ({x, v: 5, hi: 6, lo: 4, o: 4, h: 7, l: 3, c: 6});

/** Literal scales: x 0..10 maps to 0..100 px, y 0..10 to 100..0 px. */
function contextFor(
  data: Record<string, unknown>[],
  xScale: SeriesContext['xScale'] = scaleLinear()
    .domain([0, 10])
    .range([0, 100]),
): SeriesContext {
  return {
    data,
    xKey: 'x',
    xScale,
    yScale: scaleLinear().domain([0, 10]).range([100, 0]),
    width: 100,
    height: 100,
  };
}

const MARKS: ReadonlyArray<[string, () => SeriesDef]> = [
  ['dot', () => dot('v')],
  ['line', () => line('v')],
  ['area', () => area('v')],
  ['band', () => band({upper: 'hi', lower: 'lo'})],
  ['errorBar', () => errorBar({high: 'hi', low: 'lo'})],
  [
    'candlestick',
    () => candlestick({open: 'o', high: 'h', low: 'l', close: 'c'}),
  ],
  ['dotGL', () => dotGL('v', {color: '#4f46e5'})],
  ['dotGLInteractive', () => dotGLInteractive('v', {color: '#111111'})],
];

const pxOf = (points: {px: number; dataIndex: number}[], index: number) =>
  points.find(p => p.dataIndex === index)?.px;

describe.each(MARKS)('%s on a continuous x scale', (_, make) => {
  it.each(MISSING)('gives a row whose x is %s no position', (__, x) => {
    const points = make().resolve(contextFor([row(2), row(x), row(8)]));
    const missing = pxOf(points, 1);
    expect(missing === undefined || Number.isNaN(missing)).toBe(true);
    expect(pxOf(points, 0)).toBe(20);
    expect(pxOf(points, 2)).toBe(80);
  });

  it('places a number, a Date, numeric strings and a BigInt', () => {
    const points = make().resolve(
      contextFor([
        row(3),
        row(new Date(5)),
        row('7'),
        row(' 9 '),
        row(BigInt(4)),
      ]),
    );
    expect([0, 1, 2, 3, 4].map(i => pxOf(points, i))).toEqual([
      30, 50, 70, 90, 40,
    ]);
  });

  it('keeps the band x scale: a missing x names a category', () => {
    // Two 50px bands: 'a' is centered at 25 and 'null' at 75.
    const xScale = scaleBand().domain(['a', 'null']).range([0, 100]);
    const points = make().resolve(contextFor([row('a'), row(null)], xScale));
    expect(pxOf(points, 0)).toBe(25);
    expect(pxOf(points, 1)).toBe(75);
  });
});

// ─── Chart with a continuous x axis ──────────────────────────────────────

let resizeCallback: ResizeObserverCallback | undefined;
let observedElement: Element | undefined;
let chartContext: ChartContext | undefined;

const svgSvgProto = SVGSVGElement.prototype as unknown as {
  createSVGPoint?: () => unknown;
};
const svgProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};
let originalCreateSVGPoint: typeof svgSvgProto.createSVGPoint;
let originalGetScreenCTM: typeof svgProto.getScreenCTM;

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
  // jsdom has no SVG geometry. An identity transform maps clientX straight to
  // the plot x.
  originalCreateSVGPoint = svgSvgProto.createSVGPoint;
  originalGetScreenCTM = svgProto.getScreenCTM;
  svgSvgProto.createSVGPoint = () => {
    const point = {
      x: 0,
      y: 0,
      matrixTransform: () => ({x: point.x, y: point.y}),
    };
    return point;
  };
  svgProto.getScreenCTM = () => ({inverse: () => ({})});
});

afterEach(() => {
  vi.unstubAllGlobals();
  svgSvgProto.createSVGPoint = originalCreateSVGPoint;
  svgProto.getScreenCTM = originalGetScreenCTM;
});

function CaptureContext() {
  chartContext = useChart();
  return null;
}

/** Real x 1, 2, 7 and 8 around one row whose x is null. */
const GAP_DATA = [
  {x: 1, v: 3},
  {x: 2, v: 4},
  {x: null, v: 9},
  {x: 7, v: 5},
  {x: 8, v: 6},
];

function renderChart(series: SeriesDef[], tooltip = false) {
  const utils = render(
    <Chart
      data={GAP_DATA}
      xKey="x"
      xDomain={[0, 10]}
      series={series}
      tooltip={tooltip}>
      <CaptureContext />
    </Chart>,
  );
  if (!observedElement) {
    throw new Error('Chart did not subscribe to ResizeObserver');
  }
  act(() => {
    resizeCallback?.(
      [
        {
          target: observedElement,
          contentRect: {width: 600},
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    );
  });
  return utils;
}

/** The number of subpaths in an SVG path: one per moveto command. */
const subpaths = (path: Element | null | undefined) =>
  (path?.getAttribute('d')?.match(/M/g) ?? []).length;

describe('trendLine on a continuous x scale', () => {
  it('drops a row whose x is missing and joins across it', () => {
    const ctx = contextFor([row(2), row(null), row(true), row(' '), row(8)]);
    const {container} = render(<svg>{trendLine('v').render([], ctx)}</svg>);
    // The path joins x = 2 and x = 8 at y = 5, with no point at x = 0 or 1.
    expect(container.querySelector('path')?.getAttribute('d')).toBe(
      'M20,50L80,50',
    );
  });
});

describe('a chart with a row whose x is missing', () => {
  it('breaks a line at the row', () => {
    const {container} = renderChart([line('v')]);
    const path = container.querySelector('path[fill="none"]');
    expect(subpaths(path)).toBe(2);
  });

  it('breaks an area at the row', () => {
    const {container} = renderChart([area('v')]);
    const fills = Array.from(container.querySelectorAll('path')).filter(
      p => p.getAttribute('fill') !== 'none',
    );
    expect(fills.length).toBeGreaterThan(0);
    for (const fill of fills) {
      expect(subpaths(fill)).toBe(2);
    }
  });

  it('draws no dot for the row', () => {
    const {container} = renderChart([dot('v')]);
    expect(container.querySelectorAll('circle')).toHaveLength(4);
  });

  it('gives the pointer no point for the row; a nearby row keeps its card', () => {
    renderChart([line('v')], true);
    const ctx = chartContext!;
    const events: ChartPointerEvent[] = [];
    const stop = ctx.onPointer(e => events.push(e));
    const eventRect = document.querySelector('svg rect[fill="transparent"]');
    if (!eventRect) {
      throw new Error('No event-capture rect');
    }
    // The pointer sits on x = 0, where the row used to draw.
    const xScale = ctx.xScale as (v: number) => number;
    act(() => {
      eventRect.dispatchEvent(
        new MouseEvent('pointermove', {
          bubbles: true,
          clientX: xScale(0),
          clientY: 0,
        }),
      );
    });
    stop();
    expect(events.at(-1)?.nearest?.dataIndex).toBe(0);
    const card = document.querySelector('[role="tooltip"]');
    expect(card).not.toBeNull();
    // The card is the placed row's: its x, 1, heads its value, 3.
    const leaves = Array.from(card!.querySelectorAll('*'))
      .filter(el => el.children.length === 0 && el.textContent !== '')
      .map(el => el.textContent);
    expect(leaves).toEqual(['1', '3']);
  });

  it('joins a trend line across the row instead of running back to x = 0', () => {
    const {container} = renderChart([trendLine('v')]);
    const path = container.querySelector('path[fill="none"]');
    const d = path?.getAttribute('d') ?? '';
    expect(subpaths(path)).toBe(1);
    // Four points: x 1, 2, 7 and 8; none at the plot's left edge.
    const xs = Array.from(d.matchAll(/[ML]([-\d.]+),/g), m => Number(m[1]));
    expect(xs).toHaveLength(4);
    expect(xs.every(x => x > 0)).toBe(true);
  });

  it('still lists the row in the hidden data table', () => {
    renderChart([line('v')]);
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    // A header row plus all five data rows, the row without an x included.
    expect(rows).toHaveLength(6);
    expect(rows[3].textContent).toContain('9');
  });
});

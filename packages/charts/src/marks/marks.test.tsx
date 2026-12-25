// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/marks.test.tsx
 * @input Uses vitest, @testing-library/react, Chart, all mark factories
 * @output Functional tests for the mark renderers — SVG shape output per mark
 *         type, the formatValue option, missing-value gap handling, and GL
 *         marks degrading safely when
 *         WebGL is unavailable (jsdom has no canvas contexts)
 * @position Colocated test for the marks/ directory (issue #4295 viz coverage)
 */

import {createRef} from 'react';
import {
  describe,
  it,
  expect,
  expectTypeOf,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';
import {render, act, screen} from '@testing-library/react';
import {Chart} from '../Chart';
import {bar, type BarOptions} from './bar';
import {line, type LineOptions} from './line';
import {dot, type DotOptions} from './dot';
import {area, type AreaOptions} from './area';
import {band, type BandOptions} from './band';
import {candlestick, type CandlestickOptions} from './candlestick';
import {errorBar, type ErrorBarOptions} from './errorBar';
import {referenceLine, type ReferenceLineOptions} from './referenceLine';
import {dotGL, type DotGLOptions} from './dotGL';
import {
  dotGLInteractive,
  type DotGLInteractiveOptions,
} from './dotGLInteractive';
import {heatmapGL, type HeatmapGLOptions} from './heatmapGL';
import {streamGL, type StreamGLHandle, type StreamGLOptions} from './streamGL';
import type {ChartValueFormat, SeriesDef} from '../types';
import {readOverlayCanvas} from '../pointPick';
import {computeLayout} from '../layout';
import {timeScaleInfo} from '../timeScale';

const DATA = [
  {m: 'A', v: 4},
  {m: 'B', v: 7},
  {m: 'C', v: 2},
];

// One missing value in the middle — marks must gap, not draw at the baseline.
const GAPPY = [
  {m: 'A', v: 4},
  {m: 'B', v: null},
  {m: 'C', v: 2},
];

const BOUNDS = [
  {m: 'A', hi: 5, lo: 1},
  {m: 'B', hi: 8, lo: 4},
  {m: 'C', hi: 6, lo: 2},
];

// Capture the ResizeObserver callback so tests can drive the reported width.
let resizeCallback: ResizeObserverCallback | undefined;

beforeEach(() => {
  resizeCallback = undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function reportWidth(width: number) {
  act(() => {
    resizeCallback?.(
      [{contentRect: {width}} as unknown as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  });
}

/** Render a chart, report a width, and return the clipped plot group. */
function renderMarks(
  series: SeriesDef[],
  data: Record<string, unknown>[] = DATA,
  xKey = 'm',
  extraProps: Partial<React.ComponentProps<typeof Chart>> = {},
) {
  const utils = render(
    <Chart data={data} xKey={xKey} series={series} {...extraProps} />,
  );
  reportWidth(600);
  const plot = utils.container.querySelector('g[clip-path]')!;
  return {...utils, plot};
}

describe('formatValue option', () => {
  const format: ChartValueFormat = value => `#${String(value)}`;

  it.each([
    ['bar', () => bar('v', {formatValue: format}), () => bar('v')],
    ['line', () => line('v', {formatValue: format}), () => line('v')],
    ['area', () => area('v', {formatValue: format}), () => area('v')],
    ['dot', () => dot('v', {formatValue: format}), () => dot('v')],
    [
      'candlestick',
      () =>
        candlestick({
          open: 'o',
          high: 'h',
          low: 'l',
          close: 'c',
          formatValue: format,
        }),
      () => candlestick({open: 'o', high: 'h', low: 'l', close: 'c'}),
    ],
  ])(
    '%s carries the format on its series definition',
    (_name, withFormat, without) => {
      expect(withFormat().formatValue).toBe(format);
      expect(without().formatValue).toBeUndefined();
    },
  );

  it('types the option on the primary SVG marks and on SeriesDef only', () => {
    expectTypeOf<BarOptions['formatValue']>().toEqualTypeOf<
      ChartValueFormat | undefined
    >();
    expectTypeOf<LineOptions['formatValue']>().toEqualTypeOf<
      ChartValueFormat | undefined
    >();
    expectTypeOf<AreaOptions['formatValue']>().toEqualTypeOf<
      ChartValueFormat | undefined
    >();
    expectTypeOf<DotOptions['formatValue']>().toEqualTypeOf<
      ChartValueFormat | undefined
    >();
    expectTypeOf<CandlestickOptions['formatValue']>().toEqualTypeOf<
      ChartValueFormat | undefined
    >();
    expectTypeOf<SeriesDef['formatValue']>().toEqualTypeOf<
      ChartValueFormat | undefined
    >();
    expectTypeOf<BandOptions>().not.toHaveProperty('formatValue');
    expectTypeOf<ErrorBarOptions>().not.toHaveProperty('formatValue');
    expectTypeOf<ReferenceLineOptions>().not.toHaveProperty('formatValue');
    expectTypeOf<DotGLOptions>().not.toHaveProperty('formatValue');
    expectTypeOf<DotGLInteractiveOptions>().not.toHaveProperty('formatValue');
    expectTypeOf<HeatmapGLOptions>().not.toHaveProperty('formatValue');
    expectTypeOf<StreamGLOptions>().not.toHaveProperty('formatValue');
  });
});

describe('bar', () => {
  it('renders one top-rounded path per datum in the configured color', () => {
    const {plot} = renderMarks([bar('v', {color: '#123456'})]);
    const paths = plot.querySelectorAll('path');
    expect(paths).toHaveLength(3);
    for (const p of paths) {
      expect(p).toHaveAttribute('fill', '#123456');
      expect(p.getAttribute('d')).toMatch(/^M/);
      // Positive bars round the top corners (default radius 4).
      expect(p.getAttribute('d')).toContain('Q');
    }
  });

  it('skips bars whose value is missing instead of drawing them at the baseline', () => {
    const {plot} = renderMarks([bar('v')], GAPPY);
    expect(plot.querySelectorAll('path')).toHaveLength(2);
  });

  it('stacked bars round only the topmost layer', () => {
    const stacked = [
      {m: 'A', a: 2, b: 3},
      {m: 'B', a: 4, b: 1},
    ];
    const {plot} = renderMarks(
      [bar('a', {stack: 'total'}), bar('b', {stack: 'total'})],
      stacked,
    );
    const groups = Array.from(plot.children).filter(el => el.tagName === 'g');
    const [lowerPaths, upperPaths] = groups.map(g =>
      Array.from(g.querySelectorAll('path')),
    );
    expect(lowerPaths).toHaveLength(2);
    expect(upperPaths).toHaveLength(2);
    // The lower layer is drawn square; only the stack top gets rounded corners.
    for (const p of lowerPaths) {
      expect(p.getAttribute('d')).not.toContain('Q');
    }
    for (const p of upperPaths) {
      expect(p.getAttribute('d')).toContain('Q');
    }
  });

  it('grouped bars render side by side within the band', () => {
    const grouped = [
      {m: 'A', a: 2, b: 3},
      {m: 'B', a: 4, b: 1},
    ];
    const {plot} = renderMarks(
      [bar('a', {group: 'g'}), bar('b', {group: 'g'})],
      grouped,
    );
    const groups = Array.from(plot.children).filter(el => el.tagName === 'g');
    const firstX = (g: Element) =>
      Number(
        g
          .querySelector('path')!
          .getAttribute('d')!
          .match(/^M([\d.]+)/)![1],
      );
    // For the same category, the second group's sub-bar starts further right.
    expect(firstX(groups[1])).toBeGreaterThan(firstX(groups[0]));
  });
});

describe('line', () => {
  it('renders a single stroke path with the configured color and width', () => {
    const {plot} = renderMarks([line('v', {color: '#ff0000', strokeWidth: 3})]);
    const paths = plot.querySelectorAll('path');
    expect(paths).toHaveLength(1);
    expect(paths[0]).toHaveAttribute('stroke', '#ff0000');
    expect(paths[0]).toHaveAttribute('stroke-width', '3');
    expect(paths[0]).toHaveAttribute('fill', 'none');
    expect(paths[0].getAttribute('d')).toMatch(/^M/);
  });

  it('draws per-point dots only where the value is finite', () => {
    const {plot} = renderMarks([line('v', {dots: true})], GAPPY);
    expect(plot.querySelectorAll('circle')).toHaveLength(2);
  });
});

describe('default curve', () => {
  // Straight segments by default; a page asks for a smooth curve. A cubic
  // segment shows up as a `C` command.
  it('joins line points with straight segments', () => {
    const {plot} = renderMarks([line('v')]);
    const d = plot.querySelector('path')?.getAttribute('d') ?? '';
    expect(d).toMatch(/^M/);
    expect(d).not.toMatch(/C/);
  });

  it('joins area points with straight segments', () => {
    const {plot} = renderMarks([area('v')]);
    const paths = [...plot.querySelectorAll('path')];
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      const d = path.getAttribute('d') ?? '';
      expect(d).toMatch(/^M/);
      expect(d).not.toMatch(/C/);
    }
  });

  it('joins band bounds with straight segments', () => {
    const {plot} = renderMarks([band({upper: 'hi', lower: 'lo'})], BOUNDS);
    const d = plot.querySelector('path')?.getAttribute('d') ?? '';
    expect(d).toMatch(/^M/);
    expect(d).not.toMatch(/C/);
  });

  it('still smooths a line when a page asks for it', () => {
    const {plot} = renderMarks([line('v', {curve: 'monotone'})]);
    expect(plot.querySelector('path')?.getAttribute('d') ?? '').toMatch(/C/);
  });
});

describe('dot', () => {
  it('renders one circle per datum with the configured radius', () => {
    const {plot} = renderMarks([dot('v', {radius: 5})]);
    const circles = plot.querySelectorAll('circle');
    expect(circles).toHaveLength(3);
    for (const c of circles) {
      expect(c).toHaveAttribute('r', '5');
      expect(c).toHaveAttribute('opacity', '0.8'); // default
    }
  });

  it('skips points whose value is missing', () => {
    const {plot} = renderMarks([dot('v')], GAPPY);
    expect(plot.querySelectorAll('circle')).toHaveLength(2);
  });

  it('dodge spreads coincident points horizontally, centered on the shared x', () => {
    // Two rows in the same category land on the same band center.
    const coincident = [
      {m: 'A', v: 4},
      {m: 'A', v: 6},
      {m: 'B', v: 2},
    ];
    const {plot} = renderMarks(
      [dot('v', {dodge: true, radius: 4})],
      coincident,
    );
    const circles = Array.from(plot.querySelectorAll('circle'));
    expect(circles).toHaveLength(3);
    const [a1, a2] = circles.slice(0, 2).map(c => Number(c.getAttribute('cx')));
    // Spacing is radius * 2 + 1 = 9px, split symmetrically around the center.
    expect(a2 - a1).toBeCloseTo(9);
    const bandCenter = (a1 + a2) / 2;
    expect(Number(circles[0].getAttribute('cx'))).toBeCloseTo(bandCenter - 4.5);
  });
});

describe('area', () => {
  it('renders a translucent fill path plus a stroke path by default', () => {
    const {plot} = renderMarks([area('v', {color: '#00aa00'})]);
    const paths = plot.querySelectorAll('path');
    expect(paths).toHaveLength(2);
    expect(paths[0]).toHaveAttribute('fill', '#00aa00');
    expect(paths[0]).toHaveAttribute('fill-opacity', '0.3');
    expect(paths[1]).toHaveAttribute('fill', 'none');
    expect(paths[1]).toHaveAttribute('stroke', '#00aa00');
  });

  it('omits the stroke path when stroke is disabled', () => {
    const {plot} = renderMarks([area('v', {stroke: false})]);
    expect(plot.querySelectorAll('path')).toHaveLength(1);
  });

  it('gradient mode defines a per-series gradient and fills with it', () => {
    const {plot} = renderMarks([area('v', {gradient: true})]);
    const gradient = plot.querySelector('linearGradient')!;
    expect(gradient).not.toBeNull();
    expect(gradient.querySelectorAll('stop')).toHaveLength(2);
    const fillPath = plot.querySelector('path')!;
    expect(fillPath.getAttribute('fill')).toBe(`url(#${gradient.id})`);
  });

  it("gives each chart on a page its own gradient, so a fill never takes another chart's", () => {
    // Same series index and key in both charts: the id must still differ.
    const first = renderMarks([area('v', {gradient: true})]);
    const second = renderMarks([area('v', {gradient: true})]);
    const ids = [first.plot, second.plot].map(
      plot => plot.querySelector('linearGradient')!.id,
    );
    expect(ids[0]).not.toBe(ids[1]);
    for (const [index, plot] of [first.plot, second.plot].entries()) {
      expect(plot.querySelector('path')!.getAttribute('fill')).toBe(
        `url(#${ids[index]})`,
      );
      // A url(#id) reference cannot hold a colon.
      expect(ids[index]).toMatch(/^[a-zA-Z0-9_-]+$/);
    }
    expect(document.querySelectorAll(`[id="${ids[1]}"]`)).toHaveLength(1);
  });
});

describe('band', () => {
  it('fills the region between the upper and lower bounds', () => {
    const {plot} = renderMarks([band({upper: 'hi', lower: 'lo'})], BOUNDS);
    const paths = plot.querySelectorAll('path');
    expect(paths).toHaveLength(1);
    expect(paths[0]).toHaveAttribute('fill-opacity', '0.15'); // default
    expect(paths[0].getAttribute('d')).toMatch(/^M/);
  });

  it('renders nothing when no point has both bounds', () => {
    const missing = [
      {m: 'A', lo: 1},
      {m: 'B', lo: 4},
    ];
    const {plot} = renderMarks([band({upper: 'hi', lower: 'lo'})], missing);
    expect(plot.querySelectorAll('path')).toHaveLength(0);
  });
});

describe('candlestick', () => {
  const OHLC = [
    {m: 'A', o: 2, h: 6, l: 1, c: 5}, // up: close >= open
    {m: 'B', o: 6, h: 7, l: 2, c: 3}, // down
    {m: 'C', o: 3, h: 5, l: 2, c: 4}, // up
  ];
  const series = () =>
    candlestick({open: 'o', high: 'h', low: 'l', close: 'c'});

  it('renders a wick line and a body rect per candle, colored by direction', () => {
    const {plot} = renderMarks([series()], OHLC);
    const rects = plot.querySelectorAll('rect');
    const wicks = plot.querySelectorAll('line');
    expect(rects).toHaveLength(3);
    expect(wicks).toHaveLength(3);
    expect(rects[0]).toHaveAttribute('fill', 'var(--color-success)');
    expect(rects[1]).toHaveAttribute('fill', 'var(--color-error)');
    expect(rects[2]).toHaveAttribute('fill', 'var(--color-success)');
  });

  it('skips candles missing any OHLC field', () => {
    const gappy = [OHLC[0], {m: 'B', o: 6, l: 2, c: 3}, OHLC[2]];
    const {plot} = renderMarks([series()], gappy);
    expect(plot.querySelectorAll('rect')).toHaveLength(2);
    expect(plot.querySelectorAll('line')).toHaveLength(2);
  });
});

describe('errorBar', () => {
  it('renders a stem plus two whisker caps per point', () => {
    const {plot} = renderMarks([errorBar({high: 'hi', low: 'lo'})], BOUNDS);
    const lines = plot.querySelectorAll('line');
    expect(lines).toHaveLength(9); // 3 points x (stem + upper cap + lower cap)
    for (const l of lines) {
      expect(l).toHaveAttribute('stroke', 'var(--color-text-primary)');
    }
  });

  it('skips whiskers missing either bound', () => {
    const gappy = [BOUNDS[0], {m: 'B', hi: 8}, BOUNDS[2]];
    const {plot} = renderMarks([errorBar({high: 'hi', low: 'lo'})], gappy);
    expect(plot.querySelectorAll('line')).toHaveLength(6);
  });
});

describe('referenceLine', () => {
  it('draws a dashed horizontal line across the plot with a label badge', () => {
    const {plot} = renderMarks([
      line('v'),
      referenceLine({y: 5, label: 'Target'}),
    ]);
    const dashed = plot.querySelector('line[stroke-dasharray="6 3"]')!;
    expect(dashed).not.toBeNull();
    expect(dashed).toHaveAttribute('x1', '0');
    expect(dashed).toHaveAttribute('x2', '528'); // full plot width
    expect(dashed.getAttribute('y1')).toBe(dashed.getAttribute('y2'));
    expect(screen.getByText('Target')).toBeInTheDocument();
    expect(plot.querySelector('rect[rx="3"]')).not.toBeNull(); // badge chip
  });

  it('shades a band between y and y2 bounded by two dashed lines', () => {
    const {plot} = renderMarks([line('v'), referenceLine({y: 2, y2: 6})]);
    expect(plot.querySelectorAll('line[stroke-dasharray="6 3"]')).toHaveLength(
      2,
    );
    const bandRect = plot.querySelector('rect[opacity="0.1"]')!;
    expect(bandRect).not.toBeNull();
    expect(bandRect).toHaveAttribute('width', '528');
  });

  it('draws a vertical dashed line at a numeric x on a linear scale', () => {
    const numeric = [
      {x: 0, v: 1},
      {x: 5, v: 7},
      {x: 10, v: 3},
    ];
    const {plot} = renderMarks(
      [line('v'), referenceLine({x: 5})],
      numeric,
      'x',
    );
    const dashed = plot.querySelector('line[stroke-dasharray="6 3"]')!;
    expect(dashed).not.toBeNull();
    expect(dashed.getAttribute('x1')).toBe(dashed.getAttribute('x2'));
    expect(dashed).toHaveAttribute('y1', '0');
    expect(dashed).toHaveAttribute('y2', '244'); // full plot height
  });
});

describe('GL marks without WebGL', () => {
  let getContextSpy: ReturnType<typeof vi.fn>;
  const canvasProto = HTMLCanvasElement.prototype;
  let originalGetContext: typeof canvasProto.getContext;
  // jsdom has no SVG geometry API; give markers a null CTM so
  // mountCanvasOverSVG takes its documented (0,0) fallback.
  const svgProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => unknown;
  };
  let hadGetScreenCTM: boolean;

  beforeEach(() => {
    originalGetContext = canvasProto.getContext;
    getContextSpy = vi.fn(() => null);
    canvasProto.getContext =
      getContextSpy as unknown as typeof canvasProto.getContext;
    hadGetScreenCTM = 'getScreenCTM' in svgProto;
    if (!hadGetScreenCTM) {
      svgProto.getScreenCTM = () => null;
    }
  });

  afterEach(() => {
    canvasProto.getContext = originalGetContext;
    if (!hadGetScreenCTM) {
      delete svgProto.getScreenCTM;
    }
  });

  it('dotGL mounts an absolutely-positioned canvas overlay and draws nothing', () => {
    const {container, unmount} = renderMarks([dotGL('v', {color: '#4f46e5'})]);
    const canvas = container.querySelector('canvas')!;
    expect(canvas).not.toBeNull();
    expect(canvas.style.position).toBe('absolute');
    expect(getContextSpy).toHaveBeenCalledWith(
      'webgl',
      expect.objectContaining({alpha: true}),
    );
    // Every context request failed → no GL drawing could have happened.
    expect(getContextSpy.mock.results.every(r => r.value === null)).toBe(true);
    unmount();
  });

  it('keeps a dotGL canvas in its overlay position when a new definition replaces it', () => {
    const second = dotGL('w', {color: '#16a34a'});
    const data = DATA.map((d, i) => ({...d, w: i}));
    const first = dotGL('v', {color: '#4f46e5'});
    const {container, rerender, unmount} = renderMarks([first, second], data);
    const [canvasA, canvasB] = Array.from(container.querySelectorAll('canvas'));
    const next = dotGL('v', {color: '#4f46e5'});
    rerender(<Chart data={data} xKey="m" series={[next, second]} />);
    const after = Array.from(container.querySelectorAll('canvas'));
    expect(after).toHaveLength(2);
    expect(after[0]).toBe(canvasA);
    expect(after[1]).toBe(canvasB);
    expect(readOverlayCanvas(next)).toBe(canvasA);
    expect(readOverlayCanvas(first)).toBeNull();
    unmount();
  });

  it('registers a dotGL canvas that mounts after a first layout with no plot area', () => {
    const def = dotGL('v', {color: '#4f46e5'});
    const {container, unmount} = render(
      <Chart data={DATA} xKey="m" series={[def]} />,
    );
    // Narrower than the side margins: the plot has no width, so no canvas.
    reportWidth(10);
    expect(container.querySelector('canvas')).toBeNull();
    reportWidth(600);
    const canvas = container.querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(readOverlayCanvas(def)).toBe(canvas);
    unmount();
  });

  it('heatmapGL mounts its cell canvas when both axes are categorical', () => {
    const heat = [
      {hour: '0', day: 'Mon', count: 1},
      {hour: '1', day: 'Mon', count: 5},
      {hour: '0', day: 'Tue', count: 3},
      {hour: '1', day: 'Tue', count: 2},
    ];
    const {container, unmount} = renderMarks(
      [
        heatmapGL({
          xKey: 'hour',
          yKey: 'day',
          valueKey: 'count',
          colorRange: ['#000000', '#ffffff'],
        }),
      ],
      heat,
      'hour',
    );
    expect(container.querySelector('canvas')).not.toBeNull();
    expect(getContextSpy.mock.results.every(r => r.value === null)).toBe(true);
    unmount();
  });

  it('streamGL exposes an imperative push/clear handle even without WebGL', () => {
    const handleRef: {current: StreamGLHandle | null} = {current: null};
    const {container, unmount} = renderMarks(
      [streamGL({color: '#10b981', handleRef})],
      [],
      'x',
      {xDomain: [0, 10]},
    );
    expect(container.querySelector('canvas')).not.toBeNull();
    expect(handleRef.current).not.toBeNull();
    // Pushing and clearing must not crash when the GL context is unavailable.
    act(() => {
      handleRef.current!.push(1, 2);
      handleRef.current!.push(2, 4);
      handleRef.current!.clear();
    });
    unmount();
  });

  it('streamGL takes an object ref or a callback ref as handleRef', () => {
    const objectRef = createRef<StreamGLHandle>();
    const callbackRef = vi.fn<(handle: StreamGLHandle | null) => void>();
    expectTypeOf(streamGL).toBeCallableWith({
      color: '#10b981',
      handleRef: objectRef,
    });
    expectTypeOf(streamGL).toBeCallableWith({
      color: '#10b981',
      handleRef: callbackRef,
    });
  });

  it('streamGL passes its handle to a callback ref when the series mounts, and null on unmount', () => {
    const handleRef = vi.fn<(handle: StreamGLHandle | null) => void>();
    const {unmount} = renderMarks(
      [streamGL({color: '#10b981', handleRef})],
      [],
      'x',
      {xDomain: [0, 10]},
    );
    expect(handleRef).toHaveBeenCalledTimes(1);
    const handle = handleRef.mock.calls[0][0];
    expect(handle).toEqual({
      push: expect.any(Function),
      clear: expect.any(Function),
    });
    act(() => {
      handle!.push(1, 2);
      handle!.clear();
    });
    unmount();
    expect(handleRef).toHaveBeenCalledTimes(2);
    expect(handleRef).toHaveBeenLastCalledWith(null);
  });

  it('dotGLInteractive renders one canvas and no hit target of its own', () => {
    const {plot, unmount} = renderMarks([
      dotGLInteractive('v', {color: '#111111'}),
    ]);
    const foreignObjects = plot.querySelectorAll('foreignObject');
    expect(foreignObjects).toHaveLength(1);
    expect(foreignObjects[0].querySelector('canvas')).not.toBeNull();
    // Hover belongs to ChartTooltip; the mark adds no pointer target.
    expect(plot.querySelector('rect[fill="transparent"]')).toBeNull();
    unmount();
  });
});

describe('bar on a time axis', () => {
  const T0 = Date.UTC(2024, 0, 1);
  const DAY = 86_400_000;
  const layoutOf = (data: Record<string, unknown>[], series: SeriesDef[]) =>
    computeLayout({
      data,
      xKey: 'x',
      series,
      width: 440,
      height: 100,
      xScaleType: 'time',
    });

  it('lets a row with a missing value reserve its time, and a line-only row not', () => {
    const sales = bar('sales');
    const trend = line('trend');
    const layout = layoutOf(
      [
        {x: T0, sales: 2},
        {x: T0 + 2 * DAY, sales: null},
        {x: T0 + 3 * DAY, trend: 4},
        {x: T0 + 4 * DAY, sales: 3},
      ],
      [sales, trend],
    );
    // Bar instants at days 0, 2 and 4: a 2-day slot over the 4-day span.
    const slot = (2 * 440) / (4 + 2.4);
    expect(timeScaleInfo(layout.xScale)?.barGroupWidth).toBeCloseTo(
      0.8 * slot,
      9,
    );
    // Only rows that draw a bar get a position.
    const points = layout.resolved.get(sales._uid ?? '') ?? [];
    expect(points.map(p => Number.isFinite(p.px))).toEqual([
      true,
      false,
      false,
      true,
    ]);
  });

  it('draws no bar for a missing value in a stack, and keeps a zero', () => {
    const a = bar('a', {stack: 's'});
    const b = bar('b', {stack: 's'});
    const layout = layoutOf(
      [
        {x: T0, a: null, b: 3},
        {x: T0 + DAY, a: 0, b: 1},
      ],
      [a, b],
    );
    const [pa, pb] = [a, b].map(s => layout.resolved.get(s._uid ?? '') ?? []);
    expect(pa.map(p => Number.isFinite(p.px))).toEqual([false, true]);
    expect(pb.map(p => Number.isFinite(p.px))).toEqual([true, true]);
  });

  it('gives no position to grouped bars whose slots have no width', () => {
    // 22 bars leave 21 gutters of 5% each: every slot is 0 px wide.
    const keys = Array.from({length: 22}, (_, i) => `k${i}`);
    const series = keys.map(key => bar(key, {group: 'g'}));
    const row = (x: number) => ({
      x,
      ...Object.fromEntries(keys.map(k => [k, 2])),
    });
    const layout = layoutOf([row(T0), row(T0 + DAY)], series);
    for (const s of series) {
      const points = layout.resolved.get(s._uid ?? '') ?? [];
      expect(points.every(p => Number.isNaN(p.px))).toBe(true);
    }
  });

  it('stacks on a time axis as on a category axis', () => {
    const a = bar('a', {stack: 's'});
    const b = bar('b', {stack: 's'});
    const layout = layoutOf(
      [
        {x: T0, a: 2, b: 3},
        {x: T0 + DAY, a: 1, b: 1},
      ],
      [a, b],
    );
    const [pa, pb] = [a, b].map(s => layout.resolved.get(s._uid ?? '') ?? []);
    expect(pa.map(p => p.px)).toEqual(pb.map(p => p.px));
    expect(pb[0].py0).toBeCloseTo(pa[0].py, 9);
  });
});

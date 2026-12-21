// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/trendLine.test.tsx
 * @input Uses vitest, @testing-library/react, d3-scale, Chart, ChartAxis,
 *        ChartTooltip and its contexts, and the line, dot and trendLine marks;
 *        hand-computed scale math gives the expected path coordinates
 * @output Tests for the trendLine utility mark: its path per data row, gaps,
 *         default and custom styling, the label badge, its y-domain effect,
 *         the subtitle as the chart description, and its absence from the
 *         tooltip, legend, palette, data table, accessible name and pointer
 *         candidates
 * @position Colocated test for marks/trendLine.tsx
 */

import {
  describe,
  it,
  expect,
  expectTypeOf,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';
import {render, act, screen, within} from '@testing-library/react';
import {scaleLinear} from 'd3-scale';
import {Chart} from '../Chart';
import {ChartAxis} from '../ChartAxis';
import {ChartProvider, ChartValueTextContext} from '../ChartContext';
import {ChartTooltip} from '../ChartTooltip';
import {hasMultiplePrimarySeries, shouldRenderHoverDot} from '../tooltip';
import type {
  ChartContext,
  ChartPointerEvent,
  ResolvedPoint,
  SeriesDef,
} from '../types';
import {dot} from './dot';
import {line} from './line';
import {trendLine, type TrendLineOptions} from './trendLine';

// The default plot for a 600px-wide chart: 600 - 48 - 24 by 300 - 24 - 32.
const PLOT_W = 528;
const PLOT_H = 244;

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

function renderChart(props: React.ComponentProps<typeof Chart>) {
  const utils = render(<Chart {...props} />);
  reportWidth(600);
  const plot = utils.container.querySelector('g[clip-path]')!;
  return {...utils, plot};
}

/**
 * The x, y pairs of each run of an SVG path made of `M` and `L` commands.
 * A run with one point ends in `Z`.
 */
function pathPoints(d: string | null): [number, number][][] {
  return (d ?? '')
    .replaceAll('Z', '')
    .split('M')
    .filter(Boolean)
    .map(run =>
      run.split('L').map(pair => {
        const [x, y] = pair.split(',').map(Number);
        return [x, y] as [number, number];
      }),
    );
}

function expectRunsClose(
  actual: [number, number][][],
  expected: [number, number][][],
) {
  expect(actual.map(run => run.length)).toEqual(
    expected.map(run => run.length),
  );
  actual.forEach((run, i) =>
    run.forEach(([x, y], j) => {
      expect(x).toBeCloseTo(expected[i][j][0], 1);
      expect(y).toBeCloseTo(expected[i][j][1], 1);
    }),
  );
}

/** The dashed path that the trend line draws. */
function trendPath(plot: Element): SVGPathElement {
  return plot.querySelector('path[stroke-dasharray]') as SVGPathElement;
}

// Numeric x with an explicit y domain, so the pixel math is exact:
// px = x / 10 * PLOT_W, py = PLOT_H - y / 10 * PLOT_H. The exact-pixel tests
// pair the trend with line(), which, unlike dot(), does not inset the x range.
const NUMERIC = [
  {x: 0, v: 1, t: 2},
  {x: 5, v: 7, t: 4},
  {x: 10, v: 3, t: 6},
];
const px = (x: number) => (x / 10) * PLOT_W;
const py = (y: number) => PLOT_H - (y / 10) * PLOT_H;

describe('trendLine path', () => {
  it('draws one point per data row in data coordinates', () => {
    const {plot} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t')],
    });
    expectRunsClose(pathPoints(trendPath(plot).getAttribute('d')), [
      [
        [px(0), py(2)],
        [px(5), py(4)],
        [px(10), py(6)],
      ],
    ]);
  });

  it('places points at band centers on a categorical x', () => {
    // scaleBand over [0, 528] with padding 0.2: step 528 / 3.2 = 165,
    // bandwidth 132, first band starts at 33, so centers are 99, 264, 429.
    const {plot} = renderChart({
      data: [
        {m: 'A', v: 4, t: 3},
        {m: 'B', v: 7, t: 5},
        {m: 'C', v: 2, t: 7},
      ],
      xKey: 'm',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t')],
    });
    expectRunsClose(pathPoints(trendPath(plot).getAttribute('d')), [
      [
        [99, py(3)],
        [264, py(5)],
        [429, py(7)],
      ],
    ]);
  });

  it('joins across a missing value, unlike line()', () => {
    const {plot} = renderChart({
      data: [
        {x: 0, v: 1, t: 2},
        {x: 5, v: 7, t: null},
        {x: 10, v: 3, t: 6},
      ],
      xKey: 'x',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t')],
    });
    expectRunsClose(pathPoints(trendPath(plot).getAttribute('d')), [
      [
        [px(0), py(2)],
        [px(10), py(6)],
      ],
    ]);
  });

  it('draws nothing when no row has a finite value', () => {
    const {plot} = renderChart({
      data: NUMERIC.map(d => ({...d, t: null})),
      xKey: 'x',
      series: [dot('v'), trendLine('t')],
    });
    expect(trendPath(plot)).toBeNull();
  });
});

describe('trendLine styling', () => {
  it('draws a dashed 1.5px neutral stroke by default, with no fill', () => {
    const {plot} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      series: [dot('v'), trendLine('t')],
    });
    const path = trendPath(plot);
    expect(path).toHaveAttribute('stroke-dasharray', '6 3');
    expect(path).toHaveAttribute('stroke-width', '1.5');
    expect(path).toHaveAttribute('stroke', 'var(--color-text-secondary)');
    expect(path).toHaveAttribute('fill', 'none');
  });

  it('takes color, strokeWidth, strokeDasharray and curve', () => {
    const {plot} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      series: [
        dot('v'),
        trendLine('t', {
          color: '#123456',
          strokeWidth: 3,
          strokeDasharray: '2 2',
          curve: 'monotone',
        }),
      ],
    });
    const path = trendPath(plot);
    expect(path).toHaveAttribute('stroke', '#123456');
    expect(path).toHaveAttribute('stroke-width', '3');
    expect(path).toHaveAttribute('stroke-dasharray', '2 2');
    // A monotone curve draws cubic segments; a linear one only lines.
    expect(path.getAttribute('d')).toMatch(/C/);
  });

  it('takes no value format', () => {
    expectTypeOf<TrendLineOptions>().not.toHaveProperty('formatValue');
  });
});

describe('trendLine label', () => {
  it('draws the label badge near the last drawn point', () => {
    const {plot} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t', {label: 'Trend'})],
    });
    const text = within(plot as HTMLElement).getByText('Trend');
    const badge = text.closest('g')!;
    const [, bx, by] =
      /translate\(([-\d.]+),([-\d.]+)\)/.exec(
        badge.getAttribute('transform') ?? '',
      ) ?? [];
    // The badge ends at the last point's x, kept 2px inside the plot edge,
    // and sits just above the point.
    const badgeW = Number(badge.querySelector('rect')!.getAttribute('width'));
    expect(Number(bx) + badgeW).toBeLessThanOrEqual(px(10));
    expect(Number(bx) + badgeW).toBeGreaterThanOrEqual(px(10) - 2);
    expect(Number(by)).toBeLessThan(py(6));
    expect(Number(by)).toBeGreaterThan(py(6) - 30);
  });

  it('draws no badge when no drawn point is inside the plot', () => {
    const {plot} = renderChart({
      data: NUMERIC.map(d => ({...d, t: 50})),
      xKey: 'x',
      yDomain: [0, 10],
      series: [dot('v'), trendLine('t', {label: 'Trend'})],
    });
    expect(within(plot as HTMLElement).queryByText('Trend')).toBeNull();
  });

  it('moves the badge to the last visible point when the last point is outside the plot', () => {
    const {plot} = renderChart({
      data: [
        {x: 0, v: 1, t: 2},
        {x: 5, v: 7, t: 4},
        {x: 10, v: 3, t: 50},
      ],
      xKey: 'x',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t', {label: 'Trend'})],
    });
    const badge = within(plot as HTMLElement)
      .getByText('Trend')
      .closest('g')!;
    const [, bx] =
      /translate\(([-\d.]+),/.exec(badge.getAttribute('transform') ?? '') ?? [];
    const badgeW = Number(badge.querySelector('rect')!.getAttribute('width'));
    expect(Number(bx) + badgeW).toBeCloseTo(px(5), 1);
  });

  it('draws the badge on a line that joins across a missing value', () => {
    const {plot} = renderChart({
      data: [
        {x: 0, v: 1, t: 2},
        {x: 5, v: 7, t: null},
        {x: 10, v: 3, t: 6},
      ],
      xKey: 'x',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t', {label: 'Trend'})],
    });
    const badge = within(plot as HTMLElement)
      .getByText('Trend')
      .closest('g')!;
    const [, bx] =
      /translate\(([-\d.]+),/.exec(badge.getAttribute('transform') ?? '') ?? [];
    const badgeW = Number(badge.querySelector('rect')!.getAttribute('width'));
    expect(Number(bx) + badgeW).toBeLessThanOrEqual(px(10));
    expect(Number(bx) + badgeW).toBeGreaterThanOrEqual(px(10) - 2);
  });

  it('draws no badge for a line with one finite point', () => {
    const {plot} = renderChart({
      data: [
        {x: 0, v: 1, t: null},
        {x: 5, v: 7, t: 4},
        {x: 10, v: 3, t: null},
      ],
      xKey: 'x',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t', {label: 'Trend'})],
    });
    expect(within(plot as HTMLElement).queryByText('Trend')).toBeNull();
  });

  it('draws no badge when the stroke width is 0', () => {
    const {plot} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      yDomain: [0, 10],
      series: [line('v'), trendLine('t', {label: 'Trend', strokeWidth: 0})],
    });
    expect(within(plot as HTMLElement).queryByText('Trend')).toBeNull();
  });

  it('draws no badge when the plot is too narrow for it', () => {
    const {container} = render(
      <Chart
        data={NUMERIC}
        xKey="x"
        yDomain={[0, 10]}
        series={[line('v'), trendLine('t', {label: 'A long trend label'})]}
      />,
    );
    // A 100px chart leaves a 28px plot, narrower than the badge.
    reportWidth(100);
    const plot = container.querySelector('g[clip-path]') as HTMLElement;
    expect(trendPath(plot)).not.toBeNull();
    expect(within(plot).queryByText('A long trend label')).toBeNull();
  });

  it('keeps the badge only when the plot is at least 4px wider than it', () => {
    // "Trend" is 5 characters: an estimated 5 x 6.5 + 12 = 44.5px badge, which
    // needs a 2px inset on each side, so a 48.5px plot. The plot is the chart
    // width minus the 48px left and 24px right margins.
    const badgeIn = (chartWidth: number) => {
      const {container, unmount} = render(
        <Chart
          data={NUMERIC}
          xKey="x"
          yDomain={[0, 10]}
          series={[line('v'), trendLine('t', {label: 'Trend'})]}
        />,
      );
      reportWidth(chartWidth);
      const plot = container.querySelector('g[clip-path]') as HTMLElement;
      const rect = within(plot)
        .queryByText('Trend')
        ?.closest('g')
        ?.querySelector('rect');
      unmount();
      return rect?.getAttribute('width') ?? null;
    };
    expect(badgeIn(120.5)).toBe('44.5');
    expect(badgeIn(120)).toBeNull();
  });

  it('keeps the badge in a plot exactly as tall as it, with no vertical inset', () => {
    // The badge is 14px tall. The plot is the chart height minus the 24px top
    // and 32px bottom margins, so a 70px chart gives a 14px plot.
    const badgeTopIn = (chartHeight: number) => {
      const {container, unmount} = render(
        <Chart
          data={NUMERIC}
          xKey="x"
          height={chartHeight}
          yDomain={[0, 10]}
          series={[line('v'), trendLine('t', {label: 'Trend'})]}
        />,
      );
      reportWidth(600);
      const plot = container.querySelector('g[clip-path]') as HTMLElement;
      const badge = within(plot).queryByText('Trend')?.closest('g');
      const top = badge
        ? /translate\([-\d.]+,([-\d.]+)\)/.exec(
            badge.getAttribute('transform') ?? '',
          )?.[1]
        : undefined;
      unmount();
      return top == null ? null : Number(top);
    };
    expect(badgeTopIn(70)).toBe(0);
    expect(badgeTopIn(69)).toBeNull();
  });

  it('draws no badge without a label', () => {
    const {plot} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      series: [dot('v'), trendLine('t')],
    });
    expect(plot.querySelector('rect[rx="3"]')).toBeNull();
  });
});

describe('trendLine y domain', () => {
  it('contributes its finite values to the automatic y domain', () => {
    const data = NUMERIC.map(d => ({...d, t: d.x * 4}));
    render(
      <Chart
        data={data}
        xKey="x"
        series={[dot('v'), trendLine('t')]}
        axes={<ChartAxis position="left" />}
      />,
    );
    reportWidth(600);
    const labels = Array.from(
      screen.getByRole('group', {name: 'left axis'}).querySelectorAll('text'),
      el => Number(el.textContent),
    );
    // The dots alone stop at 7; the trend reaches 40.
    expect(Math.max(...labels)).toBeGreaterThanOrEqual(40);
  });
});

describe('trendLine is not a data series', () => {
  it('takes no derived legend item', () => {
    renderChart({
      data: NUMERIC,
      xKey: 'x',
      series: [dot('v', {label: 'Load'}), trendLine('t', {label: 'Trend'})],
      legend: true,
    });
    const legendList = screen.getByRole('list', {name: /legend/i});
    expect(within(legendList).getByText('Load')).toBeInTheDocument();
    expect(within(legendList).queryByText('Trend')).toBeNull();
  });

  it('takes no palette slot', () => {
    const colorOf = (series: SeriesDef[]) => {
      const {plot, unmount} = renderChart({data: NUMERIC, xKey: 'x', series});
      const stroke = plot
        .querySelector('path:not([stroke-dasharray])')!
        .getAttribute('stroke');
      unmount();
      return stroke;
    };
    expect(colorOf([trendLine('t'), line('v')])).toBe(colorOf([line('v')]));
  });

  it('adds no data-table column', () => {
    renderChart({
      data: NUMERIC,
      xKey: 'x',
      series: [dot('v'), trendLine('t')],
    });
    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map(el => el.textContent),
    ).toEqual(['x', 'v']);
  });

  it('leaves the chart description to the subtitle', () => {
    const subtitle = 'Load time rises about 88 ms per 100 KB.';
    const {container} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      subtitle,
      series: [dot('v', {label: 'Load'}), trendLine('t', {label: 'Trend'})],
    });
    const svg = container.querySelector('svg[role="img"]')!;
    const descId = svg.getAttribute('aria-describedby')!;
    expect(container.querySelector(`[id="${descId}"]`)!.textContent).toBe(
      subtitle,
    );
  });

  it('stays out of the default accessible name', () => {
    const {container} = renderChart({
      data: NUMERIC,
      xKey: 'x',
      series: [dot('v', {label: 'Load'}), trendLine('t', {label: 'Trend'})],
    });
    const name = container
      .querySelector('svg[role="img"]')!
      .getAttribute('aria-label');
    expect(name).toContain('Load');
    expect(name).not.toContain('Trend');
  });

  it('gives the pointer no candidate points', () => {
    const xScale = scaleLinear().domain([0, 10]).range([0, PLOT_W]);
    const yScale = scaleLinear().domain([0, 10]).range([PLOT_H, 0]);
    expect(
      trendLine('t').resolve({
        data: NUMERIC,
        xKey: 'x',
        xScale,
        yScale,
        width: PLOT_W,
        height: PLOT_H,
      }),
    ).toEqual([]);
  });

  it('adds no tooltip row, row label or hover dot', () => {
    const xScale = scaleLinear().domain([0, 10]).range([0, PLOT_W]);
    const yScale = scaleLinear().domain([0, 10]).range([PLOT_H, 0]);
    const points: ResolvedPoint[] = NUMERIC.map((d, dataIndex) => ({
      px: xScale(d.x),
      py: yScale(d.v),
      py0: PLOT_H,
      dataIndex,
    }));
    const handlers = new Set<(e: ChartPointerEvent) => void>();
    const ctx: ChartContext = {
      width: PLOT_W,
      height: PLOT_H,
      margin: {top: 24, right: 24, bottom: 32, left: 48},
      data: NUMERIC,
      xKey: 'x',
      xScale,
      yScale,
      resolved: new Map([
        ['0:v', points],
        ['1:t', points.map(p => ({...p, py: p.py - 50}))],
      ]),
      onPointer: handler => {
        handlers.add(handler);
        return () => {
          handlers.delete(handler);
        };
      },
      svgRef: {current: null},
    };
    const series = [
      {...dot('v', {label: 'Load'}), _uid: '0:v'},
      {...trendLine('t', {label: 'Trend'}), _uid: '1:t'},
    ];
    render(
      <ChartProvider value={ctx}>
        <ChartValueTextContext.Provider
          value={{noDataText: 'No data', locale: 'en', calendar: 'gregory'}}>
          <svg ref={ctx.svgRef}>
            <g>
              <ChartTooltip series={series} />
            </g>
          </svg>
        </ChartValueTextContext.Provider>
      </ChartProvider>,
    );
    act(() => {
      for (const handler of handlers) {
        handler({
          x: points[1].px,
          y: points[1].py,
          nearest: {...points[1], seriesKey: 'v'},
          active: false,
        });
      }
    });
    const card = document.querySelector('[role="tooltip"]') as HTMLElement;
    const leaves = Array.from(card.querySelectorAll('*'))
      .filter(el => el.children.length === 0 && el.textContent)
      .map(el => el.textContent);
    // The heading and the one bare dot value: no "Trend" row and no labels.
    expect(leaves).toEqual(['5', '7']);
    // One hover dot, on the dot series' point, not on the trend's.
    const hoverDots = document.querySelectorAll('svg circle[r="4"]');
    expect(hoverDots).toHaveLength(1);
    expect(Number(hoverDots[0].getAttribute('cx'))).toBeCloseTo(points[1].px);
    expect(Number(hoverDots[0].getAttribute('cy'))).toBeCloseTo(points[1].py);
    expect(hasMultiplePrimarySeries(series)).toBe(false);
    expect(shouldRenderHoverDot('trendLine')).toBe(false);
  });
});

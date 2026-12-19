// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartGrid.test.tsx
 * @input Chart, ChartAxis, ChartGrid, bar, and referenceLine
 * @output Regression coverage for zero guides, guide placement, and density
 * @position Colocated test for ChartGrid.tsx
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act} from '@testing-library/react';
import {Chart} from './Chart';
import {ChartAxis} from './ChartAxis';
import {ChartGrid} from './ChartGrid';
import {bar} from './marks/bar';
import {referenceLine} from './marks/referenceLine';

const DATA = [
  {month: 'Jan', sales: 4},
  {month: 'Feb', sales: 10},
  {month: 'Mar', sales: 2},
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

function renderGrid(grid: React.ReactNode) {
  const utils = render(
    <Chart data={DATA} xKey="month" series={[bar('sales')]} grid={grid} />,
  );
  reportWidth(600);
  // Marks render paths and the event layer is a rect, so every <line> in the
  // svg belongs to the grid (no axes are mounted in these tests).
  const lines = Array.from(utils.container.querySelectorAll('svg line'));
  return {...utils, lines};
}

describe('ChartGrid', () => {
  it('draws every horizontal y tick, including zero without an axis line', () => {
    const {lines} = renderGrid(<ChartGrid />);
    expect(lines).toHaveLength(6);
    expect(lines[0]).toHaveAttribute('y1', '244');
    for (const line of lines) {
      expect(line).toHaveAttribute('x1', '0');
      expect(line).toHaveAttribute('x2', '528');
      expect(line.getAttribute('y1')).toBe(line.getAttribute('y2'));
    }
  });

  it('uses the same 1px stroke for a mixed-sign zero guide and a wrapped bottom axis', () => {
    const example = (showAxisLine: boolean) => (
      <Chart
        data={[
          {month: 'Jan', sales: -10},
          {month: 'Feb', sales: 10},
        ]}
        xKey="month"
        yDomain={[-10, 10]}
        series={[bar('sales')]}
        grid={<ChartGrid />}
        axes={
          <g>
            <ChartAxis position="bottom" showAxisLine={showAxisLine} />
          </g>
        }
      />
    );
    const {container, rerender} = render(example(false));
    reportWidth(600);
    const gridZero = container.querySelector('line[y1="122"][y2="122"]')!;
    const otherGuide = container.querySelector('line[y1="244"][y2="244"]')!;
    const zeroStroke = getComputedStyle(gridZero).stroke;
    expect(zeroStroke).toBeTruthy();
    expect(zeroStroke).not.toBe(getComputedStyle(otherGuide).stroke);
    expect(getComputedStyle(gridZero).display).toBe('inline');
    expect(
      container.querySelector('[data-astryx-chart-zero-baseline]'),
    ).toBeNull();

    rerender(example(true));
    const axis = container.querySelector('[data-astryx-chart-zero-baseline]')!;
    expect(axis).toHaveAttribute('y1', '-122');
    expect(getComputedStyle(axis).stroke).toBe(zeroStroke);
    expect(Number.parseFloat(getComputedStyle(axis).strokeWidth)).toBe(1);
    expect(getComputedStyle(gridZero).display).toBe('none');
    expect(getComputedStyle(otherGuide).display).not.toBe('none');
  });

  it('does not emphasize zero when only a reference line crosses into the other sign', () => {
    const {container} = render(
      <Chart
        data={DATA}
        xKey="month"
        series={[bar('sales'), referenceLine({y: -10})]}
        grid={<ChartGrid />}
      />,
    );
    reportWidth(600);
    const zero = container.querySelector('line[y1="122"][y2="122"]')!;
    const otherGuide = container.querySelector('line[y1="244"][y2="244"]')!;
    const stroke = getComputedStyle(otherGuide).stroke;
    expect(stroke).toBeTruthy();
    expect(getComputedStyle(zero).stroke).toBe(stroke);
  });

  it('does not draw a zero guide when the explicit domain excludes it', () => {
    const {container} = render(
      <Chart
        data={[
          {month: 'Jan', sales: -10},
          {month: 'Feb', sales: 10},
        ]}
        xKey="month"
        yDomain={[2, 12]}
        series={[bar('sales')]}
        grid={<ChartGrid />}
        axes={<ChartAxis position="bottom" />}
      />,
    );
    reportWidth(600);
    expect(
      container.querySelector('[data-astryx-chart-zero-baseline]'),
    ).toBeNull();
    const lines = [...container.querySelectorAll('svg line')];
    expect(lines).toHaveLength(7);
    expect(lines.every(line => Number(line.getAttribute('y1')) <= 244)).toBe(
      true,
    );
  });

  it('draws a vertical line at each band center when vertical is enabled', () => {
    const {lines} = renderGrid(<ChartGrid horizontal={false} vertical />);
    expect(lines).toHaveLength(3); // one per category
    for (const l of lines) {
      expect(l.getAttribute('x1')).toBe(l.getAttribute('x2')); // vertical
      expect(l.getAttribute('y1')).toBe('0');
      expect(l.getAttribute('y2')).toBe('244'); // full plot height
    }
    // Band centers are strictly increasing across categories.
    const xs = lines.map(l => Number(l.getAttribute('x1')));
    expect(xs[0]).toBeLessThan(xs[1]);
    expect(xs[1]).toBeLessThan(xs[2]);
  });

  it('combines horizontal and vertical lines when both are enabled', () => {
    const {lines} = renderGrid(<ChartGrid horizontal vertical />);
    expect(lines).toHaveLength(9); // 6 horizontal + 3 vertical
  });

  it('uses zero to request no continuous grid lines', () => {
    const {lines} = renderGrid(<ChartGrid tickCount={0} />);
    expect(lines).toHaveLength(0);
  });

  it('falls back to the default density for a non-finite tick count', () => {
    const {lines} = renderGrid(
      <ChartGrid tickCount={Number.POSITIVE_INFINITY} />,
    );
    expect(lines).toHaveLength(6);
  });

  it('caps a huge continuous tick request without throwing', () => {
    const {lines} = renderGrid(<ChartGrid tickCount={1e9} />);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThanOrEqual(1001);
  });

  it('places vertical lines at d3 tick values on a linear x scale', () => {
    const numeric = [
      {month: 0, sales: 1},
      {month: 5, sales: 7},
      {month: 10, sales: 3},
    ];
    const utils = render(
      <Chart
        data={numeric}
        xKey="month"
        series={[bar('sales')]}
        grid={<ChartGrid horizontal={false} vertical />}
      />,
    );
    reportWidth(600);
    const lines = Array.from(utils.container.querySelectorAll('svg line'));
    // Linear domain [0, 10] → ticks 0,2,4,6,8,10 → 6 evenly spaced lines.
    expect(lines).toHaveLength(6);
    const xs = lines.map(l => Number(l.getAttribute('x1')));
    expect(xs[0]).toBe(0);
    expect(xs[5]).toBe(528);
    expect(xs[1] - xs[0]).toBeCloseTo(528 / 5);
  });
});

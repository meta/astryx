// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/referenceLine.test.tsx
 * @input Uses vitest, @testing-library/react, Chart, referenceLine, line
 * @output Geometry tests for the vertical reference: the x range between `x`
 *   and `x2` and category values, on numeric and categorical x axes. Expected
 *   pixels are worked out by hand from literal scales, not read from d3.
 * @position Colocated test for marks/referenceLine.tsx
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act} from '@testing-library/react';
import {warnOnce} from '@astryxdesign/core/utils';
import type * as CoreUtils from '@astryxdesign/core/utils';
import {Chart} from '../Chart';
import {line} from './line';
import {referenceLine} from './referenceLine';
import {isUtilityMarkType, type SeriesDef} from '../types';

// warnOnce keeps its keys for the life of the module, so the tests read the
// calls instead of the console.
vi.mock('@astryxdesign/core/utils', async importOriginal => ({
  ...(await importOriginal<typeof CoreUtils>()),
  warnOnce: vi.fn(),
}));

// The chart reports a 592px root. Default margins (left 48, right 24, top 24,
// bottom 32) leave a 520 × 244 plot.
const ROOT_WIDTH = 592;
const PLOT_W = 520;
const PLOT_H = 244;

// Five categories on a band axis with padding 0.2 (inner and outer):
// step = 520 / (5 - 0.2 + 2 × 0.2) = 100, band = 80, first band at 20.
// Band i spans [20 + 100i, 100 + 100i], center 60 + 100i, and its step
// (band plus half the gap on each side) spans [10 + 100i, 110 + 100i].
const DAYS = [
  {day: 'Mon', v: 4},
  {day: 'Tue', v: 7},
  {day: 'Wed', v: 2},
  {day: 'Thu', v: 5},
  {day: 'Fri', v: 3},
];

// A numeric axis pinned to [0, 10] over 520px: px = 52 × x.
const NUMERIC = Array.from({length: 11}, (_, x) => ({x, v: (x * 3) % 7}));

let resizeCallback: ResizeObserverCallback | undefined;

beforeEach(() => {
  resizeCallback = undefined;
  vi.mocked(warnOnce).mockClear();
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

function renderPlot(
  series: SeriesDef[],
  props: Partial<React.ComponentProps<typeof Chart>> = {},
  rootWidth = ROOT_WIDTH,
) {
  const utils = render(
    <Chart data={DAYS} xKey="day" series={series} {...props} />,
  );
  act(() => {
    resizeCallback?.(
      [{contentRect: {width: rootWidth}} as unknown as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  });
  const plot = utils.container.querySelector('g[clip-path]')!;
  return {...utils, plot};
}

const renderNumeric = (
  series: SeriesDef[],
  props: Partial<React.ComponentProps<typeof Chart>> = {},
  rootWidth = ROOT_WIDTH,
) =>
  renderPlot(
    series,
    {data: NUMERIC, xKey: 'x', xDomain: [0, 10], ...props},
    rootWidth,
  );

/** The range fill: the only rect that carries an `opacity` attribute. */
const fillOf = (plot: Element) => plot.querySelector('rect[opacity]');
const dashedLines = (plot: Element) =>
  Array.from(plot.querySelectorAll('line[stroke-dasharray]'));
/** Asserts the label badge's top-left corner, from its translate(). */
function expectBadgeAt(plot: Element, x: number, y: number) {
  const g = plot.querySelector('rect[rx="3"]')?.parentElement;
  const m = g?.getAttribute('transform')?.match(/translate\(([^,]+),([^)]+)\)/);
  expect(m).not.toBeNull();
  expect(Number(m![1])).toBeCloseTo(x, 6);
  expect(Number(m![2])).toBeCloseTo(y, 6);
}

function expectFill(plot: Element, x: number, width: number) {
  const fill = fillOf(plot);
  expect(fill).not.toBeNull();
  expect(Number(fill!.getAttribute('x'))).toBeCloseTo(x, 6);
  expect(Number(fill!.getAttribute('width'))).toBeCloseTo(width, 6);
  expect(fill).toHaveAttribute('y', '0');
  expect(fill).toHaveAttribute('height', String(PLOT_H));
}

function expectVerticalLinesAt(plot: Element, xs: number[]) {
  const lines = dashedLines(plot);
  expect(lines).toHaveLength(xs.length);
  lines.forEach((el, i) => {
    expect(Number(el.getAttribute('x1'))).toBeCloseTo(xs[i], 6);
    expect(el.getAttribute('x2')).toBe(el.getAttribute('x1'));
    expect(el).toHaveAttribute('y1', '0');
    expect(el).toHaveAttribute('y2', String(PLOT_H));
  });
}

function expectNothingDrawn(plot: Element) {
  expect(fillOf(plot)).toBeNull();
  expect(dashedLines(plot)).toHaveLength(0);
  expect(plot.querySelector('rect[rx="3"]')).toBeNull();
}

describe('referenceLine x range on a categorical axis', () => {
  it('covers whole categories from the first step start to the last step end', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Tue', x2: 'Thu', color: 'red'}),
    ]);
    // Tue step starts at 110; Thu step ends at 410.
    expectFill(plot, 110, 300);
    expect(fillOf(plot)).toHaveAttribute('fill', 'red');
    expect(fillOf(plot)).toHaveAttribute('opacity', '0.1');
    expectVerticalLinesAt(plot, [110, 410]);
  });

  it('gives the same range when x2 comes before x', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Thu', x2: 'Tue'}),
    ]);
    expectFill(plot, 110, 300);
    expectVerticalLinesAt(plot, [110, 410]);
  });

  it('covers one whole category when x and x2 name it', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', x2: 'Wed', bandOpacity: 0.2}),
    ]);
    expectFill(plot, 210, 100);
    expect(fillOf(plot)).toHaveAttribute('opacity', '0.2');
  });

  it('uses the band as the step on an axis with no gap between bands', () => {
    // A series with a categorical y key makes Chart drop the x band padding:
    // step = band = 520 / 5 = 104, band i spans [104i, 104i + 104].
    const rows: SeriesDef = {
      type: 'rows',
      key: 'rows',
      dataKeys: [],
      layout: {yBandKey: 'day'},
      resolve: () => [],
      render: () => null,
    };
    const {plot} = renderPlot([rows, referenceLine({x: 'Tue', x2: 'Thu'})]);
    expectFill(plot, 104, 312);
  });

  it('draws a single category x at the center of its band', () => {
    const {plot} = renderPlot([line('v'), referenceLine({x: 'Wed'})]);
    expect(fillOf(plot)).toBeNull();
    expectVerticalLinesAt(plot, [260]);
  });

  it('ignores an x2 that names no category and draws the line at x', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', x2: 'Sun'}),
    ]);
    expect(fillOf(plot)).toBeNull();
    expectVerticalLinesAt(plot, [260]);
  });

  it('draws nothing for an unknown category or a number', () => {
    for (const options of [
      {x: 'Sun'},
      {x: 'Sun', x2: 'Tue'},
      {x: 2},
      {x: 1, x2: 3},
    ]) {
      const {plot, unmount} = renderPlot([line('v'), referenceLine(options)]);
      expectNothingDrawn(plot);
      unmount();
    }
  });
});

describe('referenceLine on a categorical axis of numeric strings', () => {
  // Numeric strings still make a band axis: five bands as above.
  const WEEKS = DAYS.map((row, i) => ({week: String(i + 1), v: row.v}));
  const renderWeeks = (series: SeriesDef[]) =>
    renderPlot(series, {data: WEEKS, xKey: 'week'});

  it('places the category string and not the number', () => {
    const named = renderWeeks([line('v'), referenceLine({x: '3'})]);
    expectVerticalLinesAt(named.plot, [260]);
    named.unmount();

    const numeric = renderWeeks([line('v'), referenceLine({x: 3, x2: 4})]);
    expectNothingDrawn(numeric.plot);
  });
});

describe('referenceLine x range on a numeric axis', () => {
  it('fills from the smaller scale position to the larger one', () => {
    for (const [x, x2] of [
      [2, 5],
      [5, 2],
    ]) {
      const {plot, unmount} = renderNumeric([
        line('v'),
        referenceLine({x, x2}),
      ]);
      // 52 × 2 = 104 to 52 × 5 = 260.
      expectFill(plot, 104, 156);
      expectVerticalLinesAt(plot, [104, 260]);
      unmount();
    }
  });

  it('clips the fill to the plot and draws no edge for an end outside it', () => {
    const {plot} = renderNumeric([line('v'), referenceLine({x: -5, x2: 3})]);
    // -5 maps to -260, outside the plot; 3 maps to 156.
    expectFill(plot, 0, 156);
    expectVerticalLinesAt(plot, [156]);
  });

  it('draws nothing, and no label, for a range entirely outside the plot', () => {
    const {plot} = renderNumeric([
      line('v'),
      referenceLine({x: 12, x2: 20, label: 'Later'}),
    ]);
    expectNothingDrawn(plot);
  });

  it('ignores a non-finite x2 and draws the line at x', () => {
    const {plot} = renderNumeric([line('v'), referenceLine({x: 5, x2: NaN})]);
    expect(fillOf(plot)).toBeNull();
    expectVerticalLinesAt(plot, [260]);
  });

  it('draws nothing for a string or a non-finite x', () => {
    for (const options of [
      {x: '5'},
      {x: 'Wed', x2: 4},
      {x: NaN, x2: 4},
      {x: Infinity},
    ]) {
      const {plot, unmount} = renderNumeric([
        line('v'),
        referenceLine(options),
      ]);
      expectNothingDrawn(plot);
      unmount();
    }
  });
});

describe('referenceLine x range label', () => {
  // 'Maint' is 5 glyphs: 5 × 6.5 + 12 = 44.5px wide, 14px tall.
  const HALF_BADGE = 44.5 / 2;

  it('centers the badge on the range at the top of the plot by default', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Tue', x2: 'Thu', label: 'Maint'}),
    ]);
    // Range 110..410, center 260; top inset 4.
    expectBadgeAt(plot, 260 - HALF_BADGE, 4);
  });

  it('puts the badge at the bottom of the plot for start', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({
        x: 'Tue',
        x2: 'Thu',
        label: 'Maint',
        labelPosition: 'start',
      }),
    ]);
    // 244 - 14 - 4 = 226.
    expectBadgeAt(plot, 260 - HALF_BADGE, 226);
  });

  it('centers the badge on a single category line', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', label: 'Maint'}),
    ]);
    expectBadgeAt(plot, 260 - HALF_BADGE, 4);
  });

  it('centers the badge on the part of the range inside the plot', () => {
    const {plot} = renderNumeric([
      line('v'),
      referenceLine({x: -5, x2: 3, label: 'Maint'}),
    ]);
    // Visible part 0..156, center 78.
    expectBadgeAt(plot, 78 - HALF_BADGE, 4);
  });
});

describe('referenceLine x range edge cases', () => {
  it('draws one line for equal numeric ends', () => {
    const {plot} = renderNumeric([line('v'), referenceLine({x: 5, x2: 5})]);
    expect(fillOf(plot)).toBeNull();
    expectVerticalLinesAt(plot, [260]);
  });

  it('draws nothing for a range that only touches the plot edge', () => {
    for (const [x, x2] of [
      [-5, 0],
      [10, 14],
    ]) {
      const {plot, unmount} = renderNumeric([
        line('v'),
        referenceLine({x, x2, label: 'Edge'}),
      ]);
      expectNothingDrawn(plot);
      unmount();
    }
  });

  it('warns in development when a supplied x2 has no position', () => {
    const cases: [typeof renderPlot, {x: string | number; x2: unknown}][] = [
      [renderPlot, {x: 'Wed', x2: 'Sun'}],
      [renderPlot, {x: 'Wed', x2: 3}],
      [renderNumeric, {x: 5, x2: NaN}],
      [renderNumeric, {x: 5, x2: 'Wed'}],
    ];
    for (const [renderChart, options] of cases) {
      vi.mocked(warnOnce).mockClear();
      renderChart([line('v'), referenceLine(options as never)]).unmount();
      expect(warnOnce).toHaveBeenCalledWith(
        'charts/referenceLine/x2-without-position',
        'referenceLine',
        expect.stringContaining('x2 has no position'),
        options.x2,
      );
    }
  });

  it('treats a null x2 as absent and does not warn for an invalid x', () => {
    const nullX2 = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', x2: null} as never),
    ]);
    expectVerticalLinesAt(nullX2.plot, [260]);
    nullX2.unmount();
    const invalidX = renderPlot([
      line('v'),
      referenceLine({x: 'Sun', x2: 'Zzz'}),
    ]);
    expectNothingDrawn(invalidX.plot);
    invalidX.unmount();
    expect(warnOnce).not.toHaveBeenCalled();
  });

  it('does not warn for an absent x2 or for two valid ends', () => {
    renderPlot([line('v'), referenceLine({x: 'Wed'})]).unmount();
    renderPlot([line('v'), referenceLine({x: 'Tue', x2: 'Thu'})]).unmount();
    renderNumeric([line('v'), referenceLine({x: 5, x2: 5})]).unmount();
    expect(warnOnce).not.toHaveBeenCalled();
  });
});

describe('referenceLine x range badge fit', () => {
  // 'Maint' needs 44.5px plus a 2px inset on each side: a 48.5px plot.
  const range = referenceLine.bind(null, {x: 0, x2: 10, label: 'Maint'});

  it('draws the badge in a plot exactly as wide as badge and insets', () => {
    // Root 120.5 - margins 72 = plot 48.5; centered at 2, which is the inset.
    const {plot} = renderNumeric([line('v'), range()], {}, 120.5);
    expectBadgeAt(plot, 2, 4);
  });

  it('draws no badge in a plot narrower than badge and insets', () => {
    const {plot} = renderNumeric([line('v'), range()], {}, 120);
    expect(plot.querySelector('rect[rx="3"]')).toBeNull();
    expectFill(plot, 0, 48);
  });

  it('draws the badge in a plot exactly as tall as the badge', () => {
    // Height 70 - margins 56 = plot 14; the badge top clamps to 0.
    const {plot} = renderNumeric([line('v'), range()], {height: 70});
    expectBadgeAt(plot, 260 - 44.5 / 2, 0);
  });

  it('draws no badge in a plot shorter than the badge', () => {
    const {plot} = renderNumeric([line('v'), range()], {height: 69});
    expect(plot.querySelector('rect[rx="3"]')).toBeNull();
    expect(fillOf(plot)).not.toBeNull();
  });

  it('clamps the badge into the bottom right corner', () => {
    // Visible part 509.6..520; centered x 492.55 clamps to 520 - 44.5 - 2.
    const {plot} = renderNumeric([
      line('v'),
      referenceLine({x: 9.8, x2: 12, label: 'Maint', labelPosition: 'start'}),
    ]);
    expectBadgeAt(plot, 473.5, 226);
  });
});

describe('referenceLine x range and the rest of the chart', () => {
  it('leaves the x domain, the legend and the data table unchanged', () => {
    const auto = (series: SeriesDef[]) =>
      renderPlot(series, {data: NUMERIC, xKey: 'x', legend: true});
    const base = auto([line('v', {label: 'Value'})]);
    const basePath = base.plot.querySelector('path')!.getAttribute('d');
    const baseHeaders = Array.from(
      base.container.querySelectorAll('th[scope="col"]'),
      th => th.textContent,
    );
    const baseLegend = base.container.textContent;
    base.unmount();

    // A range past the data's x extent (0..10) must not widen the axis.
    const withRange = auto([
      line('v', {label: 'Value'}),
      referenceLine({x: 8, x2: 40}),
    ]);
    expect(withRange.plot.querySelector('path')!.getAttribute('d')).toBe(
      basePath,
    );
    expect(
      Array.from(
        withRange.container.querySelectorAll('th[scope="col"]'),
        th => th.textContent,
      ),
    ).toEqual(baseHeaders);
    expect(withRange.container.textContent).toBe(baseLegend);
  });
});

describe('referenceLine x range and the data surfaces', () => {
  it('resolves no points and is a utility mark', () => {
    const def = referenceLine({x: 'Tue', x2: 'Thu'});
    expect(def.dataKeys).toEqual([]);
    expect(isUtilityMarkType(def.type)).toBe(true);
    expect(def.resolve({} as never)).toEqual([]);
  });

  it('keeps the subtitle as the chart image description', () => {
    const {container} = renderPlot(
      [line('v'), referenceLine({x: 'Tue', x2: 'Thu', label: 'Maint'})],
      {title: 'Visits', subtitle: 'Shaded: maintenance, Tue to Thu'},
    );
    const svg = container.querySelector('svg[role="img"]')!;
    const descId = svg.getAttribute('aria-describedby')!;
    expect(container.querySelector(`[id="${descId}"]`)?.textContent).toBe(
      'Shaded: maintenance, Tue to Thu',
    );
  });
});

describe('ReferenceLineOptions shapes', () => {
  it('rejects a reference on both axes and x2 without x', () => {
    const typeOnly = () => {
      // @ts-expect-error x with y
      referenceLine({x: 1, y: 2});
      // @ts-expect-error x2 with y2
      referenceLine({y: 1, y2: 2, x2: 3});
      // @ts-expect-error x2 without x
      referenceLine({x2: 3});
      referenceLine({x: 'Mon', x2: 'Wed'});
      referenceLine({x: 1, x2: 2});
      referenceLine({y: 1, y2: 2});
    };
    expect(typeOnly).toBeTypeOf('function');
  });

  it('ignores a y2 without y when a caller bypasses the type', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', y2: 5} as never),
    ]);
    expect(fillOf(plot)).toBeNull();
    expectVerticalLinesAt(plot, [260]);
  });

  it('draws the horizontal reference when a caller bypasses the type', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', x2: 'Thu', y: 5} as never),
    ]);
    expect(fillOf(plot)).toBeNull();
    const [only] = dashedLines(plot);
    expect(dashedLines(plot)).toHaveLength(1);
    expect(only).toHaveAttribute('x1', '0');
    expect(only).toHaveAttribute('x2', String(PLOT_W));
  });
});

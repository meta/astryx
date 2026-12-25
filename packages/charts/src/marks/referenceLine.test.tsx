// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/referenceLine.test.tsx
 * @input Uses vitest, @testing-library/react, Chart, referenceLine, line
 * @output Geometry tests for the vertical reference: the x range between `x`
 *   and `x2` and category values, on numeric and categorical x axes. Expected
 *   pixels are worked out by hand from literal scales, not read from d3.
 * @position Colocated test for marks/referenceLine.tsx
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  onTestFinished,
} from 'vitest';
import {render, act} from '@testing-library/react';
import {warnOnce} from '@astryxdesign/core/utils';
import type * as CoreUtils from '@astryxdesign/core/utils';
import {Chart} from '../Chart';
import {bar} from './bar';
import {dot} from './dot';
import {dotGL} from './dotGL';
import {area} from './area';
import {line} from './line';
import {referenceLine} from './referenceLine';
import {trendLine} from './trendLine';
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
/** The annotation label's text; reference labels are the plot's only text. */
const labelTextOf = (plot: Element) => plot.querySelector('text');
/** Asserts the annotation label box's top-left corner, from its translate(). */
function expectLabelAt(plot: Element, x: number, y: number) {
  const g = labelTextOf(plot)?.parentElement;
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
  expect(labelTextOf(plot)).toBeNull();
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
  // 'Maint' is 5 glyphs: 5 × 0.6 × 12px = 36px wide; its line box is 20px.
  const HALF_LABEL = 36 / 2;

  it('centers the label on the range at the top of the plot by default', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Tue', x2: 'Thu', label: 'Maint'}),
    ]);
    // Range 110..410, center 260; the box's top is the plot's top.
    expectLabelAt(plot, 260 - HALF_LABEL, 0);
  });

  it('puts the label at the bottom of the plot for start', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({
        x: 'Tue',
        x2: 'Thu',
        label: 'Maint',
        labelPosition: 'start',
      }),
    ]);
    // 244 - 20 = 224.
    expectLabelAt(plot, 260 - HALF_LABEL, 224);
  });

  it('centers the label on a single category line', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', label: 'Maint'}),
    ]);
    expectLabelAt(plot, 260 - HALF_LABEL, 0);
  });

  it('centers the label on the part of the range inside the plot', () => {
    const {plot} = renderNumeric([
      line('v'),
      referenceLine({x: -5, x2: 3, label: 'Maint'}),
    ]);
    // Visible part 0..156, center 78.
    expectLabelAt(plot, 78 - HALF_LABEL, 0);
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

describe('referenceLine x range label fit', () => {
  // 'Maint' needs 36px plus a 2px inset on each side: a 40px plot.
  const range = referenceLine.bind(null, {x: 0, x2: 10, label: 'Maint'});

  it('draws the label in a plot exactly as wide as the label and insets', () => {
    // Root 112 - margins 72 = plot 40; centered at 2, which is the inset.
    const {plot} = renderNumeric([line('v'), range()], {}, 112);
    expectLabelAt(plot, 2, 0);
  });

  it('draws no label in a plot narrower than the label and insets', () => {
    const {plot} = renderNumeric([line('v'), range()], {}, 111.5);
    expect(labelTextOf(plot)).toBeNull();
    expectFill(plot, 0, 39.5);
  });

  it('draws the label in a plot exactly as tall as its line box', () => {
    // Height 76 - margins 56 = plot 20; the box's top is 0.
    const {plot} = renderNumeric([line('v'), range()], {height: 76});
    expectLabelAt(plot, 260 - 36 / 2, 0);
  });

  it('draws no label in a plot shorter than its line box', () => {
    const {plot} = renderNumeric([line('v'), range()], {height: 75});
    expect(labelTextOf(plot)).toBeNull();
    expect(fillOf(plot)).not.toBeNull();
  });

  it('clamps the label into the bottom right corner', () => {
    // Visible part 509.6..520; centered x 496.8 clamps to 520 - 36 - 2.
    const {plot} = renderNumeric([
      line('v'),
      referenceLine({x: 9.8, x2: 12, label: 'Maint', labelPosition: 'start'}),
    ]);
    expectLabelAt(plot, 482, 224);
  });
});

describe('referenceLine x range and the rest of the chart', () => {
  it('adds no legend item or data-table column', () => {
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

    // References inside the data's extent leave every axis range as it is.
    const withRefs = auto([
      line('v', {label: 'Value'}),
      referenceLine({x: 2, x2: 4}),
      referenceLine({y: 3}),
    ]);
    expect(withRefs.plot.querySelector('path')!.getAttribute('d')).toBe(
      basePath,
    );
    expect(
      Array.from(
        withRefs.container.querySelectorAll('th[scope="col"]'),
        th => th.textContent,
      ),
    ).toEqual(baseHeaders);
    expect(withRefs.container.textContent).toBe(baseLegend);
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

/** The one horizontal dashed line, or every one, by its y. */
const horizontalYs = (plot: Element) =>
  dashedLines(plot)
    .filter(el => el.getAttribute('y1') === el.getAttribute('y2'))
    .map(el => Number(el.getAttribute('y1')));

/** The first path's `d`: the data line, which follows the y and x ranges. */
const dataPath = (plot: Element) =>
  plot.querySelector('path')!.getAttribute('d');

// NUMERIC's values span 0..6 on x 0..10. With no reference, a line chart pads
// 0..6 by 8% to -0.48..6.48, and nice() rounds that to -0.5..6.5.
const renderAuto = (series: SeriesDef[], data = NUMERIC) =>
  renderPlot(series, {data, xKey: 'x'});

describe('referenceLine and an automatic axis range', () => {
  it('grows the automatic y range to a y above the data', () => {
    const {plot} = renderAuto([line('v'), referenceLine({y: 20})]);
    // 0..20 pads to -1.6..21.6; nice() (step 2) gives -2..22, so
    // y = 244 × (22 - 20) / 24.
    expect(horizontalYs(plot)[0]).toBeCloseTo(244 * (2 / 24), 6);
  });

  it('grows the automatic y range to a y below the data', () => {
    const {plot} = renderAuto([line('v'), referenceLine({y: -5})]);
    // -5..6 pads to -5.88..6.88; nice() (step 1) gives -6..7.
    expect(horizontalYs(plot)[0]).toBeCloseTo(244 * (12 / 13), 6);
  });

  it('includes y2 in the automatic y range', () => {
    const {plot} = renderAuto([line('v'), referenceLine({y: 8, y2: 12})]);
    // 0..12 pads to -0.96..12.96; nice() (step 1) gives -1..13.
    expect(horizontalYs(plot)).toEqual([
      expect.closeTo(244 * (5 / 14), 6),
      expect.closeTo(244 * (1 / 14), 6),
    ]);
  });

  it('grows a bar chart range from its zero baseline to the reference', () => {
    // Categorical bars (DAYS, values 2..7) pin zero and add no headroom, so
    // 0..10 stays 0..10 and the reference sits on the plot's top edge.
    const {plot} = renderPlot([bar('v'), referenceLine({y: 10})]);
    expect(plot.querySelectorAll('path')).toHaveLength(5); // one bar per day
    expect(horizontalYs(plot)).toEqual([0]);
  });

  it('gives a reference the headroom a data value gets', () => {
    // Oracle: the same value as a data series must give the same ranges.
    const asData = NUMERIC.map(row => ({...row, r: 20}));
    const oracle = renderAuto([line('v'), line('r')], asData);
    const oraclePath = dataPath(oracle.plot);
    // The constant series' path starts at `M0,<y>`.
    const oracleD = oracle.plot.querySelectorAll('path')[1]!.getAttribute('d')!;
    const oracleY = Number(/^M[^,]+,([-\d.e]+)/.exec(oracleD)![1]);
    oracle.unmount();
    const {plot} = renderAuto([line('v'), referenceLine({y: 20})], asData);
    expect(dataPath(plot)).toBe(oraclePath);
    // The line path rounds coordinates to 3 decimals.
    expect(horizontalYs(plot)[0]).toBeCloseTo(oracleY, 3);
  });

  it('grows an automatic numeric x range to x and x2', () => {
    const {plot} = renderAuto([line('v'), referenceLine({x: 15, x2: 20})]);
    // x 0..20 over 520px is 26px per unit; 20 sits on the right border.
    expectFill(plot, 390, 130);
    expectVerticalLinesAt(plot, [390, 520]);
  });

  it('counts no value the mark does not draw', () => {
    const base = renderAuto([line('v')]);
    const basePath = dataPath(base.plot);
    base.unmount();
    for (const options of [
      {y: NaN},
      {y2: 20},
      {x: 'Wed', x2: 15},
      {x: NaN, x2: 15},
      {x: 15, y: 3},
      {y: 3, y2: NaN},
      {x: 5, x2: 'Wed'},
    ]) {
      const {plot, unmount} = renderAuto([
        line('v'),
        referenceLine(options as never),
      ]);
      expect(dataPath(plot)).toBe(basePath);
      unmount();
    }
  });

  it('ignores a numeric hint on a categorical x axis', () => {
    // A numeric x carries a hint but has no position on a band axis.
    const base = renderPlot([line('v')]);
    const basePath = dataPath(base.plot);
    base.unmount();
    const {plot} = renderPlot([line('v'), referenceLine({x: 3, x2: 40})]);
    expect(dataPath(plot)).toBe(basePath);
    expectNothingDrawn(plot);
  });
});

describe('referenceLine and a fixed axis range', () => {
  const fixed = (series: SeriesDef[]) =>
    renderNumeric(series, {yDomain: [0, 10]});

  it('keeps a fixed y range and draws nothing for a y outside it', () => {
    for (const y of [15, -1]) {
      const {plot, unmount} = fixed([
        line('v'),
        referenceLine({y, label: 'Maint'}),
      ]);
      expectNothingDrawn(plot);
      unmount();
    }
  });

  it('keeps a fixed x range and draws nothing for an x outside it', () => {
    for (const x of [12, -0.5]) {
      const {plot, unmount} = fixed([
        line('v'),
        referenceLine({x, label: 'Maint'}),
      ]);
      expectNothingDrawn(plot);
      unmount();
    }
  });

  it('draws a line on the border of a fixed range', () => {
    const top = fixed([line('v'), referenceLine({y: 10})]);
    expect(horizontalYs(top.plot)).toEqual([0]);
    top.unmount();
    const right = fixed([line('v'), referenceLine({x: 10})]);
    expectVerticalLinesAt(right.plot, [520]);
  });
});

describe('referenceLine horizontal line and y range', () => {
  // A fixed 0..10 y range over 244px: y px = 244 - 24.4 × y.
  const fixed = (series: SeriesDef[]) =>
    renderNumeric(series, {yDomain: [0, 10]});
  // 'Maint' is 36px wide; its line box is 20px tall, 4px from the line.
  const END_X = 520 - 36;

  it('draws a horizontal line across the plot with its label at the end', () => {
    const {plot} = fixed([line('v'), referenceLine({y: 5, label: 'Maint'})]);
    const [only] = dashedLines(plot);
    expect(dashedLines(plot)).toHaveLength(1);
    expect(only).toHaveAttribute('x1', '0');
    expect(only).toHaveAttribute('x2', '520');
    expect(horizontalYs(plot)).toEqual([122]);
    // The box ends at the plot's right end and sits 4px above the line.
    expectLabelAt(plot, END_X, 122 - 4 - 20);
  });

  it('puts the horizontal label at the start', () => {
    const {plot} = fixed([
      line('v'),
      referenceLine({y: 5, label: 'Maint', labelPosition: 'start'}),
    ]);
    expectLabelAt(plot, 0, 98);
  });

  it('shades the y range with edges at y and y2', () => {
    for (const [y, y2] of [
      [2, 6],
      [6, 2],
    ]) {
      const {plot, unmount} = fixed([line('v'), referenceLine({y, y2})]);
      const fill = fillOf(plot)!;
      expect(Number(fill.getAttribute('y'))).toBeCloseTo(97.6, 6);
      expect(Number(fill.getAttribute('height'))).toBeCloseTo(97.6, 6);
      expect(fill).toHaveAttribute('x', '0');
      expect(fill).toHaveAttribute('width', '520');
      expect(horizontalYs(plot).sort((a, b) => a - b)).toEqual([
        expect.closeTo(97.6, 6),
        expect.closeTo(195.2, 6),
      ]);
      unmount();
    }
  });

  it('keeps two coincident lines for equal y values', () => {
    const {plot} = fixed([line('v'), referenceLine({y: 5, y2: 5})]);
    expect(fillOf(plot)).toHaveAttribute('height', '0');
    expect(horizontalYs(plot)).toEqual([122, 122]);
  });

  it('ignores a non-finite y2 and draws the line', () => {
    const {plot} = fixed([line('v'), referenceLine({y: 5, y2: NaN})]);
    expect(fillOf(plot)).toBeNull();
    expect(horizontalYs(plot)).toEqual([122]);
    expect(warnOnce).not.toHaveBeenCalled();
  });

  it('clips the y range to the plot and draws no edge outside it', () => {
    const {plot} = fixed([
      line('v'),
      referenceLine({y: -5, y2: 3, label: 'Maint'}),
    ]);
    // -5 is 366px (below the plot); 3 is 170.8px.
    const fill = fillOf(plot)!;
    expect(Number(fill.getAttribute('y'))).toBeCloseTo(170.8, 6);
    expect(Number(fill.getAttribute('height'))).toBeCloseTo(73.2, 6);
    expect(horizontalYs(plot)).toEqual([expect.closeTo(170.8, 6)]);
    // The label stays at the clamped position nearest y: the bottom.
    expectLabelAt(plot, END_X, 244 - 20);
  });

  it('draws nothing for a y range only touching the plot edge', () => {
    const {plot} = fixed([
      line('v'),
      referenceLine({y: 10, y2: 14, label: 'Maint'}),
    ]);
    expectNothingDrawn(plot);
  });
});

describe('referenceLine and the value domain of a fixed axis', () => {
  it('draws nothing for a value in the inset a dot leaves past the domain', () => {
    // A 20px dot insets the linear range to 20..500: 48px per unit on 0..10.
    const dots = dot('v', {radius: 20});
    const inset = renderNumeric([dots, referenceLine({x: 10.2, label: 'M'})]);
    expectNothingDrawn(inset.plot);
    inset.unmount();

    const border = renderNumeric([
      dot('v', {radius: 20}),
      referenceLine({x: 10}),
    ]);
    expectVerticalLinesAt(border.plot, [500]);
    border.unmount();

    // A range into the inset is cut at the domain end, with no edge there.
    const range = renderNumeric([
      dot('v', {radius: 20}),
      referenceLine({x: 9, x2: 10.2}),
    ]);
    expectFill(range.plot, 452, 48);
    expectVerticalLinesAt(range.plot, [452]);
  });

  it('cuts a range at the domain end without a warning for that end', () => {
    const {plot} = renderNumeric([line('v'), referenceLine({x: 5, x2: 12})]);
    expectFill(plot, 260, 260);
    expectVerticalLinesAt(plot, [260]);
    expect(warnOnce).not.toHaveBeenCalled();
  });

  it('reads a descending fixed y domain by its values', () => {
    // [10, 0] maps 10 to the bottom (244px) and 0 to the top: y px = 24.4 × y.
    const desc = (series: SeriesDef[]) =>
      renderNumeric(series, {yDomain: [10, 0]});
    const inside = desc([line('v'), referenceLine({y: 5})]);
    expect(horizontalYs(inside.plot)).toEqual([122]);
    inside.unmount();

    const outside = desc([line('v'), referenceLine({y: 15, label: 'M'})]);
    expectNothingDrawn(outside.plot);
    outside.unmount();

    const range = desc([line('v'), referenceLine({y: -5, y2: 3})]);
    const fill = fillOf(range.plot)!;
    expect(fill).toHaveAttribute('y', '0');
    expect(Number(fill.getAttribute('height'))).toBeCloseTo(73.2, 6);
    expect(horizontalYs(range.plot)).toEqual([expect.closeTo(73.2, 6)]);
  });

  it('reads a single-value fixed y domain by its value', () => {
    // [5, 5] maps every value to the middle of the plot.
    const single = (series: SeriesDef[]) =>
      renderNumeric(series, {yDomain: [5, 5]});
    const onIt = single([line('v'), referenceLine({y: 5})]);
    expect(horizontalYs(onIt.plot)).toEqual([122]);
    onIt.unmount();

    for (const options of [{y: 6}, {y: 4, y2: 6}]) {
      const {plot, unmount} = single([line('v'), referenceLine(options)]);
      expectNothingDrawn(plot);
      unmount();
    }

    const equal = single([line('v'), referenceLine({y: 5, y2: 5})]);
    expect(horizontalYs(equal.plot)).toEqual([122, 122]);
  });
});

describe('referenceLine domain hint', () => {
  it('keeps the hint on a shallow copy of the same mark', () => {
    const base = renderAuto([line('v')]);
    const basePath = dataPath(base.plot);
    base.unmount();
    const copy = {...referenceLine({y: 20})};
    const {plot} = renderAuto([line('v'), copy]);
    expect(dataPath(plot)).not.toBe(basePath);
    expect(horizontalYs(plot)[0]).toBeCloseTo(244 * (2 / 24), 6);
  });

  it('ignores the hint on a definition retyped as another mark', () => {
    const base = renderAuto([line('v')]);
    const basePath = dataPath(base.plot);
    base.unmount();
    const retyped: SeriesDef = {
      ...referenceLine({y: 1000}),
      type: 'custom',
      render: () => null,
    };
    const {plot} = renderAuto([line('v'), retyped]);
    expect(dataPath(plot)).toBe(basePath);
  });

  it('is read by separately evaluated copies of the mark and the layout', async () => {
    vi.resetModules();
    const copyA = await import('./referenceLine');
    vi.resetModules();
    const copyB = await import('../layout');
    expect(copyA.referenceLine).not.toBe(referenceLine);
    const layout = copyB.computeLayout({
      data: NUMERIC,
      xKey: 'x',
      series: [line('v'), copyA.referenceLine({y: 20})],
      width: 520,
      height: 244,
    });
    // 0..20 pads to -1.6..21.6 and nice() gives -2..22, as in the same-copy test.
    expect(layout.yScale.domain()).toEqual([-2, 22]);
  });
});

/** The backing behind the annotation label, if it draws one. */
const backingOf = (plot: Element) =>
  labelTextOf(plot)?.parentElement?.querySelector('rect') ?? null;

/** The top-left corner and size of the backing rect, in plot coordinates. */
function backingBox(plot: Element) {
  const rect = backingOf(plot)!;
  const m = rect
    .parentElement!.getAttribute('transform')!
    .match(/translate\(([^,]+),([^)]+)\)/)!;
  return {
    x: Number(m[1]),
    y: Number(m[2]),
    width: Number(rect.getAttribute('width')),
    height: Number(rect.getAttribute('height')),
  };
}

describe('referenceLine annotation label style', () => {
  it('draws the annotation label as secondary supporting text with no badge', () => {
    const {plot} = renderNumeric(
      [line('v'), referenceLine({y: 9, label: 'Target', color: '#ff0000'})],
      {yDomain: [0, 10]},
    );
    const text = labelTextOf(plot)!;
    const css = getComputedStyle(text);
    expect(css.getPropertyValue('fill')).toBe('var(--color-text-secondary)');
    expect(css.fontSize).toBe('var(--text-supporting-size)');
    expect(css.fontWeight).toBe('var(--text-supporting-weight)');
    expect(css.lineHeight).toBe('var(--text-supporting-leading)');
    // A caller color paints the line only, never the annotation label.
    expect(text).not.toHaveAttribute('fill');
    expect(text).not.toHaveAttribute('font-size');
    // No badge, outline or fill behind an annotation label that covers no mark.
    expect(text.parentElement!.querySelector('rect')).toBeNull();
    expect(dashedLines(plot)[0]).toHaveAttribute('stroke', '#ff0000');
  });

  it('paints the default line, edges and fill in the data neutral color', () => {
    const lineOnly = renderNumeric([line('v'), referenceLine({y: 5})], {
      yDomain: [0, 10],
    });
    expect(dashedLines(lineOnly.plot)[0]).toHaveAttribute(
      'stroke',
      'var(--color-data-neutral)',
    );
    lineOnly.unmount();
    const range = renderNumeric([line('v'), referenceLine({x: 2, x2: 4})]);
    for (const edge of dashedLines(range.plot)) {
      expect(edge).toHaveAttribute('stroke', 'var(--color-data-neutral)');
    }
    expect(fillOf(range.plot)).toHaveAttribute(
      'fill',
      'var(--color-data-neutral)',
    );
    expect(fillOf(range.plot)).toHaveAttribute('opacity', '0.1');
  });

  it('puts a horizontal annotation label below its line where the room above is less than its line box', () => {
    // y 9.5 is 12.2px from the plot top: less than the 4px gap plus the 20px
    // line box, so the box sits 4px below the line.
    const {plot} = renderNumeric(
      [line('v'), referenceLine({y: 9.5, label: 'Target'})],
      {yDomain: [0, 10]},
    );
    // 'Target' is 6 glyphs: 6 × 7.2 = 43.2px.
    expectLabelAt(plot, 520 - 43.2, 12.2 + 4);
  });
});

describe('referenceLine line stops short of its annotation label', () => {
  const verticalSpan = (plot: Element) =>
    dashedLines(plot).map(l => [
      Number(l.getAttribute('y1')),
      Number(l.getAttribute('y2')),
    ]);

  it('stops a labelled vertical line 4px below a top annotation label', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', label: 'Go'}),
    ]);
    // The 20px box sits at the top; the line starts 4px under it.
    expect(verticalSpan(plot)).toEqual([[24, PLOT_H]]);
  });

  it('stops a labelled vertical line 4px above a bottom annotation label', () => {
    const {plot} = renderPlot([
      line('v'),
      referenceLine({x: 'Wed', label: 'Go', labelPosition: 'start'}),
    ]);
    // The box spans 224..244; the line ends at 220.
    expect(verticalSpan(plot)).toEqual([[0, 220]]);
  });

  it('runs an unlabelled vertical line the full plot height', () => {
    const {plot} = renderPlot([line('v'), referenceLine({x: 'Wed'})]);
    expect(verticalSpan(plot)).toEqual([[0, PLOT_H]]);
  });

  it('stops only the range edges that would cross the annotation label', () => {
    // Edges at 260 and 286. 'Maintenance' is 11 × 7.2 = 79.2px, centered on
    // 273: 233.4..312.6, so both edges cross it.
    const narrow = renderNumeric([
      line('v'),
      referenceLine({x: 5, x2: 5.5, label: 'Maintenance'}),
    ]);
    expect(verticalSpan(narrow.plot)).toEqual([
      [24, PLOT_H],
      [24, PLOT_H],
    ]);
    narrow.unmount();
    // Edges at 110 and 410; 'Maint' spans 242..278, so neither crosses it.
    const wide = renderPlot([
      line('v'),
      referenceLine({x: 'Tue', x2: 'Thu', label: 'Maint'}),
    ]);
    expect(verticalSpan(wide.plot)).toEqual([
      [0, PLOT_H],
      [0, PLOT_H],
    ]);
  });
});

describe('referenceLine annotation label backing', () => {
  // A fixed 0..10 y range over 244px: y px = 244 - 24.4 × y. On the five
  // categories, band i spans 20 + 100i .. 100 + 100i.
  const bars = (series: SeriesDef[], yDomain: [number, number] = [0, 10]) =>
    renderPlot([bar('v'), ...series], {yDomain});

  it('draws a surface backing behind an annotation label that covers a bar', () => {
    // y 1 is at 219.6: the box spans 476.8..520 × 195.6..215.6. Fri's bar
    // spans 420..500 × 170.8..244, so they overlap.
    const {plot} = bars([referenceLine({y: 1, label: 'Target'})]);
    expect(backingOf(plot)).not.toBeNull();
    expect(backingBox(plot)).toEqual({
      x: expect.closeTo(476.8, 6),
      y: expect.closeTo(195.6, 6),
      width: expect.closeTo(43.2, 6),
      height: 20,
    });
    expect(getComputedStyle(backingOf(plot)!).getPropertyValue('fill')).toBe(
      'var(--color-background-surface)',
    );
    expect(backingOf(plot)).not.toHaveAttribute('stroke');
  });

  it('draws no backing behind an annotation label above every bar', () => {
    // y 9 is at 24.4: the box spans 0.4..20.4; the tallest bar starts at 73.2.
    const {plot} = bars([referenceLine({y: 9, label: 'Target'})]);
    expect(labelTextOf(plot)).not.toBeNull();
    expect(backingOf(plot)).toBeNull();
  });

  it('backs a vertical annotation label over a tall bar', () => {
    // With a 0..7 y range Tue's bar runs the full plot height, and the box
    // 'Deploy' (138.4..181.6 × 0..20) lies on it.
    const {plot} = bars([referenceLine({x: 'Tue', label: 'Deploy'})], [0, 7]);
    expect(backingOf(plot)).not.toBeNull();
  });

  it('backs a horizontal annotation label that a line segment crosses', () => {
    // The last segment runs from (468, 97.6) to (520, 195.2). At x 476.8 it is
    // at y 114.1, inside the box 476.8..520 × 98..118.
    const {plot} = renderNumeric(
      [line('v'), referenceLine({y: 5, label: 'Target'})],
      {yDomain: [0, 10]},
    );
    expect(backingOf(plot)).not.toBeNull();
  });

  it('draws no backing where no line segment reaches the annotation label', () => {
    const {plot} = renderNumeric(
      [line('v'), referenceLine({y: 9, label: 'Target'})],
      {yDomain: [0, 10]},
    );
    expect(backingOf(plot)).toBeNull();
  });

  it('backs a range annotation label over a line point', () => {
    // A 0..6 y range puts x 9 (value 6) at the plot top: (468, 0). The range
    // 8..10 centers 'Maint' on 468: 450..486 × 0..20.
    const {plot} = renderNumeric(
      [line('v'), referenceLine({x: 8, x2: 10, label: 'Maint'})],
      {yDomain: [0, 6]},
    );
    expect(backingOf(plot)).not.toBeNull();
  });

  it('backs a horizontal annotation label over a dot', () => {
    // Dots inset the x range by their 4px radius: px = 4 + 51.2 × x. The dot
    // at x 1 (value 3) sits at (55.2, 170.8). y 2.5 is at 183, so the start
    // box 'A long target' (0..93.6 × 159..179) covers the dot.
    const {plot} = renderNumeric(
      [
        dot('v'),
        referenceLine({y: 2.5, label: 'A long target', labelPosition: 'start'}),
      ],
      {yDomain: [0, 10]},
    );
    expect(backingOf(plot)).not.toBeNull();
  });

  it('draws no backing over a WebGL dot, which paints above the annotation label', () => {
    // The same place as the dot case above: the point at x 1 (value 3) lies
    // inside the start box 'A long target', but a WebGL mark has no footprint.
    // jsdom has no WebGL and no SVG geometry: the canvas gets no context and
    // takes its (0, 0) fallback.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const svgProto = SVGElement.prototype as unknown as {
      getScreenCTM?: () => unknown;
    };
    const hadCTM = 'getScreenCTM' in svgProto;
    if (!hadCTM) {
      svgProto.getScreenCTM = () => null;
    }
    onTestFinished(() => {
      vi.restoreAllMocks();
      if (!hadCTM) {
        delete svgProto.getScreenCTM;
      }
    });
    const {plot} = renderNumeric(
      [
        dotGL('v', {color: '#4f46e5'}),
        referenceLine({
          y: 2.5,
          label: 'A long target',
          labelPosition: 'start',
        }),
      ],
      {yDomain: [0, 10]},
    );
    expect(labelTextOf(plot)).not.toBeNull();
    expect(backingOf(plot)).toBeNull();
  });

  it('draws no backing over a bar with no height, and a backing over a bar with height', () => {
    // A fixed -5..5 y range: y px = 244 - 24.4 × (y + 5), baseline 0 at 122.
    // y -0.5 is at 134.2, so the end box spans 476.8..520 × 110.2..130.2.
    // Fri's bar spans 420..500; a value of 0 gives it no height at 122.
    const withFri = (v: number) =>
      renderPlot([bar('v'), referenceLine({y: -0.5, label: 'Target'})], {
        data: DAYS.map(d => (d.day === 'Fri' ? {...d, v} : d)),
        yDomain: [-5, 5],
      });
    const empty = withFri(0);
    expect(labelTextOf(empty.plot)).not.toBeNull();
    expect(backingOf(empty.plot)).toBeNull();
    empty.unmount();
    // A value of -1 draws the bar from 122 down to 146.4, through the box.
    const drawn = withFri(-1);
    expect(backingOf(drawn.plot)).not.toBeNull();
  });

  it('draws no backing over a line with no stroke', () => {
    const {plot} = renderNumeric(
      [line('v', {strokeWidth: 0}), referenceLine({y: 5, label: 'Target'})],
      {yDomain: [0, 10]},
    );
    expect(labelTextOf(plot)).not.toBeNull();
    expect(backingOf(plot)).toBeNull();
  });

  it('draws the annotation label after every mark, also before it in the series', () => {
    const {plot} = renderPlot(
      [referenceLine({y: 1, label: 'Target'}), bar('v')],
      {yDomain: [0, 10]},
    );
    const lastBar = Array.from(plot.querySelectorAll('path')).at(-1)!;
    expect(backingOf(plot)).not.toBeNull();
    expect(
      lastBar.compareDocumentPosition(labelTextOf(plot)!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('draws no backing over utility marks or an area fill', () => {
    // Another reference at y 5.5 (109.8) and a trend line both run through
    // the box 476.8..520 × 98..118, and an area fills under it.
    const data = NUMERIC.map(d => ({...d, t: 5.5, a: 9}));
    const {plot} = renderNumeric(
      [
        area('a'),
        referenceLine({y: 5, label: 'Target'}),
        referenceLine({y: 5.5}),
        trendLine('t'),
      ],
      {data, yDomain: [0, 10]},
    );
    expect(labelTextOf(plot)).not.toBeNull();
    expect(backingOf(plot)).toBeNull();
  });

  it('keeps the plot insets when an annotation label draws a backing', () => {
    const plain = bars([referenceLine({y: 9, label: 'Target'})]);
    const plainClip = plain.container.querySelector('clipPath rect')!;
    const plainSize = [
      plainClip.getAttribute('width'),
      plainClip.getAttribute('height'),
    ];
    plain.unmount();
    const backed = bars([referenceLine({y: 1, label: 'Target'})]);
    const backedClip = backed.container.querySelector('clipPath rect')!;
    expect([
      backedClip.getAttribute('width'),
      backedClip.getAttribute('height'),
    ]).toEqual(plainSize);
    expect(plainSize).toEqual([String(PLOT_W), String(PLOT_H)]);
  });
});

describe('referenceLine without an annotation label', () => {
  const probeRects = (container: Element) =>
    container.querySelectorAll('svg g[aria-hidden="true"] > rect');

  it('adds no label pass and no metrics probe', () => {
    const plain = renderPlot([line('v'), referenceLine({y: 5})]);
    // One group per series in the clipped plot, and no probe.
    expect(plain.plot.children).toHaveLength(2);
    expect(probeRects(plain.container)).toHaveLength(0);
    plain.unmount();

    const labelled = renderPlot([
      line('v'),
      referenceLine({y: 5, label: 'Target'}),
    ]);
    // The labelled reference adds its label pass group and the probe.
    expect(labelled.plot.children).toHaveLength(3);
    expect(probeRects(labelled.container)).toHaveLength(2);
  });
});

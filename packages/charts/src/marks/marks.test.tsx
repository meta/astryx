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

import {createRef, useContext} from 'react';
import {
  describe,
  it,
  expect,
  expectTypeOf,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';
import {render, act, screen, cleanup} from '@testing-library/react';
import {Chart} from '../Chart';
import {ChartThemeCornerContext} from '../ChartContext';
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
// Every observer and what it watches, across tests: Core's shared observer is
// created once per module and outlives a test's stub.
const observers: {callback: ResizeObserverCallback; targets: Set<Element>}[] =
  [];

beforeEach(() => {
  resizeCallback = undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly record: (typeof observers)[number];
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
        this.record = {callback: cb, targets: new Set()};
        observers.push(this.record);
      }
      observe(target: Element) {
        this.record.targets.add(target);
      }
      unobserve(target: Element) {
        this.record.targets.delete(target);
      }
      disconnect() {
        this.record.targets.clear();
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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
    stubInnerRadius('4px');
    const {plot} = renderMarks([bar('v', {color: '#123456'})]);
    const paths = plot.querySelectorAll('path');
    expect(paths).toHaveLength(3);
    for (const p of paths) {
      expect(p).toHaveAttribute('fill', '#123456');
      expect(p.getAttribute('d')).toMatch(/^M/);
      // Positive bars round the top corners with the theme's inner radius.
      expect(p.getAttribute('d')).toContain('A4,4 0 0 1');
    }
  });

  it('skips bars whose value is missing instead of drawing them at the baseline', () => {
    const {plot} = renderMarks([bar('v')], GAPPY);
    expect(plot.querySelectorAll('path')).toHaveLength(2);
  });

  it('stacked bars round only the topmost layer', () => {
    stubInnerRadius('4px');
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
      expect(p.getAttribute('d')).not.toContain('A');
    }
    for (const p of upperPaths) {
      expect(p.getAttribute('d')).toContain('A4,4');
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

/**
 * Whether `element` is the box in a bar series' theme-radius probe: the rect
 * in a hidden group. These charts draw no axes, so no other probe exists.
 */
function isRadiusProbe(element: Element): boolean {
  const group = element.parentElement;
  return (
    element.localName === 'rect' &&
    group?.localName === 'g' &&
    group.getAttribute('aria-hidden') === 'true'
  );
}

/** What the stubbed probe resolves to; a test may change it. */
let probeWidth = '0px';

/**
 * Makes every bar series' theme-radius probe resolve to `width`, as a browser
 * resolves `--radius-inner` for the chart. jsdom applies no theme CSS.
 */
function stubInnerRadius(width: string) {
  probeWidth = width;
  const real = globalThis.getComputedStyle.bind(globalThis);
  return vi
    .spyOn(globalThis, 'getComputedStyle')
    .mockImplementation((element: Element, pseudo?: string | null) =>
      isRadiusProbe(element)
        ? ({width: probeWidth} as CSSStyleDeclaration)
        : real(element, pseudo),
    );
}

/** Calls the observers that watch `target` with a new content width. */
function resizeElement(target: Element, width: number) {
  act(() => {
    for (const {callback, targets} of observers) {
      if (targets.has(target)) {
        callback(
          [{target, contentRect: {width}} as unknown as ResizeObserverEntry],
          {} as ResizeObserver,
        );
      }
    }
  });
}

/**
 * A 600 px chart whose plot is `plotWidth` wide and 200 px tall, with no axes.
 * With `yDomain` [0, 200] one value unit is one pixel.
 */
function renderBars(
  series: SeriesDef[],
  data: Record<string, unknown>[],
  {
    plotWidth = 420,
    yDomain = [0, 200] as [number, number],
  }: {plotWidth?: number; yDomain?: [number, number]} = {},
) {
  const side = (600 - plotWidth) / 2;
  return renderMarks(series, data, 'm', {
    height: 200,
    margin: {top: 0, right: side, bottom: 0, left: side},
    yDomain,
  });
}

/** A path with each number rounded to 6 decimals, past floating-point noise. */
function roundPath(d: string): string {
  return d.replace(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g, n =>
    String(Math.round(Number(n) * 1e6) / 1e6),
  );
}

/** The `d` of each bar path, one array per series group. */
function barPathsBySeries(plot: Element): string[][] {
  return Array.from(plot.children)
    .filter(el => el.tagName === 'g')
    .map(g =>
      Array.from(g.querySelectorAll('path')).map(p =>
        roundPath(p.getAttribute('d')!),
      ),
    );
}

// Four categories on a 420 px plot with the band's 0.2 padding: a 100 px step,
// so each bar is 80 px wide and the first starts at x = 20.
const ONE = [{m: 'A', v: 50}];

describe('bar corners', () => {
  describe('which corners round', () => {
    it('rounds the top of a positive bar with quarter circles of the radius', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars([bar('v')], ONE, {plotWidth: 120});
      expect(barPathsBySeries(plot)).toEqual([
        ['M20,200V154A4,4 0 0 1 24,150H96A4,4 0 0 1 100,154V200Z'],
      ]);
    });

    it('rounds the bottom of a negative bar and leaves the top square', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars([bar('v')], [{m: 'A', v: -30}], {
        plotWidth: 120,
        yDomain: [-100, 100],
      });
      // The baseline is at y = 100; the bar ends 30 px below it.
      expect(barPathsBySeries(plot)).toEqual([
        ['M20,100V126A4,4 0 0 0 24,130H96A4,4 0 0 0 100,126V100Z'],
      ]);
    });

    it('draws a zero bar square', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars([bar('v')], [{m: 'A', v: 0}], {
        plotWidth: 120,
      });
      expect(barPathsBySeries(plot)).toEqual([['M20,200V200H100V200Z']]);
    });
  });

  describe('the theme radius', () => {
    it('takes the theme radius, 6 px as in Neutral', () => {
      stubInnerRadius('6px');
      const {plot} = renderBars([bar('v')], ONE, {plotWidth: 120});
      expect(barPathsBySeries(plot)).toEqual([
        ['M20,200V156A6,6 0 0 1 26,150H94A6,6 0 0 1 100,156V200Z'],
      ]);
    });

    it('caps the radius at half the height and rounds down: a 7 px bar gets 3', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars([bar('v')], [{m: 'A', v: 7}], {
        plotWidth: 120,
      });
      expect(barPathsBySeries(plot)).toEqual([
        ['M20,200V196A3,3 0 0 1 23,193H97A3,3 0 0 1 100,196V200Z'],
      ]);
    });

    it('caps the radius at half the width of a bar narrower than twice the token', () => {
      stubInnerRadius('6px');
      // One category on a 12 px plot: an 8 px bar from x = 2. Half is 4.
      const {plot} = renderBars([bar('v')], ONE, {plotWidth: 12});
      expect(barPathsBySeries(plot)).toEqual([
        ['M2,200V154A4,4 0 0 1 6,150H6A4,4 0 0 1 10,154V200Z'],
      ]);
    });

    it('rounds a token with a fraction of a pixel down to a whole pixel', () => {
      stubInnerRadius('4.5px');
      const {plot} = renderBars([bar('v')], ONE, {plotWidth: 120});
      expect(barPathsBySeries(plot)[0][0]).toContain('A4,4 0 0 1');
    });

    it('draws square bars when the theme radius is 0', () => {
      stubInnerRadius('0px');
      const {plot} = renderBars([bar('v')], ONE, {plotWidth: 120});
      expect(barPathsBySeries(plot)).toEqual([['M20,200V150H100V200Z']]);
    });
  });

  describe('an explicit radius', () => {
    it.each([
      ['0 stays square', 0, 120, 'M20,200V150H100V200Z'],
      [
        '2.5 stays 2.5',
        2.5,
        120,
        'M20,200V152.5A2.5,2.5 0 0 1 22.5,150H97.5A2.5,2.5 0 0 1 100,152.5V200Z',
      ],
      [
        '10 on a 9 px bar caps at 4.5 without rounding down',
        10,
        13.5,
        'M2.25,200V154.5A4.5,4.5 0 0 1 6.75,150H6.75A4.5,4.5 0 0 1 11.25,154.5V200Z',
      ],
      ['-2 clamps to 0', -2, 120, 'M20,200V150H100V200Z'],
      [
        'NaN uses the theme',
        Number.NaN,
        120,
        'M20,200V156A6,6 0 0 1 26,150H94A6,6 0 0 1 100,156V200Z',
      ],
    ])('%s', (_name, radius, plotWidth, expected) => {
      stubInnerRadius('6px');
      const {plot} = renderBars([bar('v', {radius})], ONE, {plotWidth});
      expect(barPathsBySeries(plot)).toEqual([[expected]]);
    });

    it('changes how much the stack top rounds, not which segment rounds', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars(
        [
          bar('a', {stack: 's', radius: 10}),
          bar('b', {stack: 's', radius: 10}),
        ],
        [{m: 'A', a: 100, b: 50}],
        {plotWidth: 120},
      );
      expect(barPathsBySeries(plot)).toEqual([
        ['M20,200V100H100V200Z'],
        ['M20,100V60A10,10 0 0 1 30,50H90A10,10 0 0 1 100,60V100Z'],
      ]);
    });
  });

  describe('stacks', () => {
    // Two categories on a 440 px plot: a 200 px step and 160 px bars, from
    // x = 40 and x = 240.
    const two = {plotWidth: 440};

    it('rounds the first segment where the last series is missing or zero', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'})],
        [
          {m: 'A', a: 100},
          {m: 'B', a: 100, b: 0},
        ],
        two,
      );
      const [first, second] = barPathsBySeries(plot);
      expect(first).toEqual([
        'M40,200V104A4,4 0 0 1 44,100H196A4,4 0 0 1 200,104V200Z',
        'M240,200V104A4,4 0 0 1 244,100H396A4,4 0 0 1 400,104V200Z',
      ]);
      // The missing value draws nothing; the zero value draws a square line.
      expect(second).toEqual(['M240,100V100H400V100Z']);
    });

    it.each([
      ['+10, −3, +2', {a: 100, b: -30, c: 20}],
      ['+10, −15', {a: 100, b: -150, c: 0}],
      ['−10, +3, −2', {a: -100, b: 30, c: -20}],
    ])('rounds no segment where signs mix: %s', (_name, values) => {
      stubInnerRadius('4px');
      const {plot} = renderBars(
        [
          bar('a', {stack: 's'}),
          bar('b', {stack: 's'}),
          bar('c', {stack: 's'}),
        ],
        [{m: 'A', ...values}],
        {plotWidth: 120, yDomain: [-200, 200]},
      );
      const paths = barPathsBySeries(plot).flat();
      expect(paths).toHaveLength(3);
      for (const d of paths) {
        expect(d).not.toContain('A');
      }
    });

    // The stack converts a numeric string to its number, so the corners
    // follow the segments it draws.
    it('reads the signs of values the stack converts, such as numeric strings', () => {
      stubInnerRadius('4px');
      const {plot: mixed} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'})],
        [{m: 'A', a: 100, b: '-30'}],
        {plotWidth: 120, yDomain: [-200, 200]},
      );
      const mixedPaths = barPathsBySeries(mixed).flat();
      expect(mixedPaths).toHaveLength(2);
      for (const d of mixedPaths) {
        expect(d).not.toContain('A');
      }
      cleanup();

      const {plot: positive} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'})],
        [{m: 'A', a: 100, b: '50'}],
        {plotWidth: 120, yDomain: [0, 200]},
      );
      expect(barPathsBySeries(positive)).toEqual([
        ['M20,200V100H100V200Z'],
        ['M20,100V54A4,4 0 0 1 24,50H96A4,4 0 0 1 100,54V100Z'],
      ]);
      cleanup();

      // Text that is not a number gives the stack no segment, so the segment
      // below it has the outer end.
      const {plot: text} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'})],
        [{m: 'A', a: 100, b: 'n/a'}],
        {plotWidth: 120, yDomain: [0, 200]},
      );
      expect(barPathsBySeries(text)[0]).toEqual([
        'M20,200V104A4,4 0 0 1 24,100H96A4,4 0 0 1 100,104V200Z',
      ]);
    });

    // Generated stacks: numbers, numeric strings, zero, text and empty
    // values in any order. The oracle replays d3's stack arithmetic (a value
    // converts with unary plus), then applies the rule: the last segment with
    // a finite non-zero height rounds, unless the heights' signs mix.
    it('rounds the segment the stack rule picks, over generated stacks', () => {
      stubInnerRadius('4px');
      const pool: unknown[] = [
        -4,
        -2,
        -1,
        0,
        1,
        2,
        4,
        '-3',
        '3',
        '0',
        'n/a',
        null,
        undefined,
      ];
      let seed = 7;
      const next = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
      };
      const keys = ['a', 'b', 'c'];
      for (let run = 0; run < 150; run++) {
        const row: Record<string, unknown> = {m: 'A'};
        for (const key of keys) {
          row[key] = pool[Math.floor(next() * pool.length)];
        }
        // d3's stackOffsetNone: a segment starts at the top of the one below,
        // or at that one's start when its top is not a number.
        let previous: [number, number] = [0, 0];
        const heights = keys.map((key, k) => {
          const bottom =
            k === 0 ? 0 : Number.isNaN(previous[1]) ? previous[0] : previous[1];
          const top = bottom + +(row[key] as number);
          previous = [bottom, top];
          return top - bottom;
        });
        const drawn = heights
          .map((height, k) => ({height, k}))
          .filter(({height}) => Number.isFinite(height) && height !== 0);
        const mixed =
          drawn.some(({height}) => height > 0) &&
          drawn.some(({height}) => height < 0);
        const outer = !mixed && drawn.length > 0 ? drawn.at(-1)!.k : -1;

        const {plot} = renderBars(
          keys.map(key => bar(key, {stack: 's'})),
          [row],
          {plotWidth: 120, yDomain: [-20, 20]},
        );
        const paths = barPathsBySeries(plot);
        keys.forEach((_key, k) => {
          const rounded = paths[k].some(d => d.includes('A'));
          expect({run, row, series: k, rounded}, JSON.stringify(row)).toEqual({
            run,
            row,
            series: k,
            rounded: k === outer,
          });
        });
        cleanup();
      }
    });

    it('rounds the bottom of the outer segment of a negative stack', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'})],
        [{m: 'A', a: -100, b: -50}],
        {plotWidth: 120, yDomain: [-200, 0]},
      );
      expect(barPathsBySeries(plot)).toEqual([
        ['M20,100V0H100V100Z'],
        ['M20,100V146A4,4 0 0 0 24,150H96A4,4 0 0 0 100,146V100Z'],
      ]);
    });

    it('rounds each grouped stack at one x on its own', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars(
        [
          bar('a', {group: 'g', stack: 's1'}),
          bar('b', {group: 'g', stack: 's1'}),
          bar('c', {group: 'g', stack: 's2'}),
          bar('d', {group: 'g', stack: 's2'}),
        ],
        [{m: 'A', a: 100, b: 50, c: 80, d: 0}],
        {plotWidth: 120},
      );
      const [a, b, c, d] = barPathsBySeries(plot).map(paths => paths[0]);
      expect(a).not.toContain('A');
      expect(b).toContain('A4,4');
      expect(c).toContain('A4,4');
      expect(d).not.toContain('A');
    });

    it('caps the radius by the height of the segment that rounds', () => {
      stubInnerRadius('4px');
      const {plot} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'})],
        [{m: 'A', a: 150, b: 7}],
        {plotWidth: 120},
      );
      expect(barPathsBySeries(plot)[1]).toEqual([
        'M20,50V46A3,3 0 0 1 23,43H97A3,3 0 0 1 100,46V50Z',
      ]);
    });

    it('keeps the stack layout: segment edges are unchanged', () => {
      stubInnerRadius('0px');
      const {plot} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'})],
        [{m: 'A', a: 100, b: -30}],
        {plotWidth: 120, yDomain: [-100, 100]},
      );
      // stackOffsetNone: a spans 0..100 (y 100 to 0) and b spans 100..70
      // (y 0 to 30), over a.
      expect(barPathsBySeries(plot)).toEqual([
        ['M20,100V0H100V100Z'],
        ['M20,30V0H100V30Z'],
      ]);
    });
  });

  describe('resolving the theme radius', () => {
    function probeReads(spy: ReturnType<typeof stubInnerRadius>) {
      return spy.mock.calls.filter(([element]) => isRadiusProbe(element))
        .length;
    }

    it.each([10, 1000])(
      'reads the token once for a chart with %i bars',
      count => {
        const spy = stubInnerRadius('4px');
        const data = Array.from({length: count}, (_, i) => ({
          m: `c${i}`,
          v: 1,
        }));
        renderBars([bar('v')], data);
        expect(probeReads(spy)).toBe(1);
      },
    );

    it('reads the token once per bar series, and once more per series on a token change', () => {
      const spy = stubInnerRadius('4px');
      const data = [
        {m: 'A', a: 1, b: 2, c: 3},
        {m: 'B', a: 2, b: 1, c: 4},
      ];
      const {container} = renderBars(
        [bar('a', {stack: 's'}), bar('b', {stack: 's'}), bar('c'), line('a')],
        data,
        {plotWidth: 120},
      );
      const probes = Array.from(
        container.querySelectorAll('g[aria-hidden="true"] > rect'),
      );
      expect(probes).toHaveLength(3);
      expect(probeReads(spy)).toBe(3);

      probeWidth = '6px';
      for (const probe of probes) {
        resizeElement(probe, 6);
      }
      expect(probeReads(spy)).toBe(6);
    });

    it('renders no probe and reads nothing without a bar', () => {
      const spy = stubInnerRadius('4px');
      const {container} = renderBars([line('v')], [{m: 'A', v: 10}]);
      expect(
        container.querySelector('g[aria-hidden="true"] > rect'),
      ).toBeNull();
      expect(probeReads(spy)).toBe(0);
    });

    it("gives the chart the theme's corner rule on each read, for the tooltip's band", () => {
      stubInnerRadius('6.5px');
      const seen: (number | undefined)[] = [];
      function Band() {
        seen.push(useContext(ChartThemeCornerContext)?.corner?.(100, 9));
        return null;
      }
      const series = [bar('v'), bar('w', {radius: 2})];
      const {container} = render(
        <Chart
          data={[{m: 'A', v: 10, w: 5}]}
          xKey="m"
          series={series}
          height={200}
          yDomain={[0, 200]}>
          <Band />
        </Chart>,
      );
      reportWidth(600);
      // Capped at half the 9 px height, rounded down.
      expect(seen.at(-1)).toBe(4);
      const renders = seen.length;
      const probe = container.querySelector('g[aria-hidden="true"] > rect')!;
      probeWidth = '2px';
      resizeElement(probe, 2);
      expect(seen.at(-1)).toBe(2);
      // The same radius again does not re-render the chart.
      const after = seen.length;
      resizeElement(probe, 2);
      expect(seen.length).toBe(after);
      expect(after).toBeGreaterThan(renders);
    });

    it("gives the chart the theme's corner when every bar series has its own radius", () => {
      // The tooltip's band takes the theme's corner whatever radius the bars
      // draw with.
      stubInnerRadius('6.5px');
      let corner: ((width: number, height: number) => number) | undefined;
      function Band() {
        corner = useContext(ChartThemeCornerContext)?.corner;
        return null;
      }
      render(
        <Chart
          data={[{m: 'A', v: 10, w: 5}]}
          xKey="m"
          series={[bar('v', {radius: 2}), bar('w', {radius: 0})]}
          height={200}
          yDomain={[0, 200]}>
          <Band />
        </Chart>,
      );
      reportWidth(600);
      expect(corner?.(100, 100)).toBe(6);
    });

    it('redraws the corners when the token changes, reading it once more', () => {
      const spy = stubInnerRadius('4px');
      const {plot, container} = renderBars([bar('v')], ONE, {plotWidth: 120});
      expect(barPathsBySeries(plot)[0][0]).toContain('A4,4');
      const probe = container.querySelector('g[aria-hidden="true"] > rect')!;
      expect(isRadiusProbe(probe)).toBe(true);

      probeWidth = '6px';
      resizeElement(probe, 6);

      expect(barPathsBySeries(plot)[0][0]).toBe(
        'M20,200V156A6,6 0 0 1 26,150H94A6,6 0 0 1 100,156V200Z',
      );
      expect(probeReads(spy)).toBe(2);
    });

    it('reads nothing on a resize that leaves the token alone', () => {
      const spy = stubInnerRadius('4px');
      renderBars([bar('v')], ONE, {plotWidth: 120});
      reportWidth(500);
      reportWidth(700);
      expect(probeReads(spy)).toBe(1);
    });

    it('commits no bar with another radius before the theme radius', async () => {
      stubInnerRadius('6px');
      const seen = new Set<string>();
      const watcher = new MutationObserver(records => {
        for (const record of records) {
          if (record.attributeName === 'd' && record.oldValue) {
            seen.add(record.oldValue);
          }
        }
      });
      const utils = render(
        <Chart
          data={ONE}
          xKey="m"
          series={[bar('v')]}
          height={200}
          margin={{top: 0, right: 240, bottom: 0, left: 240}}
          yDomain={[0, 200]}
        />,
      );
      watcher.observe(utils.container, {
        subtree: true,
        attributes: true,
        attributeFilter: ['d'],
        attributeOldValue: true,
      });
      reportWidth(600);
      for (const record of watcher.takeRecords()) {
        if (record.oldValue) {
          seen.add(record.oldValue);
        }
      }
      watcher.disconnect();
      for (const path of utils.container.querySelectorAll('path')) {
        seen.add(path.getAttribute('d')!);
      }
      expect([...seen].map(roundPath)).toEqual([
        'M20,200V156A6,6 0 0 1 26,150H94A6,6 0 0 1 100,156V200Z',
      ]);
    });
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

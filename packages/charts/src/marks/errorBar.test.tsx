// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/errorBar.test.tsx
 * @input Uses vitest, @testing-library/react, Chart, bar, errorBar and line marks
 * @output Tests for an error bar that names its bar: whisker x against the
 *         rendered bar geometry for grouped bars, grouped stacks and single
 *         bars; identity per render; the category-center fallback and warning
 * @position Colocated test for marks/errorBar.tsx
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  expectTypeOf,
  type MockInstance,
} from 'vitest';
import {useEffect} from 'react';
import {render, act} from '@testing-library/react';
import {Chart} from '../Chart';
import {useChart} from '../ChartContext';
import {band} from './band';
import {bar} from './bar';
import {errorBar, type ErrorBarOptions} from './errorBar';
import {follow, type FollowedSeries} from './follow';
import {line} from './line';
import type {
  ChartPointerEvent,
  ResolvedPoint,
  SeriesContext,
  SeriesDef,
} from '../types';

const GROUPED = [
  {
    r: 'North',
    a: 20,
    aLo: 17,
    aHi: 23,
    b: 40,
    bLo: 36,
    bHi: 44,
    c: 62,
    cLo: 57,
    cHi: 67,
  },
  {
    r: 'South',
    a: 25,
    aLo: 22,
    aHi: 28,
    b: 45,
    bLo: 41,
    bHi: 49,
    c: 70,
    cLo: 65,
    cHi: 75,
  },
  {
    r: 'East',
    a: 18,
    aLo: 15,
    aHi: 21,
    b: 38,
    bLo: 34,
    bHi: 42,
    c: 58,
    cLo: 53,
    cHi: 63,
  },
];

// A numeric x axis: bars resolve no points on it.
const NUMERIC = [
  {t: 1, a: 20, aLo: 17, aHi: 23},
  {t: 2, a: 25, aLo: 22, aHi: 28},
  {t: 3, a: 18, aLo: 15, aHi: 21},
];

const STACKED = [
  {
    r: 'North',
    p: 20,
    q: 15,
    pqLo: 31,
    pqHi: 39,
    s: 30,
    t: 25,
    stLo: 50,
    stHi: 60,
  },
  {
    r: 'South',
    p: 22,
    q: 18,
    pqLo: 36,
    pqHi: 44,
    s: 32,
    t: 28,
    stLo: 55,
    stHi: 65,
  },
];

let resizeCallback: ResizeObserverCallback | undefined;
let warn: MockInstance<typeof console.warn>;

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
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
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

function chart(series: SeriesDef[], data: Record<string, unknown>[]) {
  return <Chart data={data} xKey="r" series={series} />;
}

function renderChart(
  series: SeriesDef[],
  data: Record<string, unknown>[] = GROUPED,
) {
  const utils = render(chart(series, data));
  reportWidth(600);
  return utils;
}

/** One group per series, in `series` order. */
function seriesGroups(container: HTMLElement): Element[] {
  return Array.from(container.querySelector('g[clip-path]')!.children);
}

/** Every x coordinate in a bar path's `d` attribute (M, H and Q commands). */
function pathXs(d: string): number[] {
  const xs: number[] = [];
  const tokens = d.match(/[MVHQZ]|-?[\d.]+/g) ?? [];
  let command = '';
  let args: number[] = [];
  const flush = () => {
    if (command === 'M' || command === 'H') {
      xs.push(args[0]);
    } else if (command === 'Q') {
      xs.push(args[0], args[2]);
    }
    args = [];
  };
  for (const token of tokens) {
    if (/[MVHQZ]/.test(token)) {
      flush();
      command = token;
    } else {
      args.push(Number(token));
    }
  }
  flush();
  return xs;
}

/**
 * The oracle: the horizontal center of each rendered bar path, the midpoint of
 * its smallest and largest x. It reads the bar's own geometry, not the error
 * bar's.
 */
function barCenters(group: Element): number[] {
  return Array.from(group.querySelectorAll('path')).map(path => {
    const xs = pathXs(path.getAttribute('d')!);
    return (Math.min(...xs) + Math.max(...xs)) / 2;
  });
}

/** The x of each whisker stem (the first line of each whisker), in row order. */
function whiskerXs(group: Element): number[] {
  return Array.from(group.querySelectorAll(':scope > g > g')).map(g =>
    Number(g.querySelector('line')!.getAttribute('x1')),
  );
}

function whiskerYs(group: Element): [number, number][] {
  return Array.from(group.querySelectorAll(':scope > g > g')).map(g => {
    const stem = g.querySelector('line')!;
    return [Number(stem.getAttribute('y1')), Number(stem.getAttribute('y2'))];
  });
}

function errorBarWarnings(): number {
  return warn.mock.calls.filter(
    call =>
      typeof call[0] === 'string' && call[0].startsWith('Chart: An error bar'),
  ).length;
}

function bandWarnings(): number {
  return warn.mock.calls.filter(
    call => typeof call[0] === 'string' && call[0].startsWith('Chart: A band'),
  ).length;
}

/** The center of each category: the midpoint of its outermost bar edges. */
function categoryCenters(groups: Element[]): number[] {
  const paths = groups.map(g => Array.from(g.querySelectorAll('path')));
  return paths[0].map((_, row) => {
    const xs = paths.flatMap(p => pathXs(p[row].getAttribute('d')!));
    return (Math.min(...xs) + Math.max(...xs)) / 2;
  });
}

describe('error bar linked to a bar: position', () => {
  it('draws each whisker on its own bar in a group of three', () => {
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const c = bar('c', {group: 'g'});
    const {container} = renderChart([
      a,
      b,
      c,
      errorBar({series: follow(a), high: 'aHi', low: 'aLo'}),
      errorBar({series: follow(b), high: 'bHi', low: 'bLo'}),
      errorBar({series: follow(c), high: 'cHi', low: 'cLo'}),
    ]);
    const groups = seriesGroups(container);
    for (let i = 0; i < 3; i++) {
      const centers = barCenters(groups[i]);
      const xs = whiskerXs(groups[i + 3]);
      expect(xs).toHaveLength(3);
      xs.forEach((x, row) => expect(x).toBeCloseTo(centers[row], 6));
    }
    // The three bars in a category are apart, so a whisker can tell them apart.
    const [aX, bX, cX] = [3, 4, 5].map(i => whiskerXs(groups[i])[0]);
    expect(aX).toBeLessThan(bX);
    expect(bX).toBeLessThan(cX);
    expect(warn).not.toHaveBeenCalled();
  });

  it('draws on its bar when it comes before the bar in series', () => {
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const {container} = renderChart([
      errorBar({series: follow(b), high: 'bHi', low: 'bLo'}),
      a,
      b,
    ]);
    const groups = seriesGroups(container);
    whiskerXs(groups[0]).forEach((x, row) =>
      expect(x).toBeCloseTo(barCenters(groups[2])[row], 6),
    );
  });

  it("draws on its stack in grouped stacks, at the segment's x, which is the stack's x", () => {
    const p = bar('p', {group: 'g', stack: 'one'});
    const q = bar('q', {group: 'g', stack: 'one'});
    const s = bar('s', {group: 'g', stack: 'two'});
    const t = bar('t', {group: 'g', stack: 'two'});
    const {container} = renderChart(
      [
        p,
        q,
        s,
        t,
        errorBar({series: follow(q), high: 'pqHi', low: 'pqLo'}),
        errorBar({series: follow(s), high: 'stHi', low: 'stLo'}),
      ],
      STACKED,
    );
    const groups = seriesGroups(container);
    // Segments of one stack share an x.
    expect(barCenters(groups[0])).toEqual(barCenters(groups[1]));
    expect(barCenters(groups[2])).toEqual(barCenters(groups[3]));
    whiskerXs(groups[4]).forEach((x, row) =>
      expect(x).toBeCloseTo(barCenters(groups[1])[row], 6),
    );
    whiskerXs(groups[5]).forEach((x, row) =>
      expect(x).toBeCloseTo(barCenters(groups[2])[row], 6),
    );
  });

  it('keeps the explicit high and low, with no stack offset', () => {
    const p = bar('p', {group: 'g', stack: 'one'});
    const q = bar('q', {group: 'g', stack: 'one'});
    const build = (linked: boolean) => [
      p,
      q,
      errorBar({
        ...(linked ? {series: follow(q)} : {}),
        high: 'pqHi',
        low: 'pqLo',
      }),
    ];
    const linked = renderChart(build(true), STACKED);
    const linkedYs = whiskerYs(seriesGroups(linked.container)[2]);
    linked.unmount();
    const plain = renderChart(build(false), STACKED);
    expect(linkedYs).toEqual(whiskerYs(seriesGroups(plain.container)[2]));
  });

  it('keeps its own color', () => {
    const a = bar('a', {color: '#123456'});
    const {container} = renderChart([
      a,
      errorBar({series: follow(a), high: 'aHi', low: 'aLo'}),
    ]);
    const stem = seriesGroups(container)[1].querySelector('line')!;
    expect(stem).toHaveAttribute('stroke', 'var(--color-text-primary)');
  });

  it('draws on a single bar where it drew before', () => {
    const a = bar('a');
    const linked = renderChart([
      a,
      errorBar({series: follow(a), high: 'aHi', low: 'aLo'}),
    ]);
    const groups = seriesGroups(linked.container);
    const linkedXs = whiskerXs(groups[1]);
    linkedXs.forEach((x, row) =>
      expect(x).toBeCloseTo(barCenters(groups[0])[row], 6),
    );
    linked.unmount();
    const plain = renderChart([bar('a'), errorBar({high: 'aHi', low: 'aLo'})]);
    expect(whiskerXs(seriesGroups(plain.container)[1])).toEqual(linkedXs);
  });
});

describe('error bar without series', () => {
  it('draws at the category center on grouped bars, as before', () => {
    const {container} = renderChart([
      bar('a', {group: 'g'}),
      bar('b', {group: 'g'}),
      errorBar({high: 'aHi', low: 'aLo'}),
    ]);
    const groups = seriesGroups(container);
    const centers = categoryCenters(groups.slice(0, 2));
    whiskerXs(groups[2]).forEach((x, row) =>
      expect(x).toBeCloseTo(centers[row], 6),
    );
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('error bar linked to a bar: broken links', () => {
  function expectCategoryCenter(container: HTMLElement, barCount: number) {
    const groups = seriesGroups(container);
    const centers = categoryCenters(groups.slice(0, barCount));
    whiskerXs(groups[groups.length - 1]).forEach((x, row) =>
      expect(x).toBeCloseTo(centers[row], 6),
    );
  }

  it('draws at the category center and warns once when its bar was built again', () => {
    const oldA = bar('a', {group: 'g'});
    const whiskers = errorBar({series: follow(oldA), high: 'aHi', low: 'aLo'});
    const {container, rerender} = renderChart([
      oldA,
      bar('b', {group: 'g'}),
      whiskers,
    ]);
    const groups = seriesGroups(container);
    expect(whiskerXs(groups[2])[0]).toBeCloseTo(barCenters(groups[0])[0], 6);

    rerender(
      chart(
        [bar('a', {group: 'g'}), bar('b', {group: 'g'}), whiskers],
        GROUPED,
      ),
    );
    expectCategoryCenter(container, 2);
    rerender(
      chart(
        [bar('a', {group: 'g'}), bar('b', {group: 'g'}), whiskers],
        GROUPED,
      ),
    );
    expect(errorBarWarnings()).toBe(1);
  });

  it('draws at the category center when its bar belongs to another chart', () => {
    const foreign = bar('a', {group: 'g'});
    const {container} = renderChart([
      bar('a', {group: 'g'}),
      bar('b', {group: 'g'}),
      errorBar({series: follow(foreign), high: 'aHi', low: 'aLo'}),
    ]);
    expectCategoryCenter(container, 2);
    expect(errorBarWarnings()).toBe(1);
  });

  it('takes no link into a copy retyped as another mark', () => {
    const a = bar('a', {group: 'g'});
    const linked = errorBar({series: follow(a), high: 'aHi', low: 'aLo'});
    const retyped: SeriesDef = {...linked, type: 'custom'};
    const {container} = renderChart([a, bar('b', {group: 'g'}), retyped]);
    expectCategoryCenter(container, 2);
    expect(warn).not.toHaveBeenCalled();
  });

  it('draws at the category center and warns for a line', () => {
    const owner = line('a');
    const {container} = renderChart([
      bar('b', {group: 'g'}),
      bar('c', {group: 'g'}),
      owner,
      errorBar({series: follow(owner), high: 'aHi', low: 'aLo'}),
    ]);
    expectCategoryCenter(container, 2);
    expect(errorBarWarnings()).toBe(1);
  });

  it('draws on a cloned definition that has the bar type', () => {
    const cloned: SeriesDef = {...bar('a', {group: 'g'})};
    const {container} = renderChart([
      bar('b', {group: 'g'}),
      bar('c', {group: 'g'}),
      cloned,
      errorBar({series: follow(cloned), high: 'aHi', low: 'aLo'}),
    ]);
    const groups = seriesGroups(container);
    whiskerXs(groups[3]).forEach((x, row) =>
      expect(x).toBeCloseTo(barCenters(groups[2])[row], 6),
    );
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('error bar link diagnostics: development and production builds', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock('@astryxdesign/core/hooks');
    vi.doUnmock('@astryxdesign/core/utils');
    vi.resetModules();
  });

  /**
   * Loads the chart modules again under `nodeEnv`, with Core's two
   * diagnostics replaced by spies. Renders an error bar whose bar is missing
   * and an error bar whose series is a plain bar definition, and returns the
   * whisker x of each, with the category centers.
   */
  async function renderBuild(nodeEnv: 'development' | 'production') {
    vi.stubEnv('NODE_ENV', nodeEnv);
    vi.resetModules();
    const useDevWarning = vi.fn();
    const warnOnce = vi.fn();
    vi.doMock('@astryxdesign/core/hooks', async importOriginal => ({
      ...(await importOriginal<object>()),
      useDevWarning,
    }));
    vi.doMock('@astryxdesign/core/utils', async importOriginal => ({
      ...(await importOriginal<object>()),
      warnOnce,
    }));
    const [chartModule, barModule, errorBarModule, followModule] =
      await Promise.all([
        import('../Chart'),
        import('./bar'),
        import('./errorBar'),
        import('./follow'),
      ]);
    const owner = barModule.bar('a', {group: 'g'});
    const series = [
      owner,
      barModule.bar('b', {group: 'g'}),
      errorBarModule.errorBar({
        series: followModule.follow(barModule.bar('a', {group: 'g'})),
        high: 'aHi',
        low: 'aLo',
      }),
      errorBarModule.errorBar({
        series: owner as never,
        high: 'aHi',
        low: 'aLo',
      }),
    ];
    const {container} = render(
      <chartModule.Chart data={GROUPED} xKey="r" series={series} />,
    );
    reportWidth(600);
    const groups = seriesGroups(container);
    return {
      useDevWarning,
      warnOnce,
      centers: categoryCenters(groups.slice(0, 2)),
      xs: [whiskerXs(groups[2]), whiskerXs(groups[3])],
    };
  }

  it('warns in development', async () => {
    const {useDevWarning, warnOnce, centers, xs} =
      await renderBuild('development');
    for (const whiskers of xs) {
      whiskers.forEach((x, row) => expect(x).toBeCloseTo(centers[row], 6));
    }
    expect(warnOnce).toHaveBeenCalledTimes(1);
    expect(warnOnce).toHaveBeenCalledWith(
      'charts/errorBar/series-not-follow-handle',
      'errorBar',
      'series takes follow(bar).',
    );
    expect(useDevWarning).toHaveBeenCalledWith(
      'Chart',
      expect.stringMatching(/^An error bar follows a series that is not a bar/),
      true,
    );
  });

  it('warns nothing in production and draws at the same x', async () => {
    const development = await renderBuild('development');
    vi.unstubAllEnvs();
    const {useDevWarning, warnOnce, xs} = await renderBuild('production');
    expect(xs).toEqual(development.xs);
    expect(warnOnce).not.toHaveBeenCalled();
    expect(useDevWarning).not.toHaveBeenCalled();
  });
});

describe('error bar with a bar definition as series', () => {
  function stemsAt(series: SeriesDef[]) {
    const {container, unmount} = renderChart(series);
    const groups = seriesGroups(container);
    const xs = whiskerXs(groups[groups.length - 1]);
    unmount();
    return xs;
  }

  /** Fresh loads of the marks and the Core warning module, per test. */
  async function freshMarks() {
    vi.resetModules();
    const [{errorBar: errorBarOf}, {band: bandOf}] = await Promise.all([
      import('./errorBar'),
      import('./band'),
    ]);
    return {errorBarOf, bandOf};
  }

  it.each([
    ['a bar definition', (owner: SeriesDef) => owner],
    ['a look-alike object', () => ({attach() {}})],
    ['null', () => null],
    ['false', () => false],
    ['zero', () => 0],
    ['an empty string', () => ''],
  ])(
    'draws at its own x and warns when series is %s',
    async (_, makeSeries) => {
      const {errorBarOf} = await freshMarks();
      const a = bar('a', {group: 'g'});
      const b = bar('b', {group: 'g'});
      const plain = stemsAt([a, b, errorBar({high: 'aHi', low: 'aLo'})]);
      const a2 = bar('a', {group: 'g'});
      const xs = stemsAt([
        a2,
        bar('b', {group: 'g'}),
        errorBarOf({series: makeSeries(a2) as never, high: 'aHi', low: 'aLo'}),
      ]);
      expect(xs).toEqual(plain);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toBe('errorBar: series takes follow(bar).');
    },
  );

  it('warns once for a misused error bar and once for a misused band, on their own', async () => {
    const {errorBarOf, bandOf} = await freshMarks();
    const a = bar('a', {group: 'g'});
    const trend = line('c');
    const misusedBar = () =>
      errorBarOf({series: a as never, high: 'aHi', low: 'aLo'});
    const misusedBand = () =>
      bandOf({series: trend as never, upper: 'aHi', lower: 'aLo'});
    const {rerender} = renderChart([
      a,
      trend,
      misusedBand(),
      misusedBar(),
      misusedBar(),
    ]);
    rerender(chart([a, trend, misusedBand(), misusedBar()], GROUPED));
    expect(warn.mock.calls.map(call => call[0])).toEqual([
      'band: series takes follow(line).',
      'errorBar: series takes follow(bar).',
    ]);
  });

  it('draws on its bar with a handle from a copied follow()', async () => {
    vi.resetModules();
    const {follow: copiedFollow} = await import('./follow');
    expect(copiedFollow).not.toBe(follow);
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const {container} = renderChart([
      a,
      b,
      errorBar({series: copiedFollow(a), high: 'aHi', low: 'aLo'}),
    ]);
    const groups = seriesGroups(container);
    whiskerXs(groups[2]).forEach((x, row) =>
      expect(x).toBeCloseTo(barCenters(groups[0])[row], 6),
    );
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('error bar on a numeric x axis', () => {
  function stemsOn(series: SeriesDef[]) {
    const utils = render(<Chart data={NUMERIC} xKey="t" series={series} />);
    reportWidth(600);
    const groups = seriesGroups(utils.container);
    const xs = whiskerXs(groups[groups.length - 1]);
    utils.unmount();
    return xs;
  }

  it('keeps its data x and does not warn when its bar resolves no points', () => {
    const plain = stemsOn([bar('a'), errorBar({high: 'aHi', low: 'aLo'})]);
    const a = bar('a');
    const linked = stemsOn([
      a,
      errorBar({series: follow(a), high: 'aHi', low: 'aLo'}),
    ]);
    expect(plain).toHaveLength(3);
    expect(new Set(plain).size).toBe(3);
    expect(linked).toEqual(plain);
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps its data x and warns when it names a line', () => {
    const plain = stemsOn([line('a'), errorBar({high: 'aHi', low: 'aLo'})]);
    const owner = line('a');
    const unsupported = stemsOn([
      owner,
      errorBar({series: follow(owner), high: 'aHi', low: 'aLo'}),
    ]);
    expect(unsupported).toEqual(plain);
    expect(errorBarWarnings()).toBe(1);
  });
});

describe('error bar linked to a bar: paint only', () => {
  // jsdom has no SVG geometry: an identity transform maps client x to plot x.
  const svgProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => unknown;
  };
  const svgRootProto = SVGSVGElement.prototype as unknown as {
    createSVGPoint?: () => unknown;
  };
  beforeEach(() => {
    svgProto.getScreenCTM = () => ({inverse: () => ({})});
    svgRootProto.createSVGPoint = () => {
      const point = {
        x: 0,
        y: 0,
        matrixTransform: () => ({x: point.x, y: point.y}),
      };
      return point;
    };
  });
  afterEach(() => {
    delete svgProto.getScreenCTM;
    delete svgRootProto.createSVGPoint;
  });

  function Probe({
    onResolved,
    onEvent,
  }: {
    onResolved: (resolved: Map<string, ResolvedPoint[]>) => void;
    onEvent: (event: ChartPointerEvent) => void;
  }) {
    const chartContext = useChart();
    onResolved(chartContext.resolved);
    // Subscribes to the chart's pointer stream, an external event source.
    useEffect(() => chartContext.onPointer(onEvent), [chartContext, onEvent]);
    return null;
  }

  /**
   * Hovers at bar b's center with the error bar listed first, before its bar.
   * With `spreadWrapped`, the chart gets a spread copy of the error bar with a
   * wrapped render, which layout gives its own uid.
   */
  function hoverAtBarB(linked: boolean, spreadWrapped = false) {
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const whiskers = errorBar({
      ...(linked ? {series: follow(b)} : {}),
      high: 'bHi',
      low: 'bLo',
    });
    const series = [
      spreadWrapped
        ? {
            ...whiskers,
            render: (points: ResolvedPoint[], ctx: SeriesContext) => (
              <g data-testid="spread-wrapped-error-bar">
                {whiskers.render(points, ctx)}
              </g>
            ),
          }
        : whiskers,
      a,
      b,
    ];
    const events: ChartPointerEvent[] = [];
    let resolved = new Map<string, ResolvedPoint[]>();
    const utils = render(
      <Chart
        data={GROUPED}
        xKey="r"
        series={series}
        interactions={
          <Probe
            onResolved={value => {
              resolved = value;
            }}
            onEvent={event => events.push(event)}
          />
        }
      />,
    );
    reportWidth(600);
    const groups = seriesGroups(utils.container);
    const centers = barCenters(groups[2]);
    const target = centers[0];
    const layer = utils.container.querySelector(
      'svg > g > rect[fill="transparent"]',
    )!;
    act(() => {
      layer.dispatchEvent(
        new MouseEvent('pointermove', {
          bubbles: true,
          clientX: target,
          clientY: 10,
        }),
      );
    });
    const painted = whiskerXs(
      spreadWrapped ? utils.getByTestId('spread-wrapped-error-bar') : groups[0],
    );
    utils.unmount();
    return {target, centers, event: events.at(-1), resolved, painted};
  }

  it('moves the painted whisker but not the pointer stream or the chart context', () => {
    const plain = hoverAtBarB(false);
    const linked = hoverAtBarB(true);
    // Paint follows the link.
    expect(linked.painted[0]).toBeCloseTo(linked.target, 6);
    expect(plain.painted[0]).not.toBeCloseTo(plain.target, 1);
    // The pointer event and the context are the same with and without it.
    expect(plain.event).toBeDefined();
    expect(plain.event!.nearest!.seriesKey).toBe('2:b');
    expect(linked.event).toEqual(plain.event);
    expect(linked.resolved).toEqual(plain.resolved);
  });

  it('draws a spread-wrapped copy on its bar, and keeps the pointer stream and the chart context', () => {
    const plain = hoverAtBarB(false);
    const copied = hoverAtBarB(true, true);
    // Each copied whisker sits at the center of bar b's rendered path.
    expect(copied.painted).toHaveLength(copied.centers.length);
    copied.painted.forEach((x, row) =>
      expect(x).toBeCloseTo(copied.centers[row], 6),
    );
    expect(copied.event).toEqual(plain.event);
    expect(copied.resolved).toEqual(plain.resolved);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('error bar and band links in one chart', () => {
  const MIXED = GROUPED.map(row => ({...row, hi: row.a + 5, lo: row.a - 5}));

  it('resolves each link by its own kind, with no warning', () => {
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const trend = line('c', {color: '#abcdef'});
    const {container} = renderChart(
      [
        a,
        b,
        trend,
        band({series: follow(trend), upper: 'hi', lower: 'lo'}),
        errorBar({series: follow(a), high: 'aHi', low: 'aLo'}),
      ],
      MIXED,
    );
    const groups = seriesGroups(container);
    expect(groups[3].querySelector('path')).toHaveAttribute('fill', '#abcdef');
    whiskerXs(groups[4]).forEach((x, row) =>
      expect(x).toBeCloseTo(barCenters(groups[0])[row], 6),
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once for each kind, also when the second kind breaks on a later render', () => {
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const trend = line('c');
    const staleBand = band({
      series: follow(line('c')),
      upper: 'hi',
      lower: 'lo',
    });
    const linkedBar = errorBar({series: follow(a), high: 'aHi', low: 'aLo'});
    const {rerender} = renderChart([a, b, trend, staleBand, linkedBar], MIXED);
    expect(bandWarnings()).toBe(1);
    expect(errorBarWarnings()).toBe(0);
    const staleBar = errorBar({
      series: follow(bar('a')),
      high: 'aHi',
      low: 'aLo',
    });
    rerender(chart([a, b, trend, staleBand, staleBar], MIXED));
    expect(bandWarnings()).toBe(1);
    expect(errorBarWarnings()).toBe(1);
    rerender(chart([a, b, trend, staleBand, staleBar], MIXED));
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('does not move a band that names a bar, and warns as a band', () => {
    const a = bar('a', {group: 'g'});
    const b = bar('b', {group: 'g'});
    const plain = renderChart([a, b, band({upper: 'hi', lower: 'lo'})], MIXED);
    const plainPath = seriesGroups(plain.container)[2]
      .querySelector('path')!
      .getAttribute('d');
    plain.unmount();
    const a2 = bar('a', {group: 'g'});
    const {container} = renderChart(
      [
        a2,
        bar('b', {group: 'g'}),
        band({series: follow(a2), upper: 'hi', lower: 'lo'}),
      ],
      MIXED,
    );
    const linkedBand = seriesGroups(container)[2].querySelector('path')!;
    expect(linkedBand.getAttribute('d')).toBe(plainPath);
    expect(linkedBand).toHaveAttribute('fill', 'var(--color-accent)');
    expect(errorBarWarnings()).toBe(0);
    expect(bandWarnings()).toBe(1);
  });
});

// Type assertions: the TypeScript compiler checks these, not the test runner.
describe('ErrorBarOptions', () => {
  it('takes only what follow() returns as series', () => {
    const a = bar('a');
    expectTypeOf<{
      series: string;
      high: string;
      low: string;
    }>().not.toMatchTypeOf<ErrorBarOptions>();
    expectTypeOf<{
      series: SeriesDef;
      high: string;
      low: string;
    }>().not.toMatchTypeOf<ErrorBarOptions>();
    expectTypeOf<{
      series: FollowedSeries;
      high: string;
      low: string;
      color: string;
    }>().toMatchTypeOf<ErrorBarOptions>();
    // @ts-expect-error An error bar follows its bar through follow(), not by key.
    errorBar({series: 'a', high: 'aHi', low: 'aLo'});
    // @ts-expect-error series takes follow(bar), not the bar definition.
    errorBar({series: a, high: 'aHi', low: 'aLo'});
    // @ts-expect-error A look-alike object is not a handle from follow().
    errorBar({series: {attach() {}}, high: 'aHi', low: 'aLo'});
  });
});

describe('error bar linked to a bar on a time axis', () => {
  it('paints each whisker on its own stack in grouped stacks', () => {
    const p = bar('p', {group: 'g', stack: 'one'});
    const q = bar('q', {group: 'g', stack: 'one'});
    const s = bar('s', {group: 'g', stack: 'two'});
    const t = bar('t', {group: 'g', stack: 'two'});
    const timed = STACKED.map((row, i) => ({
      ...row,
      r: Date.UTC(2024, 0, 1 + 2 * i),
    }));
    const {container} = render(
      <Chart
        data={timed}
        xKey="r"
        xScaleType="time"
        series={[
          p,
          q,
          s,
          t,
          errorBar({series: follow(q), high: 'pqHi', low: 'pqLo'}),
          errorBar({series: follow(s), high: 'stHi', low: 'stLo'}),
        ]}
      />,
    );
    reportWidth(600);
    const groups = seriesGroups(container);
    const oneCenters = barCenters(groups[1]);
    const twoCenters = barCenters(groups[2]);
    // The two stacks of a group sit apart, each off the instant.
    oneCenters.forEach((x, row) => expect(x).toBeLessThan(twoCenters[row]));
    whiskerXs(groups[4]).forEach((x, row) =>
      expect(x).toBeCloseTo(oneCenters[row], 6),
    );
    whiskerXs(groups[5]).forEach((x, row) =>
      expect(x).toBeCloseTo(twoCenters[row], 6),
    );
    expect(warn).not.toHaveBeenCalled();
  });
});

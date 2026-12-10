// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/band.test.tsx
 * @input Uses vitest, @testing-library/react, Theme, Chart, band and line marks
 * @output Tests for a band that names its line: exact paint per theme and mode,
 *         identity per render, the standalone fallback with its warning, and
 *         the surfaces the link leaves unchanged
 * @position Colocated test for marks/band.tsx
 */

import {type ReactNode, useContext} from 'react';
import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
  expectTypeOf,
  type MockInstance,
} from 'vitest';
import {render, act, within, screen} from '@testing-library/react';
import {Theme, defineTheme} from '@astryxdesign/core';
import {Chart} from '../Chart';
import {deriveLegendItems} from '../legend';
import {deriveTooltipSeriesValues} from '../tooltip';
import {ChartValueTextContext} from '../ChartContext';
import type {ValueTextContext} from '../valueText';
import {band, type BandOptions} from './band';
import {follow, type FollowedSeries} from './follow';
import {bar} from './bar';
import {line} from './line';
import {area} from './area';
import {dotGL} from './dotGL';
import type {SeriesDef} from '../types';
import {linkHook} from './linkHook';

// The oracle: each palette token gets a distinct literal per mode in a test
// theme, so an expected paint is the literal the theme assigns to that token.
// Slot order is the categorical token order: blue, orange, purple.
const PALETTE_THEME = defineTheme({
  name: 'band-link-test',
  tokens: {
    '--color-data-categorical-blue': 'light-dark(#101001, #202001)',
    '--color-data-categorical-orange': 'light-dark(#101002, #202002)',
    '--color-data-categorical-purple': 'light-dark(#101003, #202003)',
  },
});
const LIGHT = ['#101001', '#101002', '#101003'];
const DARK = ['#202001', '#202002', '#202003'];

const OTHER_THEME = defineTheme({
  name: 'band-link-test-other',
  tokens: {
    '--color-data-categorical-blue': 'light-dark(#303001, #404001)',
  },
});

/** The documented fallback series color of a standalone band. */
const FALLBACK = 'var(--color-accent)';

const DATA = [
  {m: 'A', a: 4, b: 3, hi: 6, lo: 2, hi2: 7, lo2: 1},
  {m: 'B', a: 7, b: 5, hi: 9, lo: 5, hi2: 10, lo2: 4},
  {m: 'C', a: 2, b: 6, hi: 4, lo: 1, hi2: 5, lo2: 0},
];

// Each test theme warns once that it injects styles at runtime. Mount both
// before the spy starts, so a test can assert that the chart warns nothing.
beforeAll(() => {
  const silence = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
    <>
      <Theme theme={PALETTE_THEME} mode="light">
        <span />
      </Theme>
      <Theme theme={OTHER_THEME} mode="light">
        <span />
      </Theme>
    </>,
  ).unmount();
  silence.mockRestore();
});

let resizeCallback: ResizeObserverCallback | undefined;
let warn: MockInstance<typeof console.warn>;

// jsdom has no WebGL and no SVG geometry API. A null context and a null CTM
// let a WebGL owner mount and draw nothing.
const canvasProto = HTMLCanvasElement.prototype;
const svgProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};
let originalGetContext: typeof canvasProto.getContext;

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
  originalGetContext = canvasProto.getContext;
  canvasProto.getContext = (() =>
    null) as unknown as typeof canvasProto.getContext;
  svgProto.getScreenCTM = () => null;
});

afterEach(() => {
  canvasProto.getContext = originalGetContext;
  delete svgProto.getScreenCTM;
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

function chart(
  series: SeriesDef[],
  {
    mode = 'light',
    theme = PALETTE_THEME,
    extra,
  }: {
    mode?: 'light' | 'dark';
    theme?: typeof PALETTE_THEME;
    extra?: Partial<React.ComponentProps<typeof Chart>>;
  } = {},
): ReactNode {
  return (
    <Theme theme={theme} mode={mode}>
      <Chart data={DATA} xKey="m" series={series} {...extra} />
    </Theme>
  );
}

function renderChart(...args: Parameters<typeof chart>) {
  const utils = render(chart(...args));
  reportWidth(600);
  return utils;
}

/** One group per series, in `series` order. */
function seriesGroups(container: HTMLElement): Element[] {
  return Array.from(container.querySelector('g[clip-path]')!.children);
}

function bandFill(group: Element): string | null {
  return group.querySelector('path[fill-opacity]')!.getAttribute('fill');
}

function lineStroke(group: Element): string | null {
  return group.querySelector('path[stroke]')!.getAttribute('stroke');
}

function bandWarnings(): number {
  return warn.mock.calls.filter(
    call => typeof call[0] === 'string' && call[0].startsWith('Chart: A band'),
  ).length;
}

describe('band linked to a line: paint', () => {
  it('paints with the palette color of its line', () => {
    const owner = line('a');
    const {container} = renderChart([
      owner,
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
    ]);
    const [lineGroup, bandGroup] = seriesGroups(container);
    expect(lineStroke(lineGroup)).toBe(LIGHT[0]);
    expect(bandFill(bandGroup)).toBe(LIGHT[0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('paints with the explicit color of its line', () => {
    const owner = line('a', {color: '#abcdef'});
    const {container} = renderChart([
      owner,
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
    ]);
    expect(bandFill(seriesGroups(container)[1])).toBe('#abcdef');
    expect(warn).not.toHaveBeenCalled();
  });

  it('takes the dark palette color in dark mode', () => {
    const owner = line('a');
    const {container} = renderChart(
      [owner, band({series: follow(owner), upper: 'hi', lower: 'lo'})],
      {mode: 'dark'},
    );
    expect(bandFill(seriesGroups(container)[1])).toBe(DARK[0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('follows its line to a new palette slot and a new theme', () => {
    const build = (lead: boolean) => {
      const owner = line('a');
      const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
      return lead ? [line('b'), owner, linked] : [owner, line('b'), linked];
    };
    const {container, rerender} = renderChart(build(true));
    expect(bandFill(seriesGroups(container)[2])).toBe(LIGHT[1]);

    rerender(chart(build(false)));
    expect(bandFill(seriesGroups(container)[2])).toBe(LIGHT[0]);

    rerender(chart(build(false), {theme: OTHER_THEME}));
    expect(bandFill(seriesGroups(container)[2])).toBe('#303001');
    expect(warn).not.toHaveBeenCalled();
  });

  it('follows a theme change without a new series array', () => {
    const owner = line('a');
    const series = [
      owner,
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
    ];
    const {container, rerender} = renderChart(series);
    expect(bandFill(seriesGroups(container)[1])).toBe(LIGHT[0]);
    rerender(chart(series, {theme: OTHER_THEME}));
    expect(bandFill(seriesGroups(container)[1])).toBe('#303001');
    expect(warn).not.toHaveBeenCalled();
  });

  it('paints with its line when it comes before the line, and paints under it', () => {
    const owner = line('a');
    const {container} = renderChart([
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
      owner,
    ]);
    const [bandGroup, lineGroup] = seriesGroups(container);
    expect(bandFill(bandGroup)).toBe(LIGHT[0]);
    expect(lineStroke(lineGroup)).toBe(LIGHT[0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('paints the fallback color for a blank-color line, which takes no palette slot', () => {
    const owner = line('a', {color: ''});
    const {container} = renderChart([
      owner,
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
      line('b'),
    ]);
    const [lineGroup, bandGroup, otherGroup] = seriesGroups(container);
    expect(lineStroke(lineGroup)).toBe(FALLBACK);
    expect(bandFill(bandGroup)).toBe(FALLBACK);
    expect(lineStroke(otherGroup)).toBe(LIGHT[0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('gives nested bands the same color and their own opacities', () => {
    const owner = line('a');
    const {container} = renderChart([
      band({series: follow(owner), upper: 'hi2', lower: 'lo2', opacity: 0.1}),
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
      owner,
    ]);
    const [outer, inner] = seriesGroups(container).map(g =>
      g.querySelector('path[fill-opacity]'),
    );
    expect(outer).toHaveAttribute('fill', LIGHT[0]);
    expect(outer).toHaveAttribute('fill-opacity', '0.1');
    expect(inner).toHaveAttribute('fill', LIGHT[0]);
    expect(inner).toHaveAttribute('fill-opacity', '0.15');
    expect(warn).not.toHaveBeenCalled();
  });

  it('takes no palette slot', () => {
    const owner = line('a');
    const {container} = renderChart([
      owner,
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
      line('b'),
    ]);
    expect(lineStroke(seriesGroups(container)[2])).toBe(LIGHT[1]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('links by identity when two lines read the same data key', () => {
    const first = line('a');
    const second = line('a');
    const {container} = renderChart([
      first,
      second,
      band({series: follow(second), upper: 'hi', lower: 'lo'}),
    ]);
    expect(bandFill(seriesGroups(container)[2])).toBe(LIGHT[1]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('band linked to a line: broken links', () => {
  it('paints standalone and warns once when its line was built again', () => {
    const oldOwner = line('a');
    const linked = band({series: follow(oldOwner), upper: 'hi', lower: 'lo'});
    const {container, rerender} = renderChart([oldOwner, linked]);
    expect(bandFill(seriesGroups(container)[1])).toBe(LIGHT[0]);

    // The old line still holds its palette color from the first render.
    rerender(chart([line('b'), line('a'), linked]));
    expect(oldOwner._resolvedColor).toBe(LIGHT[0]);
    expect(bandFill(seriesGroups(container)[2])).toBe(FALLBACK);

    rerender(chart([line('b'), line('a'), linked]));
    expect(bandWarnings()).toBe(1);
  });

  it('paints standalone when its line is removed from the series', () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const {container, rerender} = renderChart([owner, linked]);
    rerender(chart([linked]));
    expect(owner._resolvedColor).toBe(LIGHT[0]);
    expect(bandFill(seriesGroups(container)[0])).toBe(FALLBACK);
    expect(bandWarnings()).toBe(1);
  });

  it.each([
    ['a bar with a color accessor', () => bar('a', {color: () => '#ff0000'})],
    ['a WebGL dot series', () => dotGL('a', {color: '#4f46e5'})],
    ['an area', () => area('a')],
  ])('paints standalone and warns for %s', (_name, makeOwner) => {
    const owner = makeOwner();
    const {container} = renderChart([
      owner,
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
    ]);
    expect(bandFill(seriesGroups(container)[1])).toBe(FALLBACK);
    expect(bandWarnings()).toBe(1);
  });

  it('paints with the color of a cloned definition that has the line type', () => {
    const cloned: SeriesDef = {...line('a', {color: '#00ff00'})};
    const {container} = renderChart([
      cloned,
      band({series: follow(cloned), upper: 'hi', lower: 'lo'}),
    ]);
    expect(lineStroke(seriesGroups(container)[0])).toBe('#00ff00');
    expect(bandFill(seriesGroups(container)[1])).toBe('#00ff00');
    expect(warn).not.toHaveBeenCalled();
  });

  it('ignores a color passed beside series, also when its line is absent', () => {
    const owner = line('a', {color: '#abcdef'});
    const both = {
      series: follow(owner),
      color: '#ff0000',
      upper: 'hi',
      lower: 'lo',
    };
    const {container, rerender} = renderChart([owner, band(both as never)]);
    expect(bandFill(seriesGroups(container)[1])).toBe('#abcdef');
    expect(warn).not.toHaveBeenCalled();
    rerender(chart([band(both as never)]));
    expect(bandFill(seriesGroups(container)[0])).toBe(FALLBACK);
    expect(bandWarnings()).toBe(1);
  });

  /**
   * A fresh load of band() and the Core warning module, so the once-per-page
   * warning state does not depend on test order.
   */
  async function freshBand(): Promise<typeof band> {
    vi.resetModules();
    return (await import('./band')).band;
  }

  it.each([
    ['a line definition', (owner: SeriesDef) => owner],
    ['a look-alike object', () => ({attach() {}})],
    ['null', () => null],
    ['false', () => false],
    ['zero', () => 0],
    ['an empty string', () => ''],
  ])(
    'paints the fallback color, ignores color and warns when series is %s',
    async (_, makeSeries) => {
      const bandOf = await freshBand();
      const owner = line('a', {color: '#abcdef'});
      const {container} = renderChart([
        owner,
        bandOf({
          series: makeSeries(owner) as never,
          color: '#123456',
          upper: 'hi',
          lower: 'lo',
        } as never),
      ]);
      expect(bandFill(seriesGroups(container)[1])).toBe(FALLBACK);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toBe('band: series takes follow(line).');
    },
  );

  it('warns once per page for repeated misuse, and falls back every time', async () => {
    const bandOf = await freshBand();
    const owner = line('a');
    const misused = () =>
      bandOf({series: owner as never, upper: 'hi', lower: 'lo'});
    const {container, rerender} = renderChart([owner, misused(), misused()]);
    rerender(chart([owner, misused(), misused()]));
    const [, first, second] = seriesGroups(container);
    expect(bandFill(first)).toBe(FALLBACK);
    expect(bandFill(second)).toBe(FALLBACK);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('treats series: undefined as absent and paints its color', () => {
    const {container} = renderChart([
      line('a'),
      band({series: undefined, color: '#123456', upper: 'hi', lower: 'lo'}),
    ]);
    expect(bandFill(seriesGroups(container)[1])).toBe('#123456');
    expect(warn).not.toHaveBeenCalled();
  });

  it('does not warn for a band without series', () => {
    renderChart([line('a'), band({upper: 'hi', lower: 'lo'})]);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('band link diagnostics: development and production builds', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock('@astryxdesign/core/hooks');
    vi.doUnmock('@astryxdesign/core/utils');
    vi.resetModules();
  });

  /**
   * Loads the chart modules again under `nodeEnv`, with Core's two
   * diagnostics replaced by spies. Renders a band whose line is missing and a
   * band whose series is a plain line definition, and returns their fills.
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
    const [core, chartModule, bandModule, followModule, lineModule] =
      await Promise.all([
        import('@astryxdesign/core'),
        import('../Chart'),
        import('./band'),
        import('./follow'),
        import('./line'),
      ]);
    const owner = lineModule.line('a');
    const series = [
      owner,
      bandModule.band({
        series: followModule.follow(lineModule.line('b')),
        upper: 'hi',
        lower: 'lo',
      }),
      bandModule.band({series: owner as never, upper: 'hi', lower: 'lo'}),
    ];
    const {container} = render(
      <core.Theme theme={PALETTE_THEME} mode="light">
        <chartModule.Chart data={DATA} xKey="m" series={series} />
      </core.Theme>,
    );
    reportWidth(600);
    const [, missing, misused] = seriesGroups(container);
    return {
      useDevWarning,
      warnOnce,
      fills: [bandFill(missing), bandFill(misused)],
    };
  }

  it('warns in development', async () => {
    const {useDevWarning, warnOnce, fills} = await renderBuild('development');
    expect(fills).toEqual([FALLBACK, FALLBACK]);
    expect(warnOnce).toHaveBeenCalledTimes(1);
    expect(warnOnce).toHaveBeenCalledWith(
      'charts/band/series-not-follow-handle',
      'band',
      'series takes follow(line).',
    );
    expect(useDevWarning).toHaveBeenCalledWith(
      'Chart',
      expect.stringMatching(/^A band follows a series that is not a line/),
      true,
    );
  });

  it('warns nothing in production and paints the same fallback', async () => {
    const {useDevWarning, warnOnce, fills} = await renderBuild('production');
    expect(fills).toEqual([FALLBACK, FALLBACK]);
    expect(warnOnce).not.toHaveBeenCalled();
    expect(useDevWarning).not.toHaveBeenCalled();
  });
});

describe('band linked to a line: render path', () => {
  it("runs the band's own render, wrapped or not, with the line's color", () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const original = linked.render;
    linked.render = (resolved, ctx) => (
      <g data-testid="wrapped-band">{original(resolved, ctx)}</g>
    );
    const {container} = renderChart([owner, linked]);
    const wrapped = screen.getByTestId('wrapped-band');
    expect(wrapped.querySelector('path')).toHaveAttribute('fill', LIGHT[0]);
    expect(seriesGroups(container)[1].contains(wrapped)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("paints a copied linked band with its line's color", () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const {container} = renderChart([owner, {...linked}]);
    expect(bandFill(seriesGroups(container)[1])).toBe(LIGHT[0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('paints a copied band whose line is absent with the fallback color, and warns', () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const {container} = renderChart([line('b'), {...linked}]);
    expect(bandFill(seriesGroups(container)[1])).toBe(FALLBACK);
    expect(bandWarnings()).toBe(1);
  });

  it('takes no link into a copy retyped as another mark', () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const retyped: SeriesDef = {...linked, type: 'custom'};
    const {container} = renderChart([owner, retyped]);
    expect(bandFill(seriesGroups(container)[1])).toBe(FALLBACK);
    expect(warn).not.toHaveBeenCalled();
  });

  it('takes no link from a prototype', () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const inheriting = Object.create(linked) as SeriesDef;
    const {container} = renderChart([owner, inheriting]);
    expect(bandFill(seriesGroups(container)[1])).toBe(FALLBACK);
    expect(warn).not.toHaveBeenCalled();
  });

  it("runs a spread-wrapped render with the line's color", () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const wrappedBand: SeriesDef = {
      ...linked,
      render: (resolved, ctx) => (
        <g data-testid="spread-wrapped-band">{linked.render(resolved, ctx)}</g>
      ),
    };
    const {container} = renderChart([owner, wrappedBand]);
    const wrapped = screen.getByTestId('spread-wrapped-band');
    expect(wrapped.querySelector('path')).toHaveAttribute('fill', LIGHT[0]);
    expect(seriesGroups(container)[1].contains(wrapped)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('band linked to a line: link resolver', () => {
  it('is installed by follow() when a band records a link, and resolves nothing for a series with no link', () => {
    const owner = line('a');
    band({series: follow(owner), upper: 'hi', lower: 'lo'});
    expect(linkHook.resolve).toBeTypeOf('function');
    const unlinked = [line('a'), band({upper: 'hi', lower: 'lo'})];
    expect(linkHook.resolve!(unlinked, new Map())).toBeUndefined();
  });
});

describe('band without series', () => {
  it('paints its color, else the fallback color', () => {
    const {container} = renderChart([
      line('a'),
      band({upper: 'hi', lower: 'lo', color: '#123456'}),
      band({upper: 'hi2', lower: 'lo2'}),
    ]);
    const [, colored, plain] = seriesGroups(container);
    expect(bandFill(colored)).toBe('#123456');
    expect(bandFill(plain)).toBe(FALLBACK);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('band linked to a line: unchanged surfaces', () => {
  function build(linked: boolean) {
    const owner = line('a', {label: 'Forecast'});
    const interval = linked
      ? band({series: follow(owner), upper: 'hi2', lower: 'lo2'})
      : band({upper: 'hi2', lower: 'lo2', color: LIGHT[0]});
    return [interval, owner, line('b')];
  }

  function snapshot(series: SeriesDef[]) {
    let textContext: ValueTextContext | null = null;
    function TextContextProbe() {
      textContext = useContext(ChartValueTextContext);
      return null;
    }
    const utils = renderChart(series, {
      extra: {legend: true, interactions: <TextContextProbe />},
    });
    const groups = seriesGroups(utils.container);
    const legend = within(
      screen.getByRole('list', {name: 'Chart legend'}),
    ).getAllByRole('listitem');
    const result = {
      paint: groups.map(g =>
        Array.from(g.querySelectorAll('path')).map(p => ({
          d: p.getAttribute('d'),
          fill: p.getAttribute('fill'),
          stroke: p.getAttribute('stroke'),
          opacity: p.getAttribute('fill-opacity'),
        })),
      ),
      legend: legend.map(item => item.textContent),
      legendItems: deriveLegendItems(series),
      tooltip: deriveTooltipSeriesValues(
        series,
        DATA[1],
        new Set(series.map(s => s._uid!)),
        textContext!,
      ),
      tableHeaders: Array.from(utils.container.querySelectorAll('th')).map(
        th => th.textContent,
      ),
    };
    utils.unmount();
    return result;
  }

  it('keeps paint order, geometry, y-domain, legend, derived tooltip rows and table as a same-color standalone band', () => {
    const linked = snapshot(build(true));
    const standalone = snapshot(build(false));
    expect(linked).toEqual(standalone);
    expect(linked.legend).toEqual(['Forecast', 'b']);
    expect(linked.tableHeaders).not.toContain('hi2');
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('band linked to a line: copied modules', () => {
  /** A second load of the chart modules, as a swizzled copy has. */
  async function loadCopy() {
    vi.resetModules();
    const [chartModule, bandModule, lineModule, followModule] =
      await Promise.all([
        import('../Chart'),
        import('./band'),
        import('./line'),
        import('./follow'),
      ]);
    expect(chartModule.Chart).not.toBe(Chart);
    expect(bandModule.band).not.toBe(band);
    return {
      CopiedChart: chartModule.Chart,
      copiedBand: bandModule.band,
      copiedLine: lineModule.line,
      copiedFollow: followModule.follow,
    };
  }

  function renderWith(ChartComponent: typeof Chart, series: SeriesDef[]) {
    const utils = render(
      <Theme theme={PALETTE_THEME} mode="light">
        <ChartComponent data={DATA} xKey="m" series={series} />
      </Theme>,
    );
    reportWidth(600);
    return utils;
  }

  it("paints a package band with a package line's color inside a copied Chart", async () => {
    const {CopiedChart} = await loadCopy();
    const owner = line('a');
    const {container} = renderWith(CopiedChart, [
      owner,
      band({series: follow(owner), upper: 'hi', lower: 'lo'}),
    ]);
    expect(bandFill(seriesGroups(container)[1])).toBe(LIGHT[0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('paints a package band when a copied band installed the resolver last', async () => {
    const owner = line('a');
    const linked = band({series: follow(owner), upper: 'hi', lower: 'lo'});
    const {copiedBand, copiedLine, copiedFollow} = await loadCopy();
    const copiedOwner = copiedLine('b');
    copiedBand({series: copiedFollow(copiedOwner), upper: 'hi', lower: 'lo'});
    const {container} = renderWith(Chart, [owner, linked]);
    expect(bandFill(seriesGroups(container)[1])).toBe(LIGHT[0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('accepts a handle from a copied follow() in the package band, and the other way round', async () => {
    const {copiedBand, copiedFollow} = await loadCopy();
    const owner = line('a');
    const second = line('b');
    const {container} = renderWith(Chart, [
      owner,
      band({series: copiedFollow(owner), upper: 'hi', lower: 'lo'}),
      second,
      copiedBand({series: follow(second), upper: 'hi', lower: 'lo'}),
    ]);
    expect(bandFill(seriesGroups(container)[1])).toBe(LIGHT[0]);
    expect(bandFill(seriesGroups(container)[3])).toBe(LIGHT[1]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("paints a copied band with a copied line's color inside the package Chart", async () => {
    const {copiedBand, copiedLine, copiedFollow} = await loadCopy();
    const owner = copiedLine('a');
    const {container} = renderWith(Chart, [
      owner,
      copiedBand({series: copiedFollow(owner), upper: 'hi', lower: 'lo'}),
    ]);
    expect(bandFill(seriesGroups(container)[1])).toBe(LIGHT[0]);
    expect(warn).not.toHaveBeenCalled();
  });
});

// Type assertions: the TypeScript compiler checks these, not the test runner.
describe('BandOptions', () => {
  it('takes only the handle follow() creates as series, and not with color', () => {
    const owner = line('a');
    expectTypeOf<{
      series: FollowedSeries;
      color: string;
      upper: string;
      lower: string;
    }>().not.toMatchTypeOf<BandOptions>();
    expectTypeOf<{
      series: FollowedSeries;
      upper: string;
      lower: string;
    }>().toMatchTypeOf<BandOptions>();
    expectTypeOf<{
      series: SeriesDef;
      upper: string;
      lower: string;
    }>().not.toMatchTypeOf<BandOptions>();
    expectTypeOf<{
      color: string;
      upper: string;
      lower: string;
    }>().toMatchTypeOf<BandOptions>();
    // @ts-expect-error A band takes its color from series or from color, not both.
    band({series: follow(owner), color: '#000000', upper: 'hi', lower: 'lo'});
    expectTypeOf<{
      series: {attach: () => void};
      upper: string;
      lower: string;
    }>().not.toMatchTypeOf<BandOptions>();
    expectTypeOf<{
      series: object;
      upper: string;
      lower: string;
    }>().not.toMatchTypeOf<BandOptions>();
    // @ts-expect-error series takes follow(line), not the line definition.
    band({series: owner, upper: 'hi', lower: 'lo'});
    // @ts-expect-error A look-alike object is not a handle from follow().
    band({series: {attach() {}}, upper: 'hi', lower: 'lo'});
    // @ts-expect-error A plain object is not a handle from follow().
    band({series: {}, upper: 'hi', lower: 'lo'});
  });
});

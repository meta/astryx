// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartAxis.test.tsx
 * @input Uses vitest, @testing-library/react, InternationalizationProvider,
 *        the full Temporal polyfill, Chart, ChartAxis, ChartTooltip and its
 *        value-text context, the built-in formatters, bar and line marks;
 *        platform Intl and d3-scale ticks give the expected tick text
 * @output Functional tests for axis rendering — group semantics, band/linear
 *         tick labels, the default tick text shared with the tooltip and the
 *         data table, physical edge placement, default edge-line rules,
 *         custom formatting with the provider locale and calendar,
 *         grapheme-safe truncation and density, and label capping
 * @position Colocated test for ChartAxis.tsx (issue #4295 viz coverage)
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
import {render, screen, act, within} from '@testing-library/react';
import {InternationalizationProvider} from '@astryxdesign/core';
import {Temporal as TemporalPolyfill} from 'temporal-polyfill/full';
import {scaleLinear} from 'd3-scale';
import {Chart} from './Chart';
import {ChartAxis, type ChartAxisProps} from './ChartAxis';
import {ChartProvider, ChartValueTextContext} from './ChartContext';
import {ChartTooltip} from './ChartTooltip';
import {
  compactNumber,
  currency,
  monthYear,
  percent,
  shortDate,
} from './formatters';
import {bar} from './marks/bar';
import {line} from './marks/line';
import type {
  ChartContext,
  ChartPointerEvent,
  ChartValueFormat,
  ResolvedPoint,
} from './types';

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

function renderChart(axes: React.ReactNode, data = DATA) {
  const utils = render(
    <Chart data={data} xKey="month" series={[bar('sales')]} axes={axes} />,
  );
  reportWidth(600);
  return utils;
}

function tickLabels(name: string): string[] {
  const axis = screen.getByRole('group', {name});
  return Array.from(axis.querySelectorAll('text'), t => t.textContent ?? '');
}

describe('ChartAxis bottom (band scale)', () => {
  it('renders a labeled group with one tick label per category', () => {
    renderChart(<ChartAxis position="bottom" />);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    expect(within(axis).getByText('Jan')).toBeInTheDocument();
    expect(within(axis).getByText('Feb')).toBeInTheDocument();
    expect(within(axis).getByText('Mar')).toBeInTheDocument();
  });

  it('is translated to the bottom edge of the plot and draws its edge line by default', () => {
    renderChart(<ChartAxis position="bottom" />);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    // Inner height for the default 300px chart: 300 - 24 - 32 = 244.
    expect(axis).toHaveAttribute('transform', 'translate(0,244)');
    const edge = axis.querySelector('line')!;
    expect(edge).not.toBeNull();
    expect(edge).toHaveAttribute('x2', '528');
  });

  it('can keep bottom labels while hiding the axis line and ticks', () => {
    renderChart(<ChartAxis position="bottom" showAxisLine={false} />);
    expect(tickLabels('bottom axis')).toEqual(['Jan', 'Feb', 'Mar']);
    expect(
      screen.getByRole('group', {name: 'bottom axis'}).querySelector('line'),
    ).toBeNull();
  });

  it('uses the regular grid stroke at the bottom zero baseline without changing its width', () => {
    const example = (emphasizeZeroBaseline: boolean) => (
      <Chart
        data={DATA}
        xKey="month"
        yDomain={[0, 10]}
        series={[bar('sales')]}
        axes={
          <ChartAxis
            position="bottom"
            emphasizeZeroBaseline={emphasizeZeroBaseline}
          />
        }
      />
    );
    const {rerender} = render(example(false));
    reportWidth(600);
    const baseline = () =>
      screen.getByRole('group', {name: 'bottom axis'}).querySelector('line');
    const regularColorClass = baseline()?.getAttribute('class');
    expect(regularColorClass).toBeTruthy();
    expect(baseline()).toHaveAttribute('y1', '0');
    expect(baseline()).toHaveAttribute('stroke-width', '1');

    rerender(example(true));
    expect(baseline()?.getAttribute('class')).not.toBe(regularColorClass);
    expect(baseline()).toHaveAttribute('y1', '0');
    expect(baseline()).toHaveAttribute('stroke-width', '1');
  });

  it('sets zero baseline width and color independently without moving the line or changing ticks', () => {
    const mixedData = [
      {month: 'Jan', sales: -10},
      {month: 'Feb', sales: 10},
    ];
    const example = (
      axisLineWidth?: number,
      emphasizeZeroBaseline?: boolean,
    ) => (
      <Chart
        data={mixedData}
        xKey="month"
        yDomain={[-10, 10]}
        series={[bar('sales')]}
        axes={
          <ChartAxis
            position="bottom"
            showTicks
            axisLineWidth={axisLineWidth}
            emphasizeZeroBaseline={emphasizeZeroBaseline}
          />
        }
      />
    );
    const {rerender} = render(example());
    reportWidth(600);
    const getStrokes = () =>
      screen.getByRole('group', {name: 'bottom axis'}).querySelectorAll('line');
    const [baseline, tick] = getStrokes();
    expect(baseline).toHaveAttribute('stroke-width', '1');
    expect(baseline).toHaveAttribute('y1', '-122');
    expect(baseline).toHaveAttribute('y2', '-122');
    const tickMarkup = tick.outerHTML;
    const regularBaselineClass = baseline.getAttribute('class');
    expect(regularBaselineClass).toBeTruthy();

    rerender(example(2));
    expect(getStrokes()[0]).toHaveAttribute('stroke-width', '2');
    expect(getStrokes()[0]).toHaveAttribute('y1', '-122');
    expect(getStrokes()[0].getAttribute('class')).toBe(regularBaselineClass);
    expect(getStrokes()[1].outerHTML).toBe(tickMarkup);

    rerender(example(2, true));
    expect(getStrokes()[0]).toHaveAttribute('stroke-width', '2');
    expect(getStrokes()[0]).toHaveAttribute('y1', '-122');
    expect(getStrokes()[0].getAttribute('class')).not.toBe(
      regularBaselineClass,
    );
    expect(getStrokes()[1].outerHTML).toBe(tickMarkup);

    rerender(example(undefined, true));
    expect(getStrokes()[0]).toHaveAttribute('stroke-width', '1');
    expect(getStrokes()[0].getAttribute('class')).not.toBe(
      regularBaselineClass,
    );

    rerender(example(-1));
    expect(getStrokes()[0]).toHaveAttribute('stroke-width', '1');
    expect(getStrokes()[0].getAttribute('class')).toBe(regularBaselineClass);
  });

  it('keeps the category text when formatTick returns undefined', () => {
    renderChart(<ChartAxis position="bottom" formatTick={() => undefined} />);
    expect(tickLabels('bottom axis')).toEqual(['Jan', 'Feb', 'Mar']);
  });

  it('caps labels to maxTicks by evenly skipping categories', () => {
    renderChart(<ChartAxis position="bottom" maxTicks={2} />);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    // 3 categories capped at 2 → step 2 → indices 0 and 2 survive.
    expect(within(axis).getByText('Jan')).toBeInTheDocument();
    expect(within(axis).getByText('Mar')).toBeInTheDocument();
    expect(within(axis).queryByText('Feb')).not.toBeInTheDocument();
  });

  it('keeps the last label when thinning cannot land on it', () => {
    const days = Array.from({length: 14}, (_, index) => ({
      month: `Day ${index + 1}`,
      sales: index,
    }));
    renderChart(<ChartAxis position="bottom" maxTicks={7} />, days);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    const labels = Array.from(axis.querySelectorAll('text')).map(
      text => text.textContent,
    );
    // 14 labels capped at 7 → step 2. Day 13 would be the last kept label;
    // Day 14 replaces it because it sits closer than one step.
    expect(labels).toEqual([
      'Day 1',
      'Day 3',
      'Day 5',
      'Day 7',
      'Day 9',
      'Day 11',
      'Day 14',
    ]);
  });

  it('automatically reduces categorical labels as the plot narrows', () => {
    const denseData = Array.from({length: 20}, (_, index) => ({
      month: `Period ${index + 1}`,
      sales: index,
    }));
    renderChart(<ChartAxis position="bottom" />, denseData);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    const wideLabelCount = axis.querySelectorAll('text').length;

    reportWidth(120);

    const narrowLabelCount = axis.querySelectorAll('text').length;
    expect(narrowLabelCount).toBeGreaterThan(0);
    expect(narrowLabelCount).toBeLessThan(wideLabelCount);
  });

  it('keeps the same auto-thinned labels after ASCII and Unicode truncation', () => {
    const asciiData = Array.from({length: 9}, (_, index) => ({
      month: `${index + 1}AB`,
      sales: index,
    }));
    const clusters = ['👨‍👩‍👧‍👦', '🇯🇵', '👩🏽‍🚀'];
    const unicodeData = Array.from({length: 9}, (_, index) => ({
      month: `${index + 1}${clusters[index % clusters.length]}X`,
      sales: index,
    }));

    const retainedIndexes = (data: typeof asciiData) => {
      const {unmount} = renderChart(
        <ChartAxis position="bottom" truncate={2} />,
        data,
      );
      reportWidth(300);
      const indexes = Array.from(
        screen
          .getByRole('group', {name: 'bottom axis'})
          .querySelectorAll('text'),
        label => Number(label.textContent?.match(/^(\d+)/)?.[1]),
      );
      unmount();
      return indexes;
    };

    expect(retainedIndexes(unicodeData)).toEqual(retainedIndexes(asciiData));
  });

  it('truncates long category labels with an ellipsis', () => {
    renderChart(<ChartAxis position="bottom" truncate={4} />, [
      {month: 'January', sales: 4},
      {month: 'Feb', sales: 10},
    ]);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    expect(within(axis).getByText('Janu…')).toBeInTheDocument();
    // Short labels are left alone.
    expect(within(axis).getByText('Feb')).toBeInTheDocument();
  });

  it('preserves whole grapheme clusters when truncating labels', () => {
    const family = '👨‍👩‍👧‍👦';
    renderChart(<ChartAxis position="bottom" truncate={1} />, [
      {month: `${family}Q`, sales: 4},
    ]);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    expect(within(axis).getByText(`${family}…`)).toBeInTheDocument();
  });
});

describe('ChartAxis left (linear scale)', () => {
  it('renders value ticks without an edge line by default', () => {
    renderChart(<ChartAxis position="left" />);
    const axis = screen.getByRole('group', {name: 'left axis'});
    // Bar series pins a zero baseline → domain [0, 10] → ticks 0,2,...,10.
    expect(within(axis).getByText('0')).toBeInTheDocument();
    expect(within(axis).getByText('4')).toBeInTheDocument();
    expect(within(axis).getByText('10')).toBeInTheDocument();
    // Documented default: only the bottom axis draws its edge line.
    expect(axis.querySelector('line')).toBeNull();
  });

  it('applies a custom tick formatter', () => {
    renderChart(
      <ChartAxis position="left" formatTick={v => `$${String(v)}`} />,
    );
    const axis = screen.getByRole('group', {name: 'left axis'});
    expect(within(axis).getByText('$0')).toBeInTheDocument();
    expect(within(axis).getByText('$10')).toBeInTheDocument();
  });

  it('shows the default tick text when formatTick returns null', () => {
    const data = [
      {month: 'Jan', sales: 1_200_000},
      {month: 'Feb', sales: 1_500_000},
    ];
    const {unmount} = renderChart(<ChartAxis position="left" />, data);
    const defaults = tickLabels('left axis');
    unmount();

    renderChart(<ChartAxis position="left" formatTick={() => null} />, data);
    expect(tickLabels('left axis')).toEqual(defaults);
    expect(defaults).toContain(String(1_000_000));
  });

  it('accepts a currency() format as formatTick', () => {
    expectTypeOf(currency('$')).toExtend<
      NonNullable<ChartAxisProps['formatTick']>
    >();
    renderChart(
      <ChartAxis position="left" formatTick={currency('$', 'en-US')} />,
    );
    expect(tickLabels('left axis')).toContain('$10');
  });

  it('showTicks draws a perpendicular mark per tick and forces the axis line on', () => {
    renderChart(<ChartAxis position="left" showTicks />);
    const axis = screen.getByRole('group', {name: 'left axis'});
    const lines = axis.querySelectorAll('line');
    // 6 ticks (0..10 by 2) + the forced edge line.
    expect(lines).toHaveLength(7);
  });
});

describe('ChartAxis top and right positions', () => {
  it('places both axes on their physical plot edges with outward labels', () => {
    renderChart(
      <>
        <ChartAxis position="top" showTicks />
        <ChartAxis position="right" showTicks />
      </>,
    );

    const top = screen.getByRole('group', {name: 'top axis'});
    expect(top).not.toHaveAttribute('transform');
    const topLabel = within(top).getByText('Jan');
    expect(getComputedStyle(topLabel).transform).toMatch(
      /^translateY\(calc\(-1 \* var\(/,
    );
    expect(topLabel).toHaveAttribute('dominant-baseline', 'text-after-edge');

    const right = screen.getByRole('group', {name: 'right axis'});
    expect(right).toHaveAttribute('transform', 'translate(528,0)');
    expect(getComputedStyle(within(right).getByText('0')).transform).toMatch(
      /^translateX\(var\(/,
    );
    expect(sideOfTick(within(right).getByText('0'))).toBe('right');
  });
});

/**
 * Which side of its tick a label's text lies on, as a browser draws it. The
 * text-anchor is the CSS value when a style sets one, else the attribute, else
 * the initial `start`. `start` and `end` resolve against the label's own CSS
 * direction when a style sets one, else against the nearest `dir`.
 */
function sideOfTick(label: Element): 'left' | 'right' | 'center' {
  const style = getComputedStyle(label);
  const anchor =
    style.getPropertyValue('text-anchor') ||
    label.getAttribute('text-anchor') ||
    'start';
  if (anchor === 'middle') {
    return 'center';
  }
  const direction =
    style.getPropertyValue('direction') ||
    label.closest('[dir]')?.getAttribute('dir');
  const rtl = direction === 'rtl';
  return (anchor === 'end') !== rtl ? 'left' : 'right';
}

describe('ChartAxis label side in both directions', () => {
  function renderAxes(dir: 'ltr' | 'rtl', inner?: 'ltr') {
    const chart = (
      <Chart
        data={DATA}
        xKey="month"
        series={[bar('sales')]}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="right" />
            <ChartAxis position="top" />
            <ChartAxis position="bottom" />
          </>
        }
      />
    );
    render(
      <div dir={dir}>{inner ? <div dir={inner}>{chart}</div> : chart}</div>,
    );
    reportWidth(600);
  }
  const labels = (name: string) =>
    Array.from(
      screen.getByRole('group', {name}).querySelectorAll('text'),
      sideOfTick,
    );

  it.each(['ltr', 'rtl'] as const)(
    'keeps y labels outside their plot edge in %s',
    dir => {
      renderAxes(dir);
      expect(labels('left axis')).toEqual([
        'left',
        'left',
        'left',
        'left',
        'left',
        'left',
      ]);
      expect(labels('right axis')).toEqual([
        'right',
        'right',
        'right',
        'right',
        'right',
        'right',
      ]);
    },
  );

  it('follows a nearer ltr region inside an rtl page', () => {
    renderAxes('rtl', 'ltr');
    expect(new Set(labels('left axis'))).toEqual(new Set(['left']));
    expect(new Set(labels('right axis'))).toEqual(new Set(['right']));
  });

  it.each(['ltr', 'rtl'] as const)(
    'centers x labels on their tick in %s',
    dir => {
      renderAxes(dir);
      expect(new Set(labels('top axis'))).toEqual(new Set(['center']));
      expect(new Set(labels('bottom axis'))).toEqual(new Set(['center']));
    },
  );

  it('keeps the inherited direction on the label text', () => {
    renderAxes('rtl');
    for (const name of ['left axis', 'right axis']) {
      for (const label of screen
        .getByRole('group', {name})
        .querySelectorAll('text')) {
        expect(label).not.toHaveAttribute('direction');
        expect(getComputedStyle(label).getPropertyValue('direction')).not.toBe(
          'ltr',
        );
      }
    }
  });
});

type FormatTick = NonNullable<ChartAxisProps['formatTick']>;

const LARGE = [
  {month: 'Jan', sales: 1_200_000},
  {month: 'Feb', sales: 1_500_000},
];
const RATIOS = [
  {month: 'Jan', sales: 0.25},
  {month: 'Feb', sales: 0.45},
];
const DATES = [
  {month: '2025-01-05', sales: 4},
  {month: '2025-03-12', sales: 10},
];

function renderInProvider(
  axes: React.ReactNode,
  data: Record<string, unknown>[],
  provider: {
    locale: string;
    calendar?: React.ComponentProps<
      typeof InternationalizationProvider
    >['calendar'];
  },
) {
  const utils = render(
    <InternationalizationProvider
      locale={provider.locale}
      calendar={provider.calendar}
      messages={{[provider.locale]: {}}}>
      <Chart data={data} xKey="month" series={[bar('sales')]} axes={axes} />
    </InternationalizationProvider>,
  );
  reportWidth(600);
  return utils;
}

/** The raw tick values the axis draws, read through a pass-through format. */
function rawTicks(
  position: ChartAxisProps['position'],
  data: Record<string, unknown>[],
): unknown[] {
  const seen: unknown[] = [];
  const {unmount} = renderInProvider(
    <ChartAxis
      position={position}
      formatTick={value => {
        seen.push(value);
        return null;
      }}
    />,
    data,
    {locale: 'fr'},
  );
  unmount();
  return [...new Set(seen)];
}

const SERIES = [bar('sales')];
const MESSAGES = {en: {}, fr: {}};

const frCompact = new Intl.NumberFormat('fr', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** UTC midnight of a `YYYY-MM-DD` string. */
function utcDate(iso: unknown): Date {
  const [year, month, day] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

describe('ChartAxis formatTick', () => {
  it('takes the chart value format type', () => {
    expectTypeOf<FormatTick>().toEqualTypeOf<ChartValueFormat>();
    expectTypeOf(compactNumber).toExtend<FormatTick>();
    expectTypeOf(percent).toExtend<FormatTick>();
    expectTypeOf(shortDate).toExtend<FormatTick>();
    expectTypeOf(monthYear).toExtend<FormatTick>();
    expectTypeOf(currency('$')).toExtend<FormatTick>();
    expectTypeOf<(value: unknown) => string>().toExtend<FormatTick>();
  });

  it('passes each tick the provider locale and shows the returned text', () => {
    const values = rawTicks('left', LARGE);
    expect(values.length).toBeGreaterThan(1);
    renderInProvider(
      <ChartAxis
        position="left"
        formatTick={(value, locale) => `${String(value)} ${locale}`}
      />,
      LARGE,
      {locale: 'fr'},
    );
    expect(tickLabels('left axis')).toEqual(values.map(v => `${String(v)} fr`));
  });

  it.each([
    {
      name: 'compactNumber',
      format: compactNumber,
      position: 'left',
      data: LARGE,
      intl: (v: unknown) => frCompact.format(Number(v)),
    },
    {
      name: "currency('$')",
      format: currency('$'),
      position: 'left',
      data: LARGE,
      intl: (v: unknown) =>
        `$${
          Math.abs(Number(v)) >= 1000
            ? frCompact.format(Math.abs(Number(v)))
            : new Intl.NumberFormat('fr').format(Math.abs(Number(v)))
        }`,
    },
    {
      name: 'percent',
      format: percent,
      position: 'left',
      data: RATIOS,
      intl: (v: unknown) =>
        new Intl.NumberFormat('fr', {
          style: 'percent',
          maximumFractionDigits: 1,
        }).format(Number(v)),
    },
    {
      name: 'shortDate',
      format: shortDate,
      position: 'bottom',
      data: DATES,
      intl: (v: unknown) =>
        new Intl.DateTimeFormat('fr', {
          month: 'short',
          day: 'numeric',
          calendar: 'gregory',
          timeZone: 'UTC',
        }).format(utcDate(v)),
    },
    {
      name: 'monthYear',
      format: monthYear,
      position: 'bottom',
      data: DATES,
      intl: (v: unknown) =>
        new Intl.DateTimeFormat('fr', {
          month: 'short',
          year: 'numeric',
          calendar: 'gregory',
          timeZone: 'UTC',
        }).format(utcDate(v)),
    },
  ] as const)(
    'writes $name ticks in the provider locale without a wrapper',
    ({format, position, data, intl}) => {
      const values = rawTicks(position, data);
      expect(values.length).toBeGreaterThan(1);
      const expected = values.map(intl);
      expect(expected).not.toEqual(
        values.map(v => (format as ChartValueFormat)(v, 'en', 'gregory')),
      );
      renderInProvider(
        <ChartAxis position={position} formatTick={format} />,
        data,
        {locale: 'fr'},
      );
      expect(tickLabels(`${position} axis`)).toEqual(expected);
    },
  );

  it('rewrites the ticks when only the provider locale changes', () => {
    const axes = <ChartAxis position="left" formatTick={compactNumber} />;
    const tree = (locale: string) => (
      <InternationalizationProvider locale={locale} messages={MESSAGES}>
        <Chart data={LARGE} xKey="month" series={SERIES} axes={axes} />
      </InternationalizationProvider>
    );
    const values = rawTicks('left', LARGE);
    const enCompact = new Intl.NumberFormat('en', {
      notation: 'compact',
      maximumFractionDigits: 1,
    });
    const {rerender} = render(tree('en'));
    reportWidth(600);
    expect(tickLabels('left axis')).toEqual(
      values.map(v => enCompact.format(Number(v))),
    );
    rerender(tree('fr'));
    expect(tickLabels('left axis')).toEqual(
      values.map(v => frCompact.format(Number(v))),
    );
  });

  it('truncates the formatted text, not the raw value', () => {
    renderChart(
      <ChartAxis
        position="bottom"
        truncate={4}
        formatTick={value => `${String(value)}!`}
      />,
      [
        {month: 'January', sales: 4},
        {month: 'Feb', sales: 10},
      ],
    );
    expect(tickLabels('bottom axis')).toEqual(['Janu…', 'Feb!']);
  });
});

describe('ChartAxis formatTick calendar', () => {
  const monthYearIn = (calendar: 'persian' | 'gregory') =>
    DATES.map(d =>
      new Intl.DateTimeFormat('en', {
        month: 'short',
        year: 'numeric',
        calendar,
        timeZone: 'UTC',
      }).format(utcDate(d.month)),
    );

  it('passes the provider calendar when Temporal supports it', () => {
    vi.stubGlobal('Temporal', TemporalPolyfill);
    const calendars: unknown[] = [];
    renderInProvider(
      <ChartAxis
        position="bottom"
        formatTick={(value, locale, calendar) => {
          calendars.push(calendar);
          return monthYear(value, locale, calendar);
        }}
      />,
      DATES,
      {locale: 'en', calendar: 'persian'},
    );
    expect(new Set(calendars)).toEqual(new Set(['persian']));
    expect(monthYearIn('persian')).not.toEqual(monthYearIn('gregory'));
    expect(tickLabels('bottom axis')).toEqual(monthYearIn('persian'));
  });

  it('passes gregory when the runtime cannot show the provider calendar', () => {
    vi.stubGlobal('Temporal', undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const calendars: unknown[] = [];
    renderInProvider(
      <ChartAxis
        position="bottom"
        formatTick={(value, locale, calendar) => {
          calendars.push(calendar);
          return monthYear(value, locale, calendar);
        }}
      />,
      DATES,
      {locale: 'en', calendar: 'persian'},
    );
    expect(new Set(calendars)).toEqual(new Set(['gregory']));
    expect(tickLabels('bottom axis')).toEqual(monthYearIn('gregory'));
    warn.mockRestore();
  });

  it('rewrites the ticks when only the provider calendar changes', () => {
    vi.stubGlobal('Temporal', TemporalPolyfill);
    const axes = <ChartAxis position="bottom" formatTick={monthYear} />;
    const tree = (calendar: 'persian' | 'gregory') => (
      <InternationalizationProvider
        locale="en"
        calendar={calendar}
        messages={MESSAGES}>
        <Chart data={DATES} xKey="month" series={SERIES} axes={axes} />
      </InternationalizationProvider>
    );
    const {rerender} = render(tree('gregory'));
    reportWidth(600);
    expect(tickLabels('bottom axis')).toEqual(monthYearIn('gregory'));
    rerender(tree('persian'));
    expect(tickLabels('bottom axis')).toEqual(monthYearIn('persian'));
  });

  it('passes gregory without a provider calendar', () => {
    const calendars: unknown[] = [];
    renderChart(
      <ChartAxis
        position="bottom"
        formatTick={(value, _locale, calendar) => {
          calendars.push(calendar);
          return String(value);
        }}
      />,
    );
    expect(new Set(calendars)).toEqual(new Set(['gregory']));
  });
});

describe('ChartAxis default tick text', () => {
  type Domain = [number, number];

  /** The ticks d3 gives a linear scale over `domain`, the axis's tick source. */
  const d3Ticks = (domain: Domain) => scaleLinear().domain(domain).ticks(5);
  /** d3's own tick format, which the default text must not use. */
  const d3TickText = (domain: Domain) => {
    const scale = scaleLinear().domain(domain);
    return scale.ticks(5).map(scale.tickFormat(5));
  };

  const YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025].map(year => ({
    year,
    sales: year - 2018,
  }));

  function renderDomain(position: 'bottom' | 'left', domain: Domain) {
    const axes = <ChartAxis position={position} />;
    const utils =
      position === 'bottom'
        ? render(
            <Chart
              data={YEARS}
              xKey="year"
              xDomain={domain}
              series={[line('sales')]}
              axes={axes}
            />,
          )
        : render(
            <Chart
              data={DATA}
              xKey="month"
              yDomain={domain}
              series={[bar('sales')]}
              axes={axes}
            />,
          );
    reportWidth(600);
    return utils;
  }

  it.each([
    {name: 'a year domain', position: 'bottom', domain: [2019, 2025]},
    {name: 'a large domain', position: 'left', domain: [0, 1_500_000]},
    {name: 'a negative domain', position: 'left', domain: [-20_000, 20_000]},
    {name: 'a small-decimal domain', position: 'left', domain: [0, 0.7]},
  ] as const)(
    'shows String(tick) for each continuous tick on $name',
    ({position, domain}) => {
      const ticks = d3Ticks([...domain]);
      const expected = ticks.map(String);
      expect(expected).not.toEqual(d3TickText([...domain]));
      renderDomain(position, [...domain]);
      expect(tickLabels(`${position} axis`)).toEqual(expected);
    },
  );

  it('keeps band labels as their category strings', () => {
    const categories = ['1,000', '−20', '0.0'];
    renderChart(
      <ChartAxis position="bottom" />,
      categories.map((month, i) => ({month, sales: i + 1})),
    );
    expect(tickLabels('bottom axis')).toEqual(categories);
  });

  it('lets an explicit formatTick win over the default on a continuous axis', () => {
    const domain: Domain = [0, 1_500_000];
    render(
      <Chart
        data={DATA}
        xKey="month"
        yDomain={domain}
        series={[bar('sales')]}
        axes={<ChartAxis position="left" formatTick={v => `#${String(v)}`} />}
      />,
    );
    reportWidth(600);
    expect(tickLabels('left axis')).toEqual(
      d3Ticks(domain).map(v => `#${String(v)}`),
    );
  });

  const SIGNED = [2019, 2020, 2021, 2022, 2023].map((year, i) => ({
    year,
    sales: -20_000 + i * 10_000,
  }));
  const X_DOMAIN: Domain = [2019, 2023];
  const Y_DOMAIN: Domain = [-20_000, 20_000];

  it('reads each tick like the data table reads the same value', () => {
    expect(d3Ticks(X_DOMAIN)).toEqual(SIGNED.map(d => d.year));
    expect(d3Ticks(Y_DOMAIN)).toEqual(SIGNED.map(d => d.sales));
    render(
      <Chart
        data={SIGNED}
        xKey="year"
        xDomain={X_DOMAIN}
        yDomain={Y_DOMAIN}
        series={[line('sales')]}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
      />,
    );
    reportWidth(600);
    const table = screen.getByRole('table');
    const rowHeaders = within(table)
      .getAllByRole('rowheader')
      .map(el => el.textContent);
    const cells = within(table)
      .getAllByRole('cell')
      .map(el => el.textContent);

    expect(tickLabels('bottom axis')).toEqual(rowHeaders);
    expect(tickLabels('left axis')).toEqual(cells);
  });

  it('reads each tick like the default tooltip reads the same value', () => {
    const xScale = scaleLinear().domain(X_DOMAIN).range([0, 500]);
    const yScale = scaleLinear().domain(Y_DOMAIN).range([200, 0]);
    const points: ResolvedPoint[] = SIGNED.map((d, dataIndex) => ({
      px: xScale(d.year),
      py: yScale(d.sales),
      py0: 200,
      dataIndex,
    }));
    const handlers = new Set<(e: ChartPointerEvent) => void>();
    const ctx: ChartContext = {
      width: 500,
      height: 200,
      margin: {top: 24, right: 24, bottom: 32, left: 48},
      data: SIGNED,
      xKey: 'year',
      xScale,
      yScale,
      resolved: new Map([['0:sales', points]]),
      onPointer: handler => {
        handlers.add(handler);
        return () => {
          handlers.delete(handler);
        };
      },
      svgRef: {current: null},
    };
    const series = [{...line('sales'), _uid: '0:sales'}];
    render(
      <ChartProvider value={ctx}>
        <ChartValueTextContext.Provider
          value={{noDataText: 'No data', locale: 'en', calendar: 'gregory'}}>
          <svg ref={ctx.svgRef}>
            <ChartAxis position="bottom" animated={false} />
            <ChartAxis position="left" animated={false} />
            <g>
              <ChartTooltip series={series} />
            </g>
          </svg>
        </ChartValueTextContext.Provider>
      </ChartProvider>,
    );
    const xTicks = tickLabels('bottom axis');
    const yTicks = tickLabels('left axis');

    const tooltipTexts = points.map(point => {
      act(() => {
        for (const handler of handlers) {
          handler({
            x: point.px,
            y: point.py,
            nearest: {...point, seriesKey: 'sales'},
            active: false,
          });
        }
      });
      const card = document.querySelector('[role="tooltip"]') as HTMLElement;
      return Array.from(card.querySelectorAll('*'))
        .filter(el => el.children.length === 0 && el.textContent)
        .map(el => el.textContent);
    });

    expect(tooltipTexts.map(([heading]) => heading)).toEqual(xTicks);
    expect(tooltipTexts.map(([, value]) => value)).toEqual(yTicks);
  });
});

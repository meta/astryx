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
import {Profiler, useContext} from 'react';
import {
  render,
  screen,
  act,
  within,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import {InternationalizationProvider} from '@astryxdesign/core';
import {Temporal as TemporalPolyfill} from 'temporal-polyfill/full';
import {scaleLinear} from 'd3-scale';
import {Chart} from './Chart';
import {ChartAxis, type ChartAxisProps} from './ChartAxis';
import {ChartProvider, ChartValueTextContext, useChart} from './ChartContext';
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
import {heatmapGL} from './marks/heatmapGL';
import {ChartLabelRoomContext, type LabelRoomStore} from './labelRoom';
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
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(element: Element) {
        if (element.localName === 'div') {
          resizeCallback = this.callback;
        }
      }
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
    expect(topLabel).toHaveAttribute('y', '-8');
    expect(topLabel).toHaveAttribute('dominant-baseline', 'text-after-edge');

    const right = screen.getByRole('group', {name: 'right axis'});
    expect(right).toHaveAttribute('transform', 'translate(528,0)');
    expect(getComputedStyle(within(right).getByText('0')).transform).toBe(
      'translateX(var(--spacing-2))',
    );
    expect(sideOfTick(within(right).getByText('0'))).toBe('right');
  });
});

describe('ChartAxis guide paint', () => {
  function expectGuideStroke(lines: Element[]) {
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) {
      const css = getComputedStyle(l);
      expect(css.getPropertyValue('stroke')).toBe(
        'var(--color-border-emphasized)',
      );
      expect(css.getPropertyValue('stroke-width')).toBe('var(--border-width)');
    }
  }

  it('paints the category axis line and its tick marks in the emphasized border color', () => {
    renderChart(<ChartAxis position="bottom" showTicks />);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    // One axis line plus one tick mark per category.
    expect(axis.querySelectorAll('line')).toHaveLength(4);
    expectGuideStroke(Array.from(axis.querySelectorAll('line')));
  });

  it('paints a value axis line and its tick marks in the emphasized border color', () => {
    renderChart(<ChartAxis position="left" showAxisLine showTicks />);
    const axis = screen.getByRole('group', {name: 'left axis'});
    expectGuideStroke(Array.from(axis.querySelectorAll('line')));
  });

  it('paints the zero line it draws when the y range crosses zero', () => {
    renderChart(<ChartAxis position="bottom" />, [
      {month: 'Jan', sales: -4},
      {month: 'Feb', sales: 10},
      {month: 'Mar', sales: 2},
    ]);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    const [zeroLine] = Array.from(axis.querySelectorAll('line'));
    // The line sits above the plot's bottom edge, at y = 0.
    expect(Number(zeroLine.getAttribute('y1'))).toBeLessThan(0);
    const css = getComputedStyle(zeroLine);
    expect(css.getPropertyValue('stroke')).toBe(
      'var(--color-border-emphasized)',
    );
    expect(css.getPropertyValue('stroke-width')).toBe('var(--border-width)');
  });
});

describe('ChartAxis tick label style', () => {
  it('uses Supporting type and Secondary color on category and numeric ticks', () => {
    renderChart(
      <>
        <ChartAxis position="bottom" />
        <ChartAxis position="left" />
      </>,
    );
    const bottom = within(screen.getByRole('group', {name: 'bottom axis'}));
    const left = within(screen.getByRole('group', {name: 'left axis'}));
    for (const label of [bottom.getByText('Jan'), left.getByText('0')]) {
      const css = getComputedStyle(label);
      expect(css.fontSize).toBe('var(--text-supporting-size)');
      expect(css.fontWeight).toBe('var(--text-supporting-weight)');
      expect(css.lineHeight).toBe('var(--text-supporting-leading)');
      expect(css.getPropertyValue('fill')).toBe('var(--color-text-secondary)');
    }
    expect(bottom.getByText('Jan')).toHaveAttribute('y', '8');
    expect(getComputedStyle(left.getByText('0')).transform).toBe(
      'translateX(calc(-1 * var(--spacing-2)))',
    );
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

describe('ChartAxis category label fit', () => {
  // A shortened label's target loads Core's tooltip module after it mounts.
  afterEach(async () => {
    await act(() => new Promise(resolve => setTimeout(resolve, 20)));
  });

  const PRODUCTS = [
    'Enterprise Analytics Suite',
    'Cloud Storage Plus',
    'Mobile Device Management',
    'Customer Support Portal',
    'Data Warehouse Pro',
    'Security Operations Center',
    'Marketing Automation',
    'Developer Tools Bundle',
  ];
  const productData = PRODUCTS.map((product, index) => ({
    product,
    revenue: index + 1,
  }));

  function renderProducts(
    axes: React.ReactNode,
    width: number,
    props: Partial<React.ComponentProps<typeof Chart>> = {},
  ) {
    const utils = render(
      <Chart
        data={productData}
        xKey="product"
        series={[bar('revenue')]}
        axes={axes}
        {...props}
      />,
    );
    reportWidth(width);
    return utils;
  }

  // The bottom axis sits at the plot's bottom edge: 300 - top 24 - bottom.
  const bottomInset = () => {
    const transform = screen
      .getByRole('group', {name: 'bottom axis'})
      .getAttribute('transform');
    const plotHeight = Number(transform?.match(/translate\(0,([\d.]+)\)/)?.[1]);
    return 300 - 24 - plotHeight;
  };
  const labelTexts = (name: string) =>
    Array.from(
      screen.getByRole('group', {name}).querySelectorAll('text'),
      text =>
        text.querySelectorAll('tspan').length > 0
          ? Array.from(text.querySelectorAll('tspan'), t => t.textContent)
          : [text.textContent],
    );
  const htmlTargets = (container: HTMLElement) =>
    Array.from(
      container.querySelectorAll<HTMLElement>('svg ~ span:not([hidden])'),
    );

  it('keeps a continuous axis one line, unturned and in its base inset (FR1)', () => {
    const {container} = renderProducts(
      <ChartAxis
        position="left"
        formatTick={value => `${String(value)} units of recurring revenue`}
      />,
      600,
    );
    const left = screen.getByRole('group', {name: 'left axis'});
    expect(left.querySelectorAll('tspan')).toHaveLength(0);
    for (const text of left.querySelectorAll('text')) {
      expect(text).not.toHaveAttribute('transform');
      expect(text).not.toHaveAttribute('direction');
    }
    expect(container.querySelector('svg > g')).toHaveAttribute(
      'transform',
      'translate(48,24)',
    );
  });

  it('wraps long labels at their spaces and grows the bottom inset (FR4, FR9)', () => {
    renderProducts(<ChartAxis position="bottom" animated={false} />, 1400);
    const labels = labelTexts('bottom axis');
    expect(labels).toHaveLength(PRODUCTS.length);
    // Slot 1328 / 8 - 8 = 158: "Enterprise Analytics" (130.68) fits, and
    // " Suite" (33.84) does not.
    expect(labels[0]).toEqual(['Enterprise Analytics', 'Suite']);
    // Two lines: gap 8 + estimated line box 16 + leading 20.
    expect(bottomInset()).toBe(44);
  });

  it('keeps one line and the base inset with maxLabelLines 1 (FR7)', () => {
    renderProducts(
      <ChartAxis position="bottom" animated={false} maxLabelLines={1} />,
      1400,
    );
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    expect(axis.querySelectorAll('tspan')).toHaveLength(0);
    expect(bottomInset()).toBe(32);
  });

  it('clamps maxLabelLines to the lines the room cap holds (FR7)', () => {
    // At 120px the cap is max(32, 25% of 120) = 32: room for one line.
    renderProducts(
      <ChartAxis position="bottom" animated={false} maxLabelLines={5} />,
      1400,
      {height: 120},
    );
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    expect(axis.querySelectorAll('tspan')).toHaveLength(0);
  });

  it('turns the labels of a narrow chart toward the bottom left and keeps them all (FR4, FR12)', () => {
    renderProducts(<ChartAxis position="bottom" animated={false} />, 390);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    const texts = Array.from(axis.querySelectorAll('text'));
    expect(texts).toHaveLength(PRODUCTS.length);
    for (const text of texts) {
      expect(text.getAttribute('transform')).toMatch(
        /^translate\(0,8\) rotate\(-(\d+(\.\d+)?)\)$/,
      );
      expect(text).toHaveAttribute('text-anchor', 'end');
    }
    // The room the turned labels need stays within a quarter of 300px.
    expect(bottomInset()).toBeGreaterThan(32);
    expect(bottomInset()).toBeLessThanOrEqual(75);
  });

  it('turns a top axis label toward the top left (FR12)', () => {
    renderProducts(<ChartAxis position="top" animated={false} />, 390);
    for (const text of screen
      .getByRole('group', {name: 'top axis'})
      .querySelectorAll('text')) {
      expect(text.getAttribute('transform')).toMatch(
        /^translate\(0,-8\) rotate\((\d+(\.\d+)?)\)$/,
      );
    }
  });

  it('takes each label direction from its full text and keeps its end at the tick (FR12)', () => {
    const data = [
      {product: 'المبيعات الإقليمية الشمالية', revenue: 1},
      {product: '2024 Q1 revenue by region', revenue: 2},
      {product: 'iPhone של דנה ושירה', revenue: 3},
      ...productData.slice(3),
    ];
    render(
      <div dir="rtl">
        <Chart
          data={data}
          xKey="product"
          series={[bar('revenue')]}
          axes={<ChartAxis position="bottom" animated={false} />}
        />
      </div>,
    );
    reportWidth(390);
    const [arabic, digits, mixed] = Array.from(
      screen.getByRole('group', {name: 'bottom axis'}).querySelectorAll('text'),
    );
    expect(arabic).toHaveAttribute('direction', 'rtl');
    expect(arabic).toHaveAttribute('text-anchor', 'start');
    expect(digits).toHaveAttribute('direction', 'ltr');
    expect(digits).toHaveAttribute('text-anchor', 'end');
    // A label that mixes both scripts follows the page: no direction of its
    // own, and an anchor from CSS that reads the page's direction.
    expect(mixed).not.toHaveAttribute('direction');
    expect(mixed).not.toHaveAttribute('text-anchor');
    expect(mixed.getAttribute('class')).toBeTruthy();
  });

  it('gives a shortened label a hidden target with its full text, and a full label none (FR11, AR3)', async () => {
    const proto = window.HTMLElement.prototype;
    const saved = {show: proto.showPopover, hide: proto.hidePopover};
    const showPopover = vi.fn();
    proto.showPopover = showPopover;
    proto.hidePopover = vi.fn();
    try {
      const {container} = renderProducts(
        <ChartAxis position="bottom" animated={false} />,
        390,
      );
      const drawn = Array.from(
        screen
          .getByRole('group', {name: 'bottom axis'})
          .querySelectorAll('text'),
        text => text.textContent ?? '',
      );
      const shortened = drawn.filter(text => text.endsWith('\u2026'));
      expect(shortened.length).toBeGreaterThan(0);
      const targets = htmlTargets(container);
      expect(targets).toHaveLength(shortened.length);
      for (const target of targets) {
        expect(target).toHaveAttribute('aria-hidden', 'true');
        expect(target.tabIndex).toBe(-1);
      }
      fireEvent.pointerEnter(targets[0], {pointerType: 'mouse'});
      fireEvent.mouseEnter(targets[0]);
      fireEvent.pointerMove(targets[0], {pointerType: 'mouse'});
      await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
        timeout: 3000,
      });
      const tooltip = screen.getByRole('tooltip', {hidden: true});
      expect(PRODUCTS).toContain(tooltip.textContent);
      expect(
        Array.from(document.querySelectorAll('[aria-describedby]')),
      ).toEqual([]);
    } finally {
      proto.showPopover = saved.show;
      proto.hidePopover = saved.hide;
    }
  });

  it('adds no target when every label draws in full (FR11)', () => {
    const {container} = renderChart(<ChartAxis position="bottom" />);
    expect(htmlTargets(container)).toHaveLength(0);
  });

  it('shows the text before truncate in the target and adds no second ellipsis (FR2)', () => {
    const {container} = renderProducts(
      <ChartAxis position="bottom" animated={false} truncate={6} />,
      1400,
    );
    // Six content characters, then truncate's own ellipsis.
    expect(labelTexts('bottom axis')[0]).toEqual(['Enterp\u2026']);
    expect(htmlTargets(container)).toHaveLength(PRODUCTS.length);
  });

  it('keeps legacy truncate values: 0 keeps the text and a negative count draws only the ellipsis (FR2)', () => {
    const {unmount} = renderProducts(
      <ChartAxis position="bottom" animated={false} truncate={0} />,
      1400,
    );
    expect(labelTexts('bottom axis')[0]).toEqual([
      'Enterprise Analytics',
      'Suite',
    ]);
    unmount();
    renderProducts(
      <ChartAxis position="bottom" animated={false} truncate={-1} />,
      1400,
    );
    expect(labelTexts('bottom axis')[0]).toEqual(['\u2026']);
  });

  it('draws no label outside a chart too short for one line of labels (FR8, FR9)', () => {
    // Height 60 with a 0px bottom base: the cap is max(0, 15px), less than
    // one line of labels.
    const {container} = renderProducts(
      <ChartAxis position="bottom" animated={false} />,
      1400,
      {height: 60, margin: {top: 0, bottom: 0}},
    );
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    const drawn = Array.from(axis.querySelectorAll('text'), t => t.textContent);
    expect(drawn).toEqual([]);
    expect(container.querySelector('svg > g')).toHaveAttribute(
      'transform',
      'translate(48,0)',
    );
    expect(htmlTargets(container)).toHaveLength(0);
  });

  it('keeps a caller margin above the room as the inset (FR9)', () => {
    renderProducts(<ChartAxis position="bottom" animated={false} />, 390, {
      margin: {bottom: 120},
    });
    expect(bottomInset()).toBe(120);
  });

  it('adds the title allowance outside the label room (FR9)', () => {
    renderProducts(<ChartAxis position="bottom" animated={false} />, 1400, {
      bottomAxisTitle: 'Product',
    });
    expect(bottomInset()).toBe(44 + 24);
  });

  it('shares the larger room of two axes on one edge and drops a removed axis room (FR9)', async () => {
    function Axes({second}: {second: boolean}) {
      return (
        <>
          <ChartAxis position="bottom" animated={false} maxLabelLines={1} />
          {second && <ChartAxis position="bottom" animated={false} />}
        </>
      );
    }
    const {rerender} = render(
      <Chart
        data={productData}
        xKey="product"
        series={[bar('revenue')]}
        axes={<Axes second />}
      />,
    );
    reportWidth(1400);
    const insetOf = () => {
      const axes = screen.getAllByRole('group', {name: 'bottom axis'});
      const plotHeight = Number(
        axes[0]
          .getAttribute('transform')
          ?.match(/translate\(0,([\d.]+)\)/)?.[1],
      );
      return 300 - 24 - plotHeight;
    };
    expect(insetOf()).toBe(44);
    await act(async () => {
      rerender(
        <Chart
          data={productData}
          xKey="product"
          series={[bar('revenue')]}
          axes={<Axes second={false} />}
        />,
      );
      await Promise.resolve();
    });
    expect(insetOf()).toBe(32);
  });

  it('settles the room in a bounded number of passes and adds none when nothing changes (PR1)', () => {
    let commits = 0;
    const insets: number[] = [];
    const recordCommit = () => {
      commits++;
      const axis = document.querySelector('[aria-label="bottom axis"]');
      const plotHeight = Number(
        axis?.getAttribute('transform')?.match(/translate\(0,([\d.]+)\)/)?.[1],
      );
      const inset = 300 - 24 - plotHeight;
      if (Number.isFinite(inset) && insets.at(-1) !== inset) {
        insets.push(inset);
      }
    };
    const makeChart = () => (
      <Profiler id="chart" onRender={recordCommit}>
        <Chart
          data={productData}
          xKey="product"
          series={[bar('revenue')]}
          axes={
            <>
              <ChartAxis position="bottom" animated={false} />
              <ChartAxis position="left" />
            </>
          }
        />
      </Profiler>
    );
    const {rerender} = render(makeChart());
    reportWidth(390);
    // The bottom inset is committed twice, base then room. The axis reports
    // its room in its ref callback, so React applies it in the same task,
    // before the browser paints (checked in real Chrome).
    expect(insets).toHaveLength(2);
    expect(insets[0]).toBe(32);
    expect(insets[1]).toBe(bottomInset());
    expect(insets[1]).toBeGreaterThan(32);
    const settled = commits;
    // A render with the same props reports the same rooms: no extra pass.
    rerender(makeChart());
    expect(commits - settled).toBe(1);
  });

  describe('two category axes (FR5, FR9, PR1)', () => {
    // The heatmap draws on a canvas and places it from the svg's screen
    // matrix; jsdom has neither.
    const canvasProto = HTMLCanvasElement.prototype;
    let originalGetContext: typeof canvasProto.getContext;
    const svgProto = SVGElement.prototype as unknown as {
      getScreenCTM?: () => unknown;
    };
    let hadGetScreenCTM: boolean;
    beforeEach(() => {
      originalGetContext = canvasProto.getContext;
      canvasProto.getContext = vi.fn(
        () => null,
      ) as unknown as typeof canvasProto.getContext;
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

    const COLUMNS = ['Warehouse Data Storage 0', 'Center 1', 'Support 2'];
    const ROWS = [
      'Portal North 0',
      'Customer Support Desk 1',
      'Data Warehouse West 2',
      'Mobile Device Fleet 3',
      'Security Operations 4',
      'Marketing Automation Hub 5',
      'Developer Tools Bundle 6',
      'Field Sales Region 7',
      'Mon 8',
    ];
    const cells = ROWS.flatMap((row, r) =>
      COLUMNS.map((column, c) => ({column, row, value: (r * 3 + c) % 7})),
    );

    type Edges = readonly (('top' | 'bottom' | 'left' | 'right') | null)[];
    type Commit = {edges: string; geometry: string};

    // Each commit's set of edges with a label room, read from Chart's room
    // store, and its plot geometry: the total margin and plot size Chart
    // gives its children, the plot origin and the axis offsets.
    const roomStore: {current: LabelRoomStore | null} = {current: null};
    const plot: {current: string} = {current: ''};
    function RoomStoreProbe() {
      roomStore.current = useContext(ChartLabelRoomContext)?.store ?? null;
      const {margin, width, height} = useChart();
      plot.current = `margin ${margin.top},${margin.right},${margin.bottom},${margin.left} plot ${width}x${height}`;
      return null;
    }
    let commits: Commit[] = [];
    function recordCommit() {
      const svg = document.querySelector('svg[role="img"]');
      const commit = {
        edges: Object.keys(roomStore.current?.getRooms() ?? {})
          .sort()
          .join(','),
        geometry: [
          plot.current,
          svg?.querySelector(':scope > g')?.getAttribute('transform'),
          ...Array.from(
            svg?.querySelectorAll('g[role="group"]') ?? [],
            group =>
              `${group.getAttribute('aria-label')}@${group.getAttribute('transform')}`,
          ),
        ].join(' '),
      };
      const last = commits.at(-1);
      if (last?.edges !== commit.edges || last.geometry !== commit.geometry) {
        commits.push(commit);
      }
    }

    function grid(edges: Edges, height: number) {
      return (
        <Profiler id="grid" onRender={recordCommit}>
          <Chart
            data={cells}
            xKey="column"
            height={height}
            series={[
              heatmapGL({
                xKey: 'column',
                yKey: 'row',
                valueKey: 'value',
                colorRange: ['#ffffff', '#000000'],
              }),
            ]}
            axes={
              <>
                <RoomStoreProbe />
                {edges.map(
                  edge =>
                    edge && (
                      <ChartAxis key={edge} position={edge} animated={false} />
                    ),
                )}
              </>
            }
          />
        </Profiler>
      );
    }

    async function flushRemovals() {
      // A removed axis releases its room one microtask after its commit.
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
    }

    // Runs one change and checks PR1 for it: after the last change to the set
    // of edges with a room, at most three commits change the geometry.
    async function settle(change: () => void) {
      const from = commits.length;
      change();
      await flushRemovals();
      const phase = commits.slice(Math.max(0, from - 1));
      let lastEdgeChange = 0;
      for (let i = 1; i < phase.length; i++) {
        if (phase[i].edges !== phase[i - 1].edges) {
          lastEdgeChange = i;
        }
      }
      let geometryChanges = 0;
      for (let i = lastEdgeChange + 1; i < phase.length; i++) {
        if (phase[i].geometry !== phase[i - 1].geometry) {
          geometryChanges++;
        }
      }
      expect(geometryChanges).toBeLessThanOrEqual(3);
      return commits.at(-1)?.geometry;
    }

    // The independent oracle for each settled state: a fresh mount of the
    // same axes at the same size.
    async function freshGeometry(edges: Edges, height: number, width: number) {
      commits = [];
      const fresh = render(grid(edges, height));
      reportWidth(width);
      await flushRemovals();
      const geometry = commits.at(-1)?.geometry;
      fresh.unmount();
      return geometry;
    }

    beforeEach(() => {
      commits = [];
      roomStore.current = null;
    });

    it.each([
      [['bottom', 'left'] as const, 183, 721],
      [['top', 'left'] as const, 183, 721],
      [['bottom', 'right'] as const, 183, 721],
      [['bottom', 'left'] as const, 240, 390],
      [['top', 'right'] as const, 160, 520],
    ])(
      'settles %j at %ipx tall and %ipx wide (PR1)',
      async (edges, height, width) => {
        const {rerender} = render(grid(edges, height));
        await settle(() => reportWidth(width));
        const side = screen.getByRole('group', {name: `${edges[1]} axis`});
        expect(side.querySelectorAll('text').length).toBeGreaterThan(0);
        // A render with nothing changed commits the same geometry.
        const settled = commits.length;
        rerender(grid(edges, height));
        await flushRemovals();
        expect(commits).toHaveLength(settled);
      },
    );

    it('settles after an axis changes edge, a resize and an unmount, as a fresh mount does (PR1, FR9)', async () => {
      const steps: [string, Edges, number, number][] = [
        ['mount', ['bottom', 'left'], 183, 721],
        ['bottom to top', ['top', 'left'], 183, 721],
        ['left to right', ['top', 'right'], 183, 721],
        ['both edges', ['bottom', 'left'], 240, 721],
        ['resize', ['bottom', 'left'], 240, 390],
        ['unmount the left axis', ['bottom', null], 240, 390],
      ];
      const results: [string, string | undefined][] = [];
      let view: ReturnType<typeof render> | null = null;
      let width = 0;
      for (const [name, edges, height, nextWidth] of steps) {
        const settled = await settle(() => {
          if (!view) {
            view = render(grid(edges, height));
          } else {
            view.rerender(grid(edges, height));
          }
          if (nextWidth !== width) {
            reportWidth(nextWidth);
            width = nextWidth;
          }
        });
        // A render with nothing changed commits the same geometry.
        const count = commits.length;
        view!.rerender(grid(edges, height));
        await flushRemovals();
        expect(commits, name).toHaveLength(count);
        results.push([name, settled]);
      }
      view!.unmount();
      for (const [index, [name, settled]] of results.entries()) {
        const [, edges, height, stepWidth] = steps[index];
        expect(settled, name).toBe(
          await freshGeometry(edges, height, stepWidth),
        );
      }
    });
  });

  it('labels the first and last rows of a dense side axis (FR5, DEC-2)', () => {
    const canvasProto = HTMLCanvasElement.prototype;
    const svgProto = SVGElement.prototype as unknown as {
      getScreenCTM?: () => unknown;
    };
    const originalGetContext = canvasProto.getContext;
    const hadGetScreenCTM = 'getScreenCTM' in svgProto;
    canvasProto.getContext = vi.fn(
      () => null,
    ) as unknown as typeof canvasProto.getContext;
    if (!hadGetScreenCTM) {
      svgProto.getScreenCTM = () => null;
    }
    try {
      const rows = Array.from({length: 60}, (_, i) => `Row ${i + 1}`);
      render(
        <Chart
          data={rows.map((row, i) => ({column: 'A', row, value: i % 7}))}
          xKey="column"
          height={300}
          series={[
            heatmapGL({
              xKey: 'column',
              yKey: 'row',
              valueKey: 'value',
              colorRange: ['#ffffff', '#000000'],
            }),
          ]}
          axes={
            <>
              <ChartAxis position="bottom" animated={false} />
              <ChartAxis position="left" animated={false} />
            </>
          }
        />,
      );
      reportWidth(600);
      const drawn = tickLabels('left axis');
      // Rows under 14 px thin out, but the first and last rows keep a label.
      expect(drawn.length).toBeLessThan(rows.length);
      expect(drawn[0]).toBe('Row 1');
      expect(drawn.at(-1)).toBe('Row 60');
    } finally {
      canvasProto.getContext = originalGetContext;
      if (!hadGetScreenCTM) {
        delete svgProto.getScreenCTM;
      }
    }
  });

  it('adds no node per category for a format that returns empty text (PR1)', () => {
    const data = Array.from({length: 1000}, (_, i) => ({
      product: `Product ${i}`,
      revenue: i,
    }));
    render(
      <Chart
        data={data}
        xKey="product"
        series={[bar('revenue')]}
        axes={
          <ChartAxis position="bottom" animated={false} formatTick={() => ''} />
        }
      />,
    );
    reportWidth(500);
    const axis = screen.getByRole('group', {name: 'bottom axis'});
    expect(axis.querySelectorAll('text')).toHaveLength(0);
    expect(axis.querySelectorAll('g')).toHaveLength(0);
  });

  it('keeps the data table row headers in the table text (AR1)', () => {
    const {container} = renderProducts(
      <ChartAxis position="bottom" animated={false} />,
      390,
    );
    const headers = Array.from(
      container.querySelectorAll('table tbody th'),
      th => th.textContent,
    );
    expect(headers).toEqual(PRODUCTS);
  });
});

// ─── Time axis (module:Chart/timeScale FR4, FR5, FR8, FR9; spec:AST-115 FR17) ─

describe('ChartAxis on a time axis', () => {
  const T0 = Date.UTC(2024, 0, 1);
  const DAY = 86_400_000;
  const ORIGINAL_TZ = process.env.TZ;
  const days = (count: number) =>
    Array.from({length: count}, (_, i) => ({
      day: new Date(T0 + i * DAY),
      v: i + 1,
    }));
  const plain = (text: string) => text.replace(/\u202f/g, ' ');

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = ORIGINAL_TZ;
    }
  });

  function renderTime(
    axes: React.ReactNode,
    data: Record<string, unknown>[],
    {
      width = 600,
      ...props
    }: Partial<React.ComponentProps<typeof Chart>> & {width?: number} = {},
  ) {
    const utils = render(
      <Chart
        data={data}
        xKey="day"
        xScaleType="time"
        xTimezoneID="UTC"
        series={[line('v')]}
        axes={axes}
        {...props}
      />,
    );
    reportWidth(width);
    return utils;
  }

  const bottomTicks = () =>
    Array.from(
      screen.getByRole('group', {name: 'bottom axis'}).querySelectorAll('text'),
    );
  const tickOffsets = () =>
    bottomTicks().map(
      text => (text.parentElement as HTMLElement).style.transform,
    );

  it('puts day ticks at their instants with the first date in full', () => {
    renderTime(<ChartAxis position="bottom" tickCount={4} />, days(5));
    expect(bottomTicks().map(text => text.textContent)).toEqual([
      'Jan 1, 2024',
      'Jan 2',
      'Jan 3',
      'Jan 4',
      'Jan 5',
    ]);
    // The 528 px plot puts one day every 132 px.
    expect(tickOffsets()).toEqual([
      'translateX(0px)',
      'translateX(132px)',
      'translateX(264px)',
      'translateX(396px)',
      'translateX(528px)',
    ]);
  });

  it('draws every label on one line, unturned, even when it thins', () => {
    const {container} = renderTime(
      <ChartAxis position="bottom" tickCount={31} />,
      days(31),
      {width: 300},
    );
    const ticks = bottomTicks();
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.length).toBeLessThan(31);
    for (const text of ticks) {
      expect(text.querySelector('tspan')).toBeNull();
      expect(text.getAttribute('transform')).toBeNull();
    }
    expect(
      container.querySelector('[role="group"] text[transform]'),
    ).toBeNull();
  });

  it('calls formatTick once per tick with a Date, and not on hover', () => {
    const svgProto = SVGSVGElement.prototype as unknown as {
      createSVGPoint?: () => unknown;
    };
    const elementProto = SVGElement.prototype as unknown as {
      getScreenCTM?: () => unknown;
    };
    const saved = {
      point: svgProto.createSVGPoint,
      ctm: elementProto.getScreenCTM,
    };
    svgProto.createSVGPoint = () => {
      const point = {
        x: 0,
        y: 0,
        matrixTransform: () => ({x: point.x, y: point.y}),
      };
      return point;
    };
    elementProto.getScreenCTM = () => ({inverse: () => ({})});
    try {
      const calls: unknown[] = [];
      const {container} = renderTime(
        <ChartAxis
          position="bottom"
          tickCount={4}
          formatTick={value => {
            calls.push(value);
            return null;
          }}
        />,
        days(5),
      );
      expect(calls).toHaveLength(5);
      expect(calls.every(value => value instanceof Date)).toBe(true);
      expect((calls as Date[]).map(date => date.getTime())).toEqual(
        days(5).map(row => row.day.getTime()),
      );
      const capture = container.querySelector('rect[fill="transparent"]');
      fireEvent.pointerMove(capture as Element, {clientX: 100, clientY: 50});
      fireEvent.pointerMove(capture as Element, {clientX: 300, clientY: 50});
      expect(calls).toHaveLength(5);
    } finally {
      svgProto.createSVGPoint = saved.point;
      elementProto.getScreenCTM = saved.ctm;
    }
  });

  it('shows the default text for a null formatTick result and a returned string as given', () => {
    renderTime(
      <ChartAxis
        position="bottom"
        tickCount={4}
        formatTick={value =>
          (value as Date).getUTCDate() === 3 ? 'Wednesday' : undefined
        }
      />,
      days(5),
    );
    expect(bottomTicks().map(text => text.textContent)).toEqual([
      'Jan 1, 2024',
      'Jan 2',
      'Wednesday',
      'Jan 4',
      'Jan 5',
    ]);
  });

  it('reads local hours with an offset at the repeated hour, and UTC on request', () => {
    process.env.TZ = 'America/Los_Angeles';
    expect(new Date(T0).getTimezoneOffset()).toBe(480);
    const hours = Array.from({length: 6}, (_, i) => ({
      day: new Date(Date.parse('2024-11-03T07:00:00Z') + i * 3_600_000),
      v: i,
    }));
    const {unmount} = renderTime(
      <ChartAxis position="bottom" tickCount={6} />,
      hours,
      {width: 1200, xTimezoneID: undefined, margin: {left: 100, right: 60}},
    );
    expect(bottomTicks().map(text => plain(text.textContent ?? ''))).toEqual([
      'Nov 3, 2024, 12:00 AM',
      '1:00 AM GMT-7',
      '1:00 AM GMT-8',
      '2:00 AM',
      '3:00 AM',
      '4:00 AM',
    ]);
    unmount();
    renderTime(<ChartAxis position="bottom" tickCount={6} />, hours, {
      width: 1200,
      margin: {left: 100, right: 60},
    });
    expect(bottomTicks().map(text => plain(text.textContent ?? ''))).toEqual([
      'Nov 3, 2024, 7:00 AM',
      '8:00 AM',
      '9:00 AM',
      '10:00 AM',
      '11:00 AM',
      '12:00 PM',
    ]);
  });

  it('puts day ticks on local midnight at +05:30, and on UTC midnight in UTC', () => {
    process.env.TZ = 'Asia/Kolkata';
    expect(new Date(T0).getTimezoneOffset()).toBe(-330);
    const rows = [
      {day: new Date('2024-01-01T00:00:00+05:30'), v: 1},
      {day: new Date('2024-01-04T00:00:00+05:30'), v: 2},
    ];
    const {unmount} = renderTime(
      <ChartAxis position="bottom" tickCount={3} />,
      rows,
      {xTimezoneID: 'local'},
    );
    expect(bottomTicks().map(text => text.textContent)).toEqual([
      'Jan 1, 2024',
      'Jan 2',
      'Jan 3',
      'Jan 4',
    ]);
    unmount();
    renderTime(<ChartAxis position="bottom" tickCount={3} />, rows);
    // UTC midnights inside 31 Dec 18:30 to 3 Jan 18:30 UTC.
    expect(bottomTicks().map(text => text.textContent)).toEqual([
      'Jan 1, 2024',
      'Jan 2',
      'Jan 3',
    ]);
  });

  it('prints at most a positive whole maxTicks, at calendar boundaries', () => {
    renderTime(
      <ChartAxis position="bottom" tickCount={4} maxTicks={2} />,
      days(5),
    );
    expect(bottomTicks().map(text => text.textContent)).toEqual([
      'Jan 1, 2024',
      'Jan 5',
    ]);
  });

  it('truncates once and gives each shortened label a target with its full text', () => {
    const {container} = renderTime(
      <ChartAxis position="bottom" tickCount={4} truncate={3} />,
      days(5),
    );
    const texts = bottomTicks().map(text => text.textContent ?? '');
    expect(texts[0]).toBe('Jan\u2026');
    expect(texts.every(text => text.split('\u2026').length <= 2)).toBe(true);
    const shortened = texts.filter(text => text.endsWith('\u2026'));
    const targets = Array.from(
      container.querySelectorAll<HTMLElement>('svg ~ span:not([hidden])'),
    );
    expect(targets).toHaveLength(shortened.length);
  });

  it('draws no ticks with a tick count of 0 or without a domain', () => {
    const {unmount} = renderTime(
      <ChartAxis position="bottom" tickCount={0} />,
      days(5),
    );
    expect(bottomTicks()).toHaveLength(0);
    unmount();
    renderTime(<ChartAxis position="bottom" />, [{day: null, v: 1}]);
    expect(bottomTicks()).toHaveLength(0);
  });

  it('keeps numeric ticks on the y axis', () => {
    renderTime(<ChartAxis position="left" />, days(5));
    const labels = Array.from(
      screen.getByRole('group', {name: 'left axis'}).querySelectorAll('text'),
      text => text.textContent,
    );
    expect(labels.length).toBeGreaterThan(1);
    expect(labels.every(text => /^-?\d+(\.\d+)?$/.test(text ?? ''))).toBe(true);
  });
});

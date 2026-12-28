// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file valueFormat.test.tsx
 * @input Uses vitest, @testing-library/react, react-dom server and client
 *        roots, the full Temporal polyfill, Chart, ChartTooltip, ChartAxis,
 *        marks and built-in formatters. Platform Intl and the en.json catalog
 *        give the expected text.
 * @output Tests for series and x value formats on the default tooltip and the
 *         hidden data table: formatted rows and cells, agreement between both
 *         surfaces, empty values, the provider locale and calendar, server and
 *         client text, and display-only formatting
 * @position Cross-component test for Chart, ChartTooltip and valueText.ts
 */

import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, act, within} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import {hydrateRoot} from 'react-dom/client';
import {scaleBand, scaleLinear} from 'd3-scale';
import {InternationalizationProvider} from '@astryxdesign/core';
import {Temporal as TemporalPolyfill} from 'temporal-polyfill/full';
import {Chart} from './Chart';
import {ChartAxis} from './ChartAxis';
import {ChartProvider, useChart} from './ChartContext';
import {ChartTooltip} from './ChartTooltip';
import {
  compactNumber,
  currency,
  fullNumber,
  monthYear,
  percent,
} from './formatters';
import {bar} from './marks/bar';
import {candlestick} from './marks/candlestick';
import {line} from './marks/line';
import type {TooltipSeriesValue} from './tooltip';
import type {ChartContext, ChartValueFormat, SeriesDef} from './types';

const englishCatalog = JSON.parse(
  readFileSync(join(__dirname, '../../core/locales/en.json'), 'utf8'),
) as Record<string, {defaultMessage: string}>;
const NO_DATA = englishCatalog['@astryx.chart.noData'].defaultMessage;
/** A distinct translation, so a test can tell it from the English default. */
const FR_NO_DATA = 'Aucune donnée';
const noDataFor = (locale: string) => (locale === 'fr' ? FR_NO_DATA : NO_DATA);
const catalogFor = (locale: string) => ({
  [locale]: {'@astryx.chart.noData': {defaultMessage: noDataFor(locale)}},
});

// ─── Oracles: platform Intl, independent of the built-in formatters ─────

const compactIn = (locale: string) =>
  new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  });
const percentIn = (locale: string) =>
  new Intl.NumberFormat(locale, {style: 'percent', maximumFractionDigits: 1});
const monthYearIn = (locale: string, calendar: 'gregory' | 'persian') =>
  new Intl.DateTimeFormat(locale, {
    month: 'short',
    year: 'numeric',
    calendar,
    timeZone: 'UTC',
  });

/** UTC midnight of a `YYYY-MM-DD` string. */
function utcDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Runs `run` as a server would: without a global `document`. */
function withoutDocument<T>(run: () => T): T {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: undefined,
  });
  try {
    return run();
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, 'document', descriptor);
    }
  }
}

// ─── Fixtures ────────────────────────────────────────────────────────────

/** A revenue count beside a margin ratio, with an empty value in each. */
const MIXED = [
  {month: '2025-01-05', revenue: 152300, margin: 0.25},
  {month: '2025-02-05', revenue: null, margin: 0.312},
  {month: '2025-03-05', revenue: 98000, margin: undefined},
  {month: '2025-04-05', revenue: 1250, margin: 0},
];

const mixedSeries = (): SeriesDef[] => [
  bar('revenue', {label: 'Revenue', formatValue: compactNumber}),
  line('margin', {label: 'Margin', formatValue: percent}),
];

/** The expected text of each MIXED row: x, revenue, margin. */
function mixedText(
  locale: string,
  calendar: 'gregory' | 'persian' = 'gregory',
): string[][] {
  const month = monthYearIn(locale, calendar);
  const compact = compactIn(locale);
  const pct = percentIn(locale);
  const noData = noDataFor(locale);
  return MIXED.map(row => [
    month.format(utcDate(row.month)),
    row.revenue == null ? noData : compact.format(row.revenue),
    row.margin == null ? noData : pct.format(row.margin),
  ]);
}

// ─── Harness ─────────────────────────────────────────────────────────────

let resizeCallback: ResizeObserverCallback | undefined;
let observedElement: Element | undefined;
let chartContext: ChartContext | undefined;

const svgSvgProto = SVGSVGElement.prototype as unknown as {
  createSVGPoint?: () => unknown;
};
const svgProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};
let originalCreateSVGPoint: typeof svgSvgProto.createSVGPoint;
let originalGetScreenCTM: typeof svgProto.getScreenCTM;

beforeEach(() => {
  resizeCallback = undefined;
  observedElement = undefined;
  chartContext = undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe(element: Element) {
        observedElement = element;
      }
      unobserve() {}
      disconnect() {}
    },
  );
  // jsdom has no SVG geometry. An identity transform maps clientX straight to
  // the plot x, so a pointer move at a point's px hovers that point.
  originalCreateSVGPoint = svgSvgProto.createSVGPoint;
  originalGetScreenCTM = svgProto.getScreenCTM;
  svgSvgProto.createSVGPoint = () => {
    const point = {
      x: 0,
      y: 0,
      matrixTransform: () => ({x: point.x, y: point.y}),
    };
    return point;
  };
  svgProto.getScreenCTM = () => ({inverse: () => ({})});
});

afterEach(() => {
  vi.unstubAllGlobals();
  svgSvgProto.createSVGPoint = originalCreateSVGPoint;
  svgProto.getScreenCTM = originalGetScreenCTM;
});

function reportWidth(width: number) {
  if (!observedElement) {
    throw new Error('Chart did not subscribe to ResizeObserver');
  }
  act(() => {
    resizeCallback?.(
      [
        {
          target: observedElement,
          contentRect: {width},
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    );
  });
}

function CaptureContext() {
  chartContext = useChart();
  return null;
}

/** Moves the pointer onto the plotted point of one data row. */
function hover(index: number) {
  if (!chartContext) {
    throw new Error('Render <CaptureContext /> inside the chart');
  }
  let px = Number.NaN;
  for (const points of chartContext.resolved.values()) {
    const point = points.find(p => p.dataIndex === index);
    if (point && Number.isFinite(point.px)) {
      px = point.px;
      break;
    }
  }
  const eventRect = document.querySelector('svg rect[fill="transparent"]');
  if (!eventRect) {
    throw new Error('No event-capture rect');
  }
  act(() => {
    eventRect.dispatchEvent(
      new MouseEvent('pointermove', {bubbles: true, clientX: px, clientY: 0}),
    );
  });
}

const card = () => document.querySelector('[role="tooltip"]') as HTMLElement;

const cardLeaves = () =>
  Array.from(card().querySelectorAll('*'))
    .filter(el => el.children.length === 0 && el.textContent !== '')
    .map(el => el.textContent);

/** Card leaf texts, blank leaves included, for a card without swatches. */
const cardLeavesWithBlanks = () =>
  Array.from(card().querySelectorAll('*'))
    .filter(el => el.children.length === 0)
    .map(el => el.textContent);

/** The hidden table's text, one array per row (header row first). */
const tableText = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .map(row =>
      Array.from(row.querySelectorAll('th, td'), cell => cell.textContent),
    );

const tableBody = () => tableText().slice(1);

function renderMixed(
  props: Partial<React.ComponentProps<typeof Chart>> = {},
  wrap: (chart: React.ReactElement) => React.ReactElement = chart => chart,
) {
  const tree = (extra: Partial<React.ComponentProps<typeof Chart>> = {}) =>
    wrap(
      <Chart
        data={MIXED}
        xKey="month"
        series={mixedSeries()}
        formatXValue={monthYear}
        tooltip
        {...props}
        {...extra}>
        <CaptureContext />
      </Chart>,
    );
  const utils = render(tree());
  reportWidth(600);
  return utils;
}

// ─── Tooltip ─────────────────────────────────────────────────────────────

describe('value formats in the tooltip', () => {
  it('formats the heading and the bare value of a single series', () => {
    render(
      <Chart
        data={MIXED}
        xKey="month"
        series={[bar('revenue', {formatValue: compactNumber})]}
        formatXValue={monthYear}
        tooltip>
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    hover(0);
    expect(cardLeaves()).toEqual([
      monthYearIn('en', 'gregory').format(utcDate('2025-01-05')),
      compactIn('en').format(152300),
    ]);
  });

  it('formats each labelled row with its own series format', () => {
    renderMixed();
    const expected = mixedText('en');
    hover(0);
    expect(cardLeaves()).toEqual([
      expected[0][0],
      'Revenue',
      expected[0][1],
      'Margin',
      expected[0][2],
    ]);
  });

  it('formats the open value of a candlestick row', () => {
    const ohlc = [
      {day: 'Mon', o: 1200, h: 1500, l: 1100, c: 1400},
      {day: 'Tue', o: 1400, h: 1600, l: 1300, c: 1350},
    ];
    render(
      <Chart
        data={ohlc}
        xKey="day"
        series={[
          candlestick({
            open: 'o',
            high: 'h',
            low: 'l',
            close: 'c',
            formatValue: currency('$'),
          }),
        ]}
        tooltip>
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    hover(1);
    expect(cardLeaves()).toEqual(['Tue', `$${compactIn('en').format(1400)}`]);
  });

  it('passes a custom render the raw values and the shown text of each row', () => {
    const renderRows = vi.fn(
      (_xValue: unknown, _rows: TooltipSeriesValue[]) => null,
    );
    renderMixed({tooltip: {render: renderRows}});
    const expected = mixedText('en');
    hover(0);
    expect(renderRows).toHaveBeenLastCalledWith('2025-01-05', [
      expect.objectContaining({
        key: 'revenue',
        value: 152300,
        formattedValue: expected[0][1],
      }),
      expect.objectContaining({
        key: 'margin',
        value: 0.25,
        formattedValue: expected[0][2],
      }),
    ]);
  });

  it('shows the formattedValue of each row in the default body', () => {
    let rows: TooltipSeriesValue[] = [];
    const {unmount} = renderMixed({
      tooltip: {
        render: (_x, r) => {
          rows = r;
          return null;
        },
      },
    });
    hover(1);
    unmount();

    renderMixed();
    hover(1);
    const leaves = cardLeaves();
    expect(rows.map(r => r.formattedValue)).toEqual([leaves[2], leaves[4]]);
    expect(leaves).toEqual([
      mixedText('en')[1][0],
      'Revenue',
      NO_DATA,
      'Margin',
      mixedText('en')[1][2],
    ]);
  });

  it('formats the heading of a directly composed ChartTooltip', () => {
    const series = mixedSeries();
    render(
      <Chart data={MIXED} xKey="month" series={series} formatXValue={monthYear}>
        <ChartTooltip series={series} />
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    expect(chartContext?.formatXValue).toBe(monthYear);
    hover(3);
    expect(cardLeaves()).toEqual([
      mixedText('en')[3][0],
      'Revenue',
      mixedText('en')[3][1],
      'Margin',
      mixedText('en')[3][2],
    ]);
  });

  it('uses the chart formatting context under a nested provider', () => {
    const series = mixedSeries();
    render(
      <InternationalizationProvider locale="en" messages={catalogFor('en')}>
        <Chart
          data={MIXED}
          xKey="month"
          series={series}
          formatXValue={monthYear}>
          <InternationalizationProvider locale="fr" messages={catalogFor('fr')}>
            <ChartTooltip series={series} />
          </InternationalizationProvider>
          <CaptureContext />
        </Chart>
      </InternationalizationProvider>,
    );
    reportWidth(600);
    const en = mixedText('en');
    expect(tableBody()).toEqual(en);
    hover(1);
    expect(cardLeaves()).toEqual([
      en[1][0],
      'Revenue',
      en[1][1],
      'Margin',
      en[1][2],
    ]);
  });

  it('formats no heading for a custom render, which still gets row text', () => {
    const formatX = vi.fn<ChartValueFormat>(value => `x ${String(value)}`);
    const renderRows = vi.fn((xValue: unknown, rows: TooltipSeriesValue[]) => (
      <span>
        {String(xValue)}: {rows.map(row => row.formattedValue).join(', ')}
      </span>
    ));
    const rows = Array.from({length: 101}, (_, i) => ({month: `m${i}`, v: i}));
    render(
      <Chart
        data={rows}
        xKey="month"
        series={[bar('v', {formatValue: value => `#${String(value)}`})]}
        formatXValue={formatX}
        tooltip={{render: renderRows}}>
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    // The data summary formats its places when it renders; the hover alone
    // must call the x format no more.
    formatX.mockClear();
    hover(3);
    expect(formatX).not.toHaveBeenCalled();
    expect(card().textContent).toBe('m3: #3');
  });
});

// ─── Hidden data table ───────────────────────────────────────────────────

describe('value formats in the hidden data table', () => {
  it('formats row headers with formatXValue and cells with the series format', () => {
    renderMixed();
    expect(tableText()[0]).toEqual(['month', 'revenue', 'margin']);
    expect(tableBody()).toEqual(mixedText('en'));
  });

  it('formats every candlestick column with the series format', () => {
    const dollars = (n: number) => `$${compactIn('en').format(n)}`;
    render(
      <Chart
        data={[{day: 'Mon', o: 1200, h: 1500, l: 1100, c: 1400}]}
        xKey="day"
        series={[
          candlestick({
            open: 'o',
            high: 'h',
            low: 'l',
            close: 'c',
            formatValue: currency('$'),
          }),
        ]}
      />,
    );
    reportWidth(600);
    expect(tableBody()).toEqual([
      ['Mon', dollars(1200), dollars(1500), dollars(1100), dollars(1400)],
    ]);
  });

  it('shows the same text as the tooltip row for every row and series', () => {
    renderMixed();
    const table = tableBody();
    expect(table).toEqual(mixedText('en'));
    MIXED.forEach((_row, i) => {
      hover(i);
      const leaves = cardLeaves();
      expect([leaves[0], leaves[2], leaves[4]]).toEqual(table[i]);
    });
  });

  it('uses the first series that reads a shared key for the column', () => {
    const plan: ChartValueFormat = value => `plan ${String(value)}`;
    const actual: ChartValueFormat = value => `actual ${String(value)}`;
    render(
      <Chart
        data={[{month: 'Jan', revenue: 100}]}
        xKey="month"
        series={[
          line('revenue', {label: 'Plan', formatValue: plan}),
          bar('revenue', {label: 'Actual', formatValue: actual}),
        ]}
        tooltip>
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    expect(tableBody()).toEqual([['Jan', 'plan 100']]);
    hover(0);
    expect(cardLeaves()).toEqual([
      'Jan',
      'Plan',
      'plan 100',
      'Actual',
      'actual 100',
    ]);
  });

  it('keeps the 100-cell limit, and above it formats only the extremes', () => {
    const format = vi.fn<ChartValueFormat>(value => `#${String(value)}`);
    const rows = (count: number) =>
      Array.from({length: count}, (_, i) => ({month: `m${i}`, a: i, b: i}));
    const series = () => [
      bar('a', {formatValue: format}),
      line('b', {formatValue: format}),
    ];

    const {unmount} = render(
      <Chart data={rows(50)} xKey="month" series={series()} />,
    );
    reportWidth(600);
    expect(tableBody()).toHaveLength(50);
    expect(tableBody()[49]).toEqual(['m49', '#49', '#49']);
    unmount();

    format.mockClear();
    render(<Chart data={rows(51)} xKey="month" series={series()} />);
    reportWidth(600);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    // The summary reads each column's lowest and highest value, 0 and 50, and
    // formats nothing else.
    expect(format.mock.calls.map(([value]) => value)).toEqual([0, 50, 0, 50]);
  });
});

// ─── Empty values and nullish results ────────────────────────────────────

describe('value formats with empty values', () => {
  it('calls the format for an empty value and shows its text on both surfaces', () => {
    const format = vi.fn<ChartValueFormat>(value =>
      value == null ? 'not reported' : String(value),
    );
    const formatX = vi.fn<ChartValueFormat>(value =>
      value == null ? 'no month' : String(value),
    );
    render(
      <Chart
        data={[
          {month: 'Jan', revenue: 5},
          {month: null, revenue: null},
          {month: 'Mar', revenue: undefined},
        ]}
        xKey="month"
        series={[bar('revenue', {label: 'Revenue', formatValue: format})]}
        formatXValue={formatX}
        tooltip>
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    expect(format).toHaveBeenCalledWith(null, 'en', 'gregory');
    expect(format).toHaveBeenCalledWith(undefined, 'en', 'gregory');
    expect(formatX).toHaveBeenCalledWith(null, 'en', 'gregory');
    expect(tableBody()).toEqual([
      ['Jan', '5'],
      ['no month', 'not reported'],
      ['Mar', 'not reported'],
    ]);
    hover(1);
    expect(cardLeaves()).toEqual(['no month', 'not reported']);
    hover(2);
    expect(cardLeaves()).toEqual(['Mar', 'not reported']);
  });

  it('shows the translated phrase for a nullish result and keeps an empty string', () => {
    const format: ChartValueFormat = value =>
      value === 1 ? null : value === 2 ? undefined : value === 3 ? '' : 'x';
    const formatX: ChartValueFormat = value =>
      value === 'Jan' ? null : value === 'Feb' ? '' : String(value);
    render(
      <InternationalizationProvider locale="fr" messages={catalogFor('fr')}>
        <Chart
          data={[
            {month: 'Jan', v: 1},
            {month: 'Feb', v: 2},
            {month: 'Mar', v: 3},
          ]}
          xKey="month"
          series={[bar('v', {formatValue: format})]}
          formatXValue={formatX}
          tooltip>
          <CaptureContext />
        </Chart>
      </InternationalizationProvider>,
    );
    reportWidth(600);
    const expected = [
      [FR_NO_DATA, FR_NO_DATA],
      ['', FR_NO_DATA],
      ['Mar', ''],
    ];
    expect(tableBody()).toEqual(expected);
    expected.forEach((row, i) => {
      hover(i);
      expect(cardLeavesWithBlanks()).toEqual(row);
    });
  });

  it.each([
    ['en', 'no format', undefined],
    [
      'en',
      'a nullish formatXValue',
      ((value: unknown) =>
        value == null ? null : String(value)) as ChartValueFormat,
    ],
    ['fr', 'no format', undefined],
    [
      'fr',
      'a nullish formatXValue',
      ((value: unknown) =>
        value == null ? undefined : String(value)) as ChartValueFormat,
    ],
  ])(
    'reads the %s no-data text as the heading for an empty x with %s',
    (locale, _case, formatXValue) => {
      // English comes from Core's own catalog; French from a supplied one.
      const messages = locale === 'en' ? {en: {}} : catalogFor('fr');
      const phrase = noDataFor(locale);
      render(
        <InternationalizationProvider locale={locale} messages={messages}>
          <Chart
            data={[
              {month: 'Jan', v: 1},
              {month: null, v: 2},
              {month: undefined, v: 3},
            ]}
            xKey="month"
            series={[bar('v')]}
            formatXValue={formatXValue}
            tooltip>
            <CaptureContext />
          </Chart>
        </InternationalizationProvider>,
      );
      reportWidth(600);
      expect(tableBody()).toEqual([
        ['Jan', '1'],
        [phrase, '2'],
        [phrase, '3'],
      ]);
      hover(1);
      expect(cardLeaves()).toEqual([phrase, '2']);
      hover(2);
      expect(cardLeaves()).toEqual([phrase, '3']);
    },
  );

  it('reads a built-in format result for an empty value as the catalog phrase', () => {
    renderMixed();
    expect(tableBody()[1][1]).toBe(NO_DATA);
    expect(tableBody()[2][2]).toBe(NO_DATA);
    hover(2);
    expect(cardLeaves()[4]).toBe(NO_DATA);
  });
});

// ─── Provider locale and calendar ────────────────────────────────────────

describe('value formats with the provider locale and calendar', () => {
  const inProvider =
    (
      locale: string,
      calendar?: React.ComponentProps<
        typeof InternationalizationProvider
      >['calendar'],
    ) =>
    (chart: React.ReactElement) => (
      <InternationalizationProvider
        locale={locale}
        calendar={calendar}
        messages={catalogFor(locale)}>
        {chart}
      </InternationalizationProvider>
    );

  it('passes the provider locale to every format', () => {
    const locales = new Set<unknown>();
    const spy: ChartValueFormat = (value, locale, calendar) => {
      locales.add(locale);
      return monthYear(value, locale, calendar);
    };
    renderMixed({formatXValue: spy}, inProvider('fr'));
    expect(locales).toEqual(new Set(['fr']));
    expect(tableBody()).toEqual(mixedText('fr'));
    hover(0);
    expect(cardLeaves()).toEqual([
      mixedText('fr')[0][0],
      'Revenue',
      mixedText('fr')[0][1],
      'Margin',
      mixedText('fr')[0][2],
    ]);
  });

  it('passes the provider calendar when Temporal supports it', () => {
    vi.stubGlobal('Temporal', TemporalPolyfill);
    const calendars = new Set<unknown>();
    const spy: ChartValueFormat = (value, locale, calendar) => {
      calendars.add(calendar);
      return monthYear(value, locale, calendar);
    };
    renderMixed({formatXValue: spy}, inProvider('en', 'persian'));
    expect(calendars).toEqual(new Set(['persian']));
    expect(mixedText('en', 'persian')[0][0]).not.toBe(mixedText('en')[0][0]);
    expect(tableBody()).toEqual(mixedText('en', 'persian'));
    hover(0);
    expect(cardLeaves()[0]).toBe(mixedText('en', 'persian')[0][0]);
  });

  it('passes gregory when the runtime cannot show the provider calendar', () => {
    vi.stubGlobal('Temporal', undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const calendars = new Set<unknown>();
    const spy: ChartValueFormat = (value, locale, calendar) => {
      calendars.add(calendar);
      return monthYear(value, locale, calendar);
    };
    renderMixed({formatXValue: spy}, inProvider('en', 'persian'));
    expect(calendars).toEqual(new Set(['gregory']));
    expect(tableBody()).toEqual(mixedText('en'));
    hover(0);
    expect(cardLeaves()[0]).toBe(mixedText('en')[0][0]);
    warn.mockRestore();
  });

  describe('a provider change with the card open', () => {
    const DUE = [
      Date.UTC(2025, 5, 15, 12),
      Date.UTC(2025, 8, 15, 12),
      Date.UTC(2025, 11, 15, 12),
    ];
    const ROWS = MIXED.slice(0, 3).map((row, i) => ({
      month: row.month,
      revenue: 152300 + i * 1000,
      due: DUE[i],
    }));
    // One Chart element, one series array and one data array for every
    // render of a test: only the provider around them changes.
    const makeTree = () => {
      const chart = (
        <Chart
          data={ROWS}
          xKey="month"
          series={[
            bar('revenue', {label: 'Revenue', formatValue: compactNumber}),
            line('due', {label: 'Due', formatValue: monthYear}),
          ]}
          formatXValue={monthYear}
          tooltip>
          <CaptureContext />
        </Chart>
      );
      return (locale: string, calendar: 'gregory' | 'persian') => (
        // One catalog for both locales keeps the "No data" text the same,
        // so only the locale or the calendar changes between renders.
        <InternationalizationProvider
          locale={locale}
          calendar={calendar}
          messages={{en: {}, fr: {}}}>
          {chart}
        </InternationalizationProvider>
      );
    };
    const expectedRows = (locale: string, calendar: 'gregory' | 'persian') =>
      ROWS.map(row => [
        monthYearIn(locale, calendar).format(utcDate(row.month)),
        compactIn(locale).format(row.revenue),
        monthYearIn(locale, calendar).format(new Date(row.due)),
      ]);
    const openCard = (rows: string[][], index: number) => [
      rows[index][0],
      'Revenue',
      rows[index][1],
      'Due',
      rows[index][2],
    ];

    it('rewrites the open card and the table when only the locale changes', () => {
      const tree = makeTree();
      const {rerender} = render(tree('en', 'gregory'));
      reportWidth(600);
      hover(1);
      expect(cardLeaves()).toEqual(openCard(expectedRows('en', 'gregory'), 1));

      rerender(tree('fr', 'gregory'));
      const fr = expectedRows('fr', 'gregory');
      expect(fr).not.toEqual(expectedRows('en', 'gregory'));
      expect(cardLeaves()).toEqual(openCard(fr, 1));
      expect(tableBody()).toEqual(fr);
    });

    it('rewrites the open card and the table when only the calendar changes', () => {
      vi.stubGlobal('Temporal', TemporalPolyfill);
      const tree = makeTree();
      const {rerender} = render(tree('en', 'gregory'));
      reportWidth(600);
      hover(1);
      expect(cardLeaves()).toEqual(openCard(expectedRows('en', 'gregory'), 1));

      rerender(tree('en', 'persian'));
      const persian = expectedRows('en', 'persian');
      expect(persian).not.toEqual(expectedRows('en', 'gregory'));
      expect(cardLeaves()).toEqual(openCard(persian, 1));
      expect(tableBody()).toEqual(persian);
    });
  });

  describe('one fullNumber() format on every surface', () => {
    const ROWS = [
      {orderSize: 1500, revenue: 1234567.5},
      {orderSize: 2500, revenue: 2345678.25},
      {orderSize: 3500, revenue: 3456789},
    ];
    const fullIn = (locale: string) => new Intl.NumberFormat(locale);
    const axisLabels = () =>
      Array.from(
        screen.getByRole('group', {name: 'left axis'}).querySelectorAll('text'),
        t => t.textContent ?? '',
      );
    const tree =
      (axisFormat: ChartValueFormat, format: ChartValueFormat) =>
      (locale: string) => (
        <InternationalizationProvider
          locale={locale}
          messages={{en: {}, fr: {}}}>
          <Chart
            data={ROWS}
            xKey="orderSize"
            series={[line('revenue', {label: 'Revenue', formatValue: format})]}
            formatXValue={format}
            axes={<ChartAxis position="left" formatTick={axisFormat} />}
            tooltip>
            <CaptureContext />
          </Chart>
        </InternationalizationProvider>
      );

    it('rewrites the card, the table and the ticks when the provider locale changes', () => {
      const ticks: unknown[] = [];
      const recordTick: ChartValueFormat = value => {
        ticks.push(value);
        return null;
      };
      const probe = render(tree(recordTick, fullNumber())('en'));
      reportWidth(600);
      probe.unmount();
      const tickValues = [...new Set(ticks)].map(Number);
      expect(tickValues.length).toBeGreaterThan(1);

      const format = fullNumber();
      const chartIn = tree(format, format);
      const {rerender} = render(chartIn('en'));
      reportWidth(600);
      const expected = (locale: string) =>
        ROWS.map(row => [
          fullIn(locale).format(row.orderSize),
          fullIn(locale).format(row.revenue),
        ]);
      hover(1);
      expect(tableBody()).toEqual(expected('en'));
      expect(tableBody()[0]).toEqual(['1,500', '1,234,567.5']);
      expect(cardLeaves()).toEqual(expected('en')[1]);
      expect(axisLabels()).toEqual(tickValues.map(v => fullIn('en').format(v)));

      rerender(chartIn('fr'));
      expect(expected('fr')).not.toEqual(expected('en'));
      expect(tableBody()).toEqual(expected('fr'));
      expect(cardLeaves()).toEqual(expected('fr')[1]);
      expect(axisLabels()).toEqual(tickValues.map(v => fullIn('fr').format(v)));
    });
  });

  describe('a full currency amount beside compact ticks', () => {
    const ROWS = [
      {quarter: 'Q1', revenue: 1234567},
      {quarter: 'Q2', revenue: -2345678.5},
    ];
    const axisLabels = () =>
      Array.from(
        screen.getByRole('group', {name: 'left axis'}).querySelectorAll('text'),
        t => t.textContent ?? '',
      );

    it('shows the full amount in the card and the table and compact ticks', () => {
      render(
        <InternationalizationProvider locale="de-DE" messages={{'de-DE': {}}}>
          <Chart
            data={ROWS}
            xKey="quarter"
            series={[
              bar('revenue', {
                label: 'Revenue',
                formatValue: currency('€', {compact: false}),
              }),
            ]}
            axes={<ChartAxis position="left" formatTick={currency('€')} />}
            tooltip>
            <CaptureContext />
          </Chart>
        </InternationalizationProvider>,
      );
      reportWidth(600);
      const full = new Intl.NumberFormat('de-DE');
      expect(tableBody()).toEqual([
        ['Q1', `€${full.format(1234567)}`],
        ['Q2', `-€${full.format(2345678.5)}`],
      ]);
      expect(tableBody()[0][1]).toBe('€1.234.567');
      hover(1);
      expect(cardLeaves()).toEqual(['Q2', `-€${full.format(2345678.5)}`]);
      const labels = axisLabels();
      expect(labels.length).toBeGreaterThan(1);
      expect(labels.some(label => label.includes('Mio.'))).toBe(true);
    });
  });

  describe('a blank or boolean value under a number built-in', () => {
    const ROWS = [
      {month: 'Jan', revenue: 1200, active: 0.5},
      {month: 'Feb', revenue: '', active: true},
      {month: 'Mar', revenue: ' ', active: false},
    ];

    it('reads the catalog phrase in the card and the table', () => {
      render(
        <Chart
          data={ROWS}
          xKey="month"
          series={[
            bar('revenue', {label: 'Revenue', formatValue: currency('$')}),
            line('active', {label: 'Active', formatValue: percent}),
          ]}
          tooltip>
          <CaptureContext />
        </Chart>,
      );
      reportWidth(600);
      expect(tableBody()).toEqual([
        ['Jan', '$1.2K', '50%'],
        ['Feb', NO_DATA, NO_DATA],
        ['Mar', NO_DATA, NO_DATA],
      ]);
      const drawnY = Array.from(chartContext!.resolved.values(), points =>
        points.map(p => Number.isFinite(p.py)),
      );
      expect(drawnY).toEqual([
        [true, false, false],
        [true, false, false],
      ]);
      hover(1);
      expect(cardLeaves()).toEqual([
        'Feb',
        'Revenue',
        NO_DATA,
        'Active',
        NO_DATA,
      ]);
      hover(2);
      expect(cardLeaves()).toEqual([
        'Mar',
        'Revenue',
        NO_DATA,
        'Active',
        NO_DATA,
      ]);
    });

    it('shows a blank band category as its category on the axis', () => {
      render(
        <Chart
          data={[
            {bucket: '', v: 1},
            {bucket: '1000', v: 2},
          ]}
          xKey="bucket"
          series={[bar('v')]}
          axes={<ChartAxis position="bottom" formatTick={compactNumber} />}
        />,
      );
      reportWidth(600);
      const labels = Array.from(
        screen
          .getByRole('group', {name: 'bottom axis'})
          .querySelectorAll('text'),
        t => t.textContent ?? '',
      );
      expect(labels).toEqual(['', '1K']);
    });
  });

  describe('a value that reads as zero on every surface', () => {
    const ROWS = [
      {step: 1, change: -0.0004},
      {step: 2, change: -0.0001},
      {step: 3, change: 0.0003},
    ];
    // The ES2022 lib types lack `signDisplay: 'negative'` (ES2023).
    const negativeSignOnly = {
      signDisplay: 'negative',
    } as unknown as Intl.NumberFormatOptions;
    const withoutNegativeZero = (options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat('en', {...options, ...negativeSignOnly});
    const axisLabels = () =>
      Array.from(
        screen.getByRole('group', {name: 'left axis'}).querySelectorAll('text'),
        t => t.textContent ?? '',
      );
    const tree = (axisFormat: ChartValueFormat) => (
      <InternationalizationProvider locale="en" messages={{en: {}}}>
        <Chart
          data={ROWS}
          xKey="step"
          series={[
            line('change', {label: 'Change', formatValue: fullNumber()}),
          ]}
          axes={<ChartAxis position="left" formatTick={axisFormat} />}
          tooltip>
          <CaptureContext />
        </Chart>
      </InternationalizationProvider>
    );

    it('writes no minus sign in the card, the table or the ticks', () => {
      const ticks: unknown[] = [];
      const probe = render(
        tree(value => {
          ticks.push(value);
          return null;
        }),
      );
      reportWidth(600);
      probe.unmount();
      const tickValues = [...new Set(ticks)].map(Number);
      expect(tickValues.some(v => v < 0)).toBe(true);

      render(tree(compactNumber));
      reportWidth(600);
      expect(tableBody().map(row => row[1])).toEqual(['0', '0', '0']);
      hover(0);
      expect(cardLeaves()).toEqual(['1', '0']);
      const compact = withoutNegativeZero({
        notation: 'compact',
        maximumFractionDigits: 1,
      });
      expect(axisLabels()).toEqual(tickValues.map(v => compact.format(v)));
      expect(axisLabels().join(' ')).not.toContain('-');
    });
  });
});

// ─── Server and client ───────────────────────────────────────────────────

describe('value formats on the server and the client', () => {
  const DATES = ['2025-01-05', '2025-03-12', '2025-06-20'];

  /** A chart context for a bottom band axis over DATES, as layout builds it. */
  function axisContext(): ChartContext {
    return {
      width: 500,
      height: 200,
      margin: {top: 24, right: 24, bottom: 32, left: 48},
      data: DATES.map(month => ({month, v: 1})),
      xKey: 'month',
      xScale: scaleBand<string>().domain(DATES).range([0, 500]).padding(0.2),
      yScale: scaleLinear().domain([0, 1]).range([200, 0]),
      resolved: new Map(),
      onPointer: () => () => {},
      svgRef: {current: null},
    };
  }

  const axisTree = (ctx: ChartContext) => (
    <InternationalizationProvider
      locale="fr"
      calendar="persian"
      messages={{fr: {}}}>
      <ChartProvider value={ctx}>
        <svg>
          <ChartAxis position="bottom" formatTick={monthYear} />
        </svg>
      </ChartProvider>
    </InternationalizationProvider>
  );

  const tickTexts = (root: ParentNode) =>
    Array.from(
      root.querySelectorAll('[role="group"] text'),
      el => el.textContent,
    );

  it('renders the same axis tick text on the server and the client', () => {
    vi.stubGlobal('Temporal', TemporalPolyfill);
    const expected = DATES.map(d =>
      monthYearIn('fr', 'persian').format(utcDate(d)),
    );

    const markup = withoutDocument(() =>
      renderToString(axisTree(axisContext())),
    );
    const serverRoot = document.createElement('div');
    serverRoot.innerHTML = markup;
    expect(tickTexts(serverRoot)).toEqual(expected);

    const {container} = render(axisTree(axisContext()));
    expect(tickTexts(container)).toEqual(expected);
  });

  it('hydrates the server markup and then shows the formatted table', () => {
    vi.stubGlobal('Temporal', TemporalPolyfill);
    const tree = (
      <InternationalizationProvider
        locale="fr"
        calendar="persian"
        messages={{fr: {}}}>
        <Chart
          data={MIXED.filter(row => row.revenue != null && row.margin != null)}
          xKey="month"
          series={mixedSeries()}
          formatXValue={monthYear}
        />
      </InternationalizationProvider>
    );
    const markup = withoutDocument(() => renderToString(tree));
    expect(markup).not.toContain('<table');

    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    host.innerHTML = markup;
    document.body.appendChild(host);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      act(() => {
        root = hydrateRoot(host, tree);
      });
      reportWidth(600);

      const expected = mixedText('fr', 'persian').filter(
        (_row, i) => MIXED[i].revenue != null && MIXED[i].margin != null,
      );
      expect(tableBody()).toEqual(expected);
      expect(error).not.toHaveBeenCalled();
    } finally {
      act(() => root?.unmount());
      host.remove();
      error.mockRestore();
    }
  });
});

// ─── Display only ────────────────────────────────────────────────────────

describe('value formats are display only', () => {
  const long: ChartValueFormat = value =>
    `${String(value)} ${'a very long unit name '.repeat(20)}`;

  function layoutOf(formatted: boolean) {
    const {unmount} = render(
      <Chart
        data={MIXED}
        xKey="month"
        series={[
          bar('revenue', formatted ? {formatValue: long} : {}),
          line('margin', formatted ? {formatValue: long} : {}),
        ]}
        formatXValue={formatted ? long : undefined}
        tooltip>
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    const ctx = chartContext!;
    const snapshot = {
      x: ctx.xScale.domain(),
      y: ctx.yScale.domain(),
      resolved: Array.from(ctx.resolved.entries()),
    };
    hover(2);
    const heading = cardLeaves()[0];
    unmount();
    return {snapshot, heading};
  }

  it('leaves scales, positions and hover selection unchanged', () => {
    const plain = layoutOf(false);
    const formatted = layoutOf(true);
    expect(formatted.snapshot).toEqual(plain.snapshot);
    expect(plain.heading).toBe('2025-03-05');
    expect(formatted.heading).toBe(long('2025-03-05', 'en', 'gregory'));
  });

  it('propagates an error that a format throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const throwing: ChartValueFormat = () => {
      throw new Error('format failed');
    };
    expect(() => {
      render(
        <Chart
          data={MIXED}
          xKey="month"
          series={[bar('revenue', {formatValue: throwing})]}
        />,
      );
      reportWidth(600);
    }).toThrow('format failed');
    error.mockRestore();
  });

  it('renders markup in the returned text as text', () => {
    const markup: ChartValueFormat = () => '<b>bold</b>';
    render(
      <Chart
        data={[{month: 'Jan', v: 1}]}
        xKey="month"
        series={[bar('v', {formatValue: markup, label: 'V'})]}
        tooltip>
        <CaptureContext />
      </Chart>,
    );
    reportWidth(600);
    const cell = screen.getByRole('cell');
    expect(cell.textContent).toBe('<b>bold</b>');
    expect(cell.querySelector('b')).toBeNull();
    hover(0);
    expect(cardLeaves()).toEqual(['Jan', '<b>bold</b>']);
    expect(card().querySelector('b')).toBeNull();
  });
});

describe('Chart time axis: default x text (AST-115 FR22)', () => {
  const ORIGINAL_TZ = process.env.TZ;
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  afterEach(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = ORIGINAL_TZ;
    }
    vi.unstubAllGlobals();
  });

  // The visually hidden table's row headers.
  const rowHeaders = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('table tbody th'), th =>
      (th.textContent ?? '').replace(/\u202f/g, ' '),
    );
  const renderTime = (
    data: Record<string, unknown>[],
    props: Partial<React.ComponentProps<typeof Chart>> = {},
  ) => {
    const utils = render(
      <Chart
        data={data}
        xKey="x"
        xScaleType="time"
        series={[line('v')]}
        {...props}
      />,
    );
    reportWidth(600);
    return utils;
  };
  // An independent oracle: the named fields, written out, in `timeZone`.
  const intl = (
    instant: number,
    options: Intl.DateTimeFormatOptions,
    timeZone?: string,
  ) =>
    new Intl.DateTimeFormat('en-US', {...options, timeZone})
      .format(instant)
      .replace(/\u202f/g, ' ');
  const DAY_FIELDS = {year: 'numeric', month: 'short', day: 'numeric'} as const;

  it('reads a daily series of Dates as dates in the local timezone', () => {
    process.env.TZ = 'America/Los_Angeles';
    const days = [0, 1, 2].map(i => new Date(2026, 5, 1 + i));
    const {container} = renderTime(days.map((x, i) => ({x, v: i})));
    expect(rowHeaders(container)).toEqual([
      'Jun 1, 2026',
      'Jun 2, 2026',
      'Jun 3, 2026',
    ]);
  });

  it('reads epoch milliseconds as the same dates', () => {
    process.env.TZ = 'Asia/Kolkata';
    const days = [0, 1].map(i => new Date(2026, 5, 1 + i).getTime());
    const {container} = renderTime(days.map((x, i) => ({x, v: i})));
    expect(rowHeaders(container)).toEqual(['Jun 1, 2026', 'Jun 2, 2026']);
  });

  it('reads a UTC axis in UTC, the day its ticks name', () => {
    process.env.TZ = 'America/Los_Angeles';
    const days = [0, 1].map(i => Date.UTC(2026, 5, 1 + i));
    const {container} = renderTime(
      days.map((x, i) => ({x: new Date(x), v: i})),
      {timezoneID: 'UTC'},
    );
    // In local time these instants fall on May 31 and June 1.
    expect(rowHeaders(container)).toEqual(['Jun 1, 2026', 'Jun 2, 2026']);
  });

  it('shows the fields down to the finest one the data uses', () => {
    process.env.TZ = 'UTC';
    const cases: [number[], Intl.DateTimeFormatOptions][] = [
      [[Date.UTC(2024, 0, 1), Date.UTC(2025, 0, 1)], {year: 'numeric'}],
      [
        [Date.UTC(2026, 0, 1), Date.UTC(2026, 3, 1)],
        {year: 'numeric', month: 'short'},
      ],
      [[Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2)], DAY_FIELDS],
      [
        [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1, 15, 30)],
        {...DAY_FIELDS, hour: 'numeric', minute: '2-digit'},
      ],
      [
        [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1, 0, 0, 5)],
        {...DAY_FIELDS, hour: 'numeric', minute: '2-digit', second: '2-digit'},
      ],
      [
        [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 1, 0, 0, 0, 250)],
        {
          ...DAY_FIELDS,
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          fractionalSecondDigits: 3,
        },
      ],
    ];
    for (const [instants, options] of cases) {
      const {container, unmount} = renderTime(
        instants.map((x, i) => ({x, v: i})),
        {timezoneID: 'UTC'},
      );
      expect(rowHeaders(container)).toEqual(
        instants.map(instant => intl(instant, options, 'UTC')),
      );
      unmount();
    }
    // Literal text for two of them, beside the oracle.
    const {container} = renderTime(
      [
        {x: Date.UTC(2026, 0, 1), v: 1},
        {x: Date.UTC(2026, 3, 1), v: 2},
      ],
      {timezoneID: 'UTC'},
    );
    expect(rowHeaders(container)).toEqual(['Jan 2026', 'Apr 2026']);
  });

  it('adds the offset to an hour that repeats when daylight saving time ends', () => {
    process.env.TZ = 'America/Los_Angeles';
    // 1:00 AM local happens twice on Nov 1, 2026: at GMT-7, then at GMT-8.
    const instants = [
      Date.UTC(2026, 10, 1, 7),
      Date.UTC(2026, 10, 1, 8),
      Date.UTC(2026, 10, 1, 9),
    ];
    const {container} = renderTime(instants.map((x, i) => ({x, v: i})));
    const fields = {...DAY_FIELDS, hour: 'numeric', minute: '2-digit'} as const;
    expect(rowHeaders(container)).toEqual([
      intl(instants[0], fields),
      intl(instants[1], {...fields, timeZoneName: 'shortOffset'}),
      intl(instants[2], {...fields, timeZoneName: 'shortOffset'}),
    ]);
    expect(rowHeaders(container)[1]).toContain('GMT-7');
    expect(rowHeaders(container)[2]).toContain('GMT-8');
  });

  it('shows the era on every x when one falls before year 1', () => {
    process.env.TZ = 'UTC';
    const before = new Date(Date.UTC(2000, 0, 1));
    before.setUTCFullYear(-1);
    const after = new Date(Date.UTC(2000, 0, 1));
    after.setUTCFullYear(2);
    const {container} = renderTime(
      [
        {x: before, v: 1},
        {x: after, v: 2},
      ],
      {timezoneID: 'UTC'},
    );
    expect(rowHeaders(container)).toEqual(['2 BC', '2 AD']);
  });

  it('shows year, month and day in another provider calendar', () => {
    vi.stubGlobal('Temporal', TemporalPolyfill);
    process.env.TZ = 'UTC';
    const months = [Date.UTC(2026, 0, 1), Date.UTC(2026, 1, 1)];
    const {container} = render(
      <InternationalizationProvider locale="en" calendar="persian">
        <Chart
          data={months.map((x, i) => ({x, v: i}))}
          xKey="x"
          xScaleType="time"
          timezoneID="UTC"
          series={[line('v')]}
        />
      </InternationalizationProvider>,
    );
    reportWidth(600);
    expect(rowHeaders(container)).toEqual(
      months.map(instant =>
        new Intl.DateTimeFormat('en', {
          ...DAY_FIELDS,
          calendar: 'persian',
          timeZone: 'UTC',
        }).format(instant),
      ),
    );
  });

  it('reads true historical offsets: seconds, era and repeated walls', () => {
    // Los Angeles local mean time at the Date lower limit is GMT-7:52:58.
    process.env.TZ = 'America/Los_Angeles';
    const lowest = -8_640_000_000_000_000;
    const first = renderTime([{x: lowest, v: 1}]);
    expect(rowHeaders(first.container)).toEqual([
      'Apr 19, 271822 BC, 4:07:02 PM',
    ]);
    first.unmount();
    // Kathmandu's 1900 offset is GMT+5:41:16; local midnight is year-exact.
    process.env.TZ = 'Asia/Kathmandu';
    const kathmandu = renderTime([
      {x: new Date(1900, 0, 1), v: 1},
      {x: new Date(1901, 0, 1), v: 2},
    ]);
    expect(rowHeaders(kathmandu.container)).toEqual(['1900', '1901']);
    kathmandu.unmount();
    // New York switched from local mean time at noon on 18 Nov 1883, so
    // 12:01 PM happened twice.
    process.env.TZ = 'America/New_York';
    const instants = ['1883-11-18T16:57:02Z', '1883-11-18T17:01:00Z'].map(iso =>
      Date.parse(iso),
    );
    const repeat = renderTime(instants.map((x, i) => ({x, v: i})));
    expect(rowHeaders(repeat.container)).toEqual([
      'Nov 18, 1883, 12:01 PM GMT-4:56:02',
      'Nov 18, 1883, 12:01 PM GMT-5',
    ]);
  });

  it('writes no table or x text on a UTC server, then reads the viewer timezone (FR4)', () => {
    const x = 1_780_272_000_000;
    const data = [
      {x, v: 1},
      {x: x + DAY, v: 2},
    ];
    // A side legend renders the chart before it measures its width.
    const tree = (scale?: 'time', timezoneID?: 'UTC') => (
      <Chart
        data={data}
        xKey="x"
        xScaleType={scale}
        timezoneID={timezoneID}
        series={[line('v')]}
        legend={{position: 'end'}}
      />
    );
    process.env.TZ = 'UTC';
    const control = withoutDocument(() => renderToString(tree()));
    expect(control).toContain('<table');
    expect(control).toContain(String(x));

    for (const [timezoneID, expected] of [
      [undefined, ['May 31, 2026, 5:00 PM', 'Jun 1, 2026, 5:00 PM']],
      ['UTC', ['Jun 1, 2026', 'Jun 2, 2026']],
    ] as const) {
      process.env.TZ = 'UTC';
      const markup = withoutDocument(() =>
        renderToString(tree('time', timezoneID)),
      );
      expect(markup).not.toContain('<table');
      expect(markup).not.toContain(String(x));
      expect(markup).not.toMatch(/2026/);

      // The viewer is in Los Angeles.
      process.env.TZ = 'America/Los_Angeles';
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const host = document.createElement('div');
      host.innerHTML = markup;
      document.body.appendChild(host);
      let root: ReturnType<typeof hydrateRoot> | undefined;
      try {
        act(() => {
          root = hydrateRoot(host, tree('time', timezoneID));
        });
        expect(host.querySelector('table')).toBeNull();
        reportWidth(600);
        expect(rowHeaders(host)).toEqual(expected);
        expect(error).not.toHaveBeenCalled();
      } finally {
        act(() => root?.unmount());
        host.remove();
        error.mockRestore();
      }
    }
  });

  it('keeps String(value) for an x that is not an instant', () => {
    const {container} = renderTime(
      [
        {x: Date.UTC(2026, 0, 2), v: 1},
        {x: 'later', v: 2},
      ],
      {timezoneID: 'UTC'},
    );
    expect(rowHeaders(container)).toEqual(['Jan 2, 2026', 'later']);
  });

  it('lets formatXValue replace the default, a null result included', () => {
    const data = [{x: Date.UTC(2026, 0, 1), v: 1}];
    const {container, unmount} = renderTime(data, {formatXValue: () => 'X'});
    expect(rowHeaders(container)).toEqual(['X']);
    unmount();
    const nullFormat = renderTime(data, {formatXValue: () => null});
    expect(rowHeaders(nullFormat.container)).toEqual(['No data']);
  });

  it('writes the summary places in the same date text', () => {
    process.env.TZ = 'UTC';
    const data = Array.from({length: 101}, (_, i) => ({
      x: Date.UTC(2026, 0, 1) + i * DAY,
      v: i === 40 ? -5 : i === 70 ? 99 : 1,
    }));
    const {container} = renderTime(data, {timezoneID: 'UTC'});
    const summary = container.querySelector('li')?.textContent ?? '';
    expect(summary).toContain('-5 at Feb 10, 2026');
    expect(summary).toContain('99 at Mar 12, 2026');
  });

  it('keeps String(value) on a chart without a time axis', () => {
    const date = new Date(2026, 0, 1);
    const {container} = render(
      <Chart data={[{x: date, v: 1}]} xKey="x" series={[line('v')]} />,
    );
    reportWidth(600);
    expect(rowHeaders(container)).toEqual([String(date)]);
  });
});

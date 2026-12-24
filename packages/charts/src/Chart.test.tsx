// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Chart.test.tsx
 * @input Uses vitest, @testing-library/react, Chart root + bar/line marks
 * @output Unit tests for Chart accessibility (WCAG 1.1.1), localized fallback
 *         text, root DOM/ref passthrough, and the chart root's functional
 *         contract — measurement gate, per-series render
 *         delegation, event layer geometry, palette assignment, and the
 *         declarative legend/tooltip slots (issue #4295 viz coverage)
 * @position Testing; validates Chart.tsx accessible name + data-table fallback
 */

import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {Profiler, createRef, useLayoutEffect, useState} from 'react';
import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import {
  render,
  screen,
  act,
  within,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import {Chart} from './Chart';
import {ChartAxis} from './ChartAxis';
import {observeResize} from '@astryxdesign/core/utils';
import {useChart} from './ChartContext';
import {bar, candlestick, dot, line, referenceLine} from './marks';
import {
  heatmapGL,
  resolveHeatmapPairs,
  summarizePairs,
} from './marks/heatmapGL';
import {
  heatmapTables,
  installHeatmapTables,
  readHeatmapTables,
} from './marks/heatmapHook';
import {isBandScale, xPixel} from './utils';
import {timeScaleInfo} from './timeScale';
import type {ChartScale} from './types';
import type {ScaleLinear} from 'd3-scale';
import {streamGL} from './marks/streamGL';
import {computeLayout} from './layout';
import {deriveLegendEntries, deriveLegendItems} from './legend';
import type {SeriesDef} from './types';
import {InternationalizationProvider} from '@astryxdesign/core';

const data = [
  {month: 'Jan', revenue: 100, profit: 20},
  {month: 'Feb', revenue: 200, profit: 40},
  {month: 'Mar', revenue: 150, profit: 30},
];

// Record every ResizeObserver, including the shared one Chart measures
// through, so tests can drive the width each observed element reports.
interface MockResizeObserver {
  callback: ResizeObserverCallback;
  elements: Element[];
  // Elements that get a first notification. As in Chromium, observing an
  // element the observer already observes gives no new one.
  pendingFirst: Element[];
  disconnected: boolean;
}
let observers: MockResizeObserver[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly record: MockResizeObserver;
      constructor(callback: ResizeObserverCallback) {
        this.record = {
          callback,
          elements: [],
          pendingFirst: [],
          disconnected: false,
        };
        observers.push(this.record);
      }
      observe(element: Element) {
        if (!this.record.elements.includes(element)) {
          this.record.elements.push(element);
          this.record.pendingFirst.push(element);
        }
      }
      unobserve(element: Element) {
        this.record.elements = this.record.elements.filter(
          el => el !== element,
        );
      }
      disconnect() {
        this.record.disconnected = true;
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function reportElementWidth(element: Element, width: number) {
  const observer = observers.find(
    o => !o.disconnected && o.elements.includes(element),
  );
  if (!observer) {
    throw new Error('No live ResizeObserver observes this element');
  }
  act(() => {
    observer.callback(
      [
        {
          target: element,
          contentRect: {width},
        } as unknown as ResizeObserverEntry,
      ],
      {} as unknown as ResizeObserver,
    );
  });
}

function notify(observer: MockResizeObserver, element: Element, width: number) {
  observer.callback(
    [
      {
        target: element,
        contentRect: {width},
      } as unknown as ResizeObserverEntry,
    ],
    {} as unknown as ResizeObserver,
  );
}

/** Delivers each pending first notification, as the browser does after layout. */
function deliverFirstNotifications(widthOf: (element: Element) => number) {
  act(() => {
    for (const observer of observers.filter(o => !o.disconnected)) {
      const pending = observer.pendingFirst.filter(el =>
        observer.elements.includes(el),
      );
      observer.pendingFirst = [];
      for (const element of pending) {
        notify(observer, element, widthOf(element));
      }
    }
  });
}

/** Resizes an element: every live observer of it is notified. */
function resizeElement(element: Element, width: number) {
  act(() => {
    for (const observer of observers.filter(
      o => !o.disconnected && o.elements.includes(element),
    )) {
      notify(observer, element, width);
    }
  });
}

/** Reports a width to the most recently observed chart root or chart area. */
function reportWidth(width: number) {
  const root = observers
    .filter(
      observer =>
        !observer.disconnected &&
        observer.elements.some(element => element.localName === 'div'),
    )
    .at(-1)
    ?.elements.filter(element => element.localName === 'div')
    .at(-1);
  if (!root) {
    throw new Error('Chart did not subscribe to ResizeObserver');
  }
  reportElementWidth(root, width);
}

describe('Chart heading and numeric Y labels', () => {
  const LEFT = 40;
  const WIDTH = 600;
  const LABEL_GAP = 8;
  const LABEL_WIDTH = 80;

  beforeEach(() => {
    const readStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((node, pseudo) => {
      if (node.localName === 'div' && node.textContent === 'Revenue') {
        return {
          direction: node.closest('[dir]')?.getAttribute('dir') ?? 'ltr',
        } as CSSStyleDeclaration;
      }
      return readStyle(node, pseudo);
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        if (this.localName === 'text') {
          const axis = this.closest('[data-astryx-chart-axis-edge]');
          const svg = this.closest('svg');
          const plot = svg?.querySelector('g[transform]');
          const plotLeft = Number(
            plot?.getAttribute('transform')?.match(/translate\(([\d.]+)/)?.[1],
          );
          const width =
            this.textContent === 'Wide tick label' ? LABEL_WIDTH : 12;
          if (axis?.getAttribute('data-astryx-chart-axis-edge') === 'right') {
            const plotWidth = Number(
              axis.getAttribute('transform')?.match(/translate\(([\d.]+)/)?.[1],
            );
            return DOMRect.fromRect({
              x: LEFT + plotLeft + plotWidth + LABEL_GAP,
              width,
            });
          }
          return DOMRect.fromRect({
            x: LEFT + plotLeft - LABEL_GAP - width,
            width,
          });
        }
        return DOMRect.fromRect({x: LEFT, width: WIDTH});
      },
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it.each(['ltr', 'rtl'] as const)(
    'aligns the widest label with the heading without moving the heading in %s',
    dir => {
      const right = dir === 'rtl';
      const {container} = render(
        <Chart
          dir={dir}
          title="Revenue"
          data={data}
          xKey="month"
          series={[bar('revenue')]}
          axes={
            <ChartAxis
              position={right ? 'right' : 'left'}
              formatTick={value => (value === 100 ? 'Wide tick label' : 'x')}
            />
          }
        />,
      );
      reportElementWidth(container.firstElementChild!, WIDTH);
      const heading = screen
        .getByText('Revenue', {selector: 'span'})
        .getBoundingClientRect();
      const label = screen.getByText('Wide tick label').getBoundingClientRect();
      const shortLabel = screen.getAllByText('x')[0].getBoundingClientRect();
      const edge = right ? 'right' : 'left';
      expect(label[edge]).toBe(heading[edge]);
      expect(label[right ? 'left' : 'right']).toBe(
        shortLabel[right ? 'left' : 'right'],
      );
      expect(container.querySelector('svg > g')).toHaveAttribute(
        'transform',
        `translate(${right ? 48 : LABEL_WIDTH + LABEL_GAP},24)`,
      );
    },
  );

  it.each([
    [{margin: {left: 72}}, 72],
    [{leftAxisTitle: 'US dollars'}, 48 + 24],
    [{height: 80}, 48],
  ] as const)(
    'preserves reserved insets and avoids reflow when Y labels may thin',
    (props, left) => {
      const {container} = render(
        <Chart
          title="Revenue"
          data={data}
          xKey="month"
          series={[bar('revenue')]}
          axes={
            <ChartAxis position="left" formatTick={() => 'Wide tick label'} />
          }
          {...props}
        />,
      );
      reportElementWidth(container.firstElementChild!, WIDTH);
      expect(container.querySelector('svg > g')).toHaveAttribute(
        'transform',
        `translate(${left},24)`,
      );
    },
  );
});

describe('Chart accessible name', () => {
  it('exposes the svg as a named image with a default label', () => {
    render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue'), bar('profit')]}
      />,
    );
    reportWidth(600);

    expect(
      screen.getByRole('img', {name: 'Chart of revenue and profit by month'}),
    ).toBeInTheDocument();
  });

  it('ignores xDomain for a categorical x-axis', () => {
    const {container} = render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue')]}
        xDomain={[0, 10]}
      />,
    );
    reportWidth(600);

    // xDomain is documented as ignored for band scales: the categories must
    // still drive the axis and the bars must still render.
    expect(screen.getByText('Jan')).toBeInTheDocument();
    expect(screen.getByText('Mar')).toBeInTheDocument();
    const plot = container.querySelector('g[clip-path]');
    expect(plot).not.toBeNull();
    const bars = Array.from(plot!.querySelectorAll('path'));
    expect(bars).toHaveLength(3);
    for (const path of bars) {
      expect(path.getAttribute('d')).not.toContain('NaN');
    }
  });

  it('keeps xDomain as a linear window for Date and numeric-string x', () => {
    const start = Date.UTC(2026, 0, 1);
    const hour = 60 * 60 * 1000;
    for (const toX of [
      (ms: number) => new Date(ms),
      (ms: number) => String(ms),
    ]) {
      const {xScale} = computeLayout({
        data: [
          {t: toX(start), v: 1},
          {t: toX(start + hour), v: 2},
          {t: toX(start + 3 * hour), v: 3},
        ],
        xKey: 't',
        series: [line('v')],
        width: 600,
        height: 300,
        xDomain: [start, start + 3 * hour],
      });
      // A band scale would space the readings evenly; the window places
      // them by time.
      expect('bandwidth' in xScale).toBe(false);
      expect((xScale as (value: number) => number)(start + hour)).toBeCloseTo(
        200,
      );
    }
  });

  it('insets a linear x range by the widest mark overhang', () => {
    const data = [
      {i: 0, v: 1},
      {i: 13, v: 2},
    ];
    const rangeFor = (series: Parameters<typeof computeLayout>[0]['series']) =>
      (
        computeLayout({
          data,
          xKey: 'i',
          series,
          width: 600,
          height: 300,
          xDomain: [0, 13],
        }).xScale as {range(): number[]}
      ).range();
    // Without dots nothing draws past the end points.
    expect(rangeFor([line('v')])).toEqual([0, 600]);
    // End dots draw whole inside the clipped plot; the domain stays exact.
    expect(rangeFor([line('v', {dots: true})])).toEqual([3, 597]);
    expect(rangeFor([line('v', {dots: true}), dot('v', {radius: 6})])).toEqual([
      6, 594,
    ]);
  });

  it('prefers the title prop as the accessible name', () => {
    render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue')]}
        title="Quarterly revenue"
      />,
    );
    reportWidth(600);

    expect(
      screen.getByRole('img', {name: 'Quarterly revenue'}),
    ).toBeInTheDocument();
  });

  it('describes the svg from the subtitle and mirrors the title in an svg <title>', () => {
    const {container} = render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue')]}
        title="Quarterly revenue"
        subtitle="Revenue per month"
      />,
    );
    reportWidth(600);

    const svg = container.querySelector('svg')!;
    expect(svg.querySelector('title')!.textContent).toBe('Quarterly revenue');
    const desc = svg.querySelector('desc')!;
    expect(desc.textContent).toBe('Revenue per month');
    expect(svg.getAttribute('aria-describedby')).toBe(desc.id);
  });

  it('localizes the generated name, list, and data-table caption', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        messages={{
          fr: {
            '@astryx.chart.label': {defaultMessage: 'Graphique'},
            '@astryx.chart.labelWithSeries': {
              defaultMessage: 'Graphique de {series} par {xKey}',
            },
            '@astryx.chart.dataTableCaption': {
              defaultMessage: 'Données pour {label}',
            },
          },
        }}>
        <Chart
          data={data}
          xKey="month"
          series={[bar('revenue'), bar('profit')]}
        />
      </InternationalizationProvider>,
    );
    reportWidth(600);

    const label = 'Graphique de revenue et profit par month';
    expect(screen.getByRole('img', {name: label})).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveAccessibleName(
      `Données pour ${label}`,
    );
  });
});

/**
 * The direction a browser gives a run of text, by the HTML rules: the nearest
 * element that sets one decides. `bdi` and `dir="auto"` take the direction of
 * their text's first strong character; `dir="ltr"` and `dir="rtl"` set it.
 * Only Latin and Hebrew letters count as strong here, which is enough for
 * these cases.
 */
function textDirection(textElement: Element): 'ltr' | 'rtl' | null {
  for (let el: Element | null = textElement; el; el = el.parentElement) {
    const dir = el.getAttribute('dir');
    if (el.tagName === 'BDI' || dir === 'auto') {
      const strong = (el.textContent ?? '').match(/[A-Za-z\u0590-\u05FF]/);
      if (strong) {
        return /[A-Za-z]/.test(strong[0]) ? 'ltr' : 'rtl';
      }
      continue;
    }
    if (dir === 'ltr' || dir === 'rtl') {
      return dir;
    }
  }
  return null;
}

/** The visible heading text, not the svg's own <title> or <desc>. */
function headingText(text: string): Element {
  const run = screen.getAllByText(text).find(el => !el.closest('svg'));
  if (!run) {
    throw new Error(`No visible heading text ${text}`);
  }
  return run;
}

/** The element that lays out a heading line: Chart's block around the text. */
function headingBlock(text: string): Element {
  const run = headingText(text);
  const block = run.closest('[class]');
  if (!block) {
    throw new Error(`No heading block for ${text}`);
  }
  return block;
}

describe('Chart title and subtitle direction', () => {
  function renderIn(dir: 'ltr' | 'rtl', title: string, subtitle: string) {
    render(
      <div dir={dir}>
        <Chart
          data={data}
          xKey="month"
          series={[bar('revenue')]}
          title={title}
          subtitle={subtitle}
        />
      </div>,
    );
    reportWidth(600);
  }

  it('reads an English title and subtitle left to right on a right-to-left page', () => {
    renderIn('rtl', 'Monthly revenue.', 'Hover or tap a bar.');
    expect(textDirection(headingText('Monthly revenue.'))).toBe('ltr');
    expect(textDirection(headingText('Hover or tap a bar.'))).toBe('ltr');
  });

  it('reads a Hebrew title and subtitle right to left on a right-to-left page', () => {
    renderIn('rtl', 'הכנסות חודשיות.', 'רחפו מעל עמודה.');
    expect(textDirection(headingText('הכנסות חודשיות.'))).toBe('rtl');
    expect(textDirection(headingText('רחפו מעל עמודה.'))).toBe('rtl');
  });

  it('reads a Hebrew subtitle right to left on a left-to-right page', () => {
    renderIn('ltr', 'Monthly revenue.', 'רחפו מעל עמודה.');
    expect(textDirection(headingText('Monthly revenue.'))).toBe('ltr');
    expect(textDirection(headingText('רחפו מעל עמודה.'))).toBe('rtl');
  });

  it.each(['ltr', 'rtl'] as const)(
    'reads a Hebrew subtitle that opens with a Latin word in the %s page direction',
    dir => {
      renderIn(dir, 'Monthly revenue.', 'iPhone: מכירות לפי חודש.');
      expect(textDirection(headingText('iPhone: מכירות לפי חודש.'))).toBe(dir);
    },
  );

  // Each row's text reads the other way, so a block that took its text's
  // direction would fail.
  it.each([
    ['ltr', 'הכנסות חודשיות.', 'רחפו מעל עמודה.'],
    ['rtl', 'Monthly revenue.', 'Hover or tap a bar.'],
  ] as const)(
    'keeps the heading blocks in the %s page direction',
    (dir, title, subtitle) => {
      renderIn(dir, title, subtitle);
      for (const text of [title, subtitle]) {
        expect(textDirection(headingBlock(text))).toBe(dir);
      }
    },
  );
});

describe('Chart data table fallback', () => {
  it('renders a visually hidden table mirroring the data', () => {
    render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue'), bar('profit')]}
      />,
    );
    reportWidth(600);

    const table = screen.getByRole('table');
    expect(table).toBeInTheDocument();

    expect(
      screen.getByRole('columnheader', {name: 'month'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', {name: 'revenue'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', {name: 'profit'}),
    ).toBeInTheDocument();

    expect(screen.getByRole('rowheader', {name: 'Feb'})).toBeInTheDocument();
    expect(screen.getByRole('cell', {name: '200'})).toBeInTheDocument();
    expect(screen.getByRole('cell', {name: '40'})).toBeInTheDocument();

    // Visually hidden, but still in the a11y tree.
    const wrapper = table.parentElement as HTMLElement;
    expect(wrapper.getAttribute('class')).toBeTruthy();
    expect(wrapper).not.toHaveAttribute('hidden');
  });

  it('skips the table when the dataset exceeds the size cutoff', () => {
    const big = Array.from({length: 101}, (_, i) => ({
      month: `m${i}`,
      revenue: i,
    }));
    render(<Chart data={big} xKey="month" series={[bar('revenue')]} />);
    reportWidth(600);

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('list')).toBeInTheDocument();
  });

  describe('series without a value key', () => {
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

    const heatmap = () =>
      heatmapGL({
        xKey: 'month',
        yKey: 'month',
        valueKey: 'profit',
        colorRange: ['#ffffff', '#000000'],
      });
    const stream = () => streamGL({color: '#00ff00'});

    it('omits the table for a streamGL-only chart', () => {
      render(<Chart data={data} xKey="month" series={[stream()]} />);
      reportWidth(600);

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('leaves out the per-row table for a heatmapGL-only chart, which has its own', () => {
      render(<Chart data={data} xKey="month" series={[heatmap()]} />);
      reportWidth(600);

      const tables = screen.getAllByRole('table');
      expect(tables).toHaveLength(1);
      expect(tables[0]).toHaveAccessibleName(
        'Chart of heatmap-profit by month: Heatmap',
      );
    });

    it.each([
      ['heatmapGL', heatmap],
      ['streamGL', stream],
    ])(
      'keeps %s out of the table columns when rendered beside a bar series',
      (_name, makeKeyless) => {
        render(
          <Chart
            data={data}
            xKey="month"
            series={[bar('revenue'), makeKeyless()]}
          />,
        );
        reportWidth(600);

        // The per-row table comes first; a heatmap's own table follows it.
        const table = screen.getAllByRole('table')[0];
        expect(
          within(table)
            .getAllByRole('columnheader')
            .map(el => el.textContent),
        ).toEqual(['month', 'revenue']);
        expect(
          within(table)
            .getAllByRole('cell')
            .map(el => el.textContent),
        ).toEqual(['100', '200', '150']);
      },
    );
  });
});

describe('Chart data summary', () => {
  const rows = (count: number, value: (i: number) => unknown) =>
    Array.from({length: count}, (_, i) => ({
      month: `m${i}`,
      revenue: value(i),
    }));
  const summaryItems = () =>
    within(screen.getByRole('list'))
      .getAllByRole('listitem')
      .map(item => item.textContent);

  describe('the 100-cell cap', () => {
    // 101 rows of one column: 'skips the table when the dataset exceeds the
    // size cutoff' above.
    it('keeps the table for one column of 100 rows', () => {
      render(
        <Chart
          data={rows(100, i => i)}
          xKey="month"
          series={[bar('revenue')]}
        />,
      );
      reportWidth(600);
      expect(screen.queryByRole('table')).toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    it.each([
      [50, true],
      [51, false],
    ])('two columns of %i rows: table %s', (count, hasTable) => {
      const data = Array.from({length: count}, (_, i) => ({
        month: `m${i}`,
        a: i,
        b: -i,
      }));
      render(
        <Chart data={data} xKey="month" series={[line('a'), line('b')]} />,
      );
      reportWidth(600);
      expect(screen.queryByRole('table') != null).toBe(hasTable);
      expect(screen.queryByRole('list') != null).toBe(!hasTable);
    });

    it('renders neither a table nor a summary for a chart with no rows', () => {
      render(<Chart data={[]} xKey="month" series={[bar('revenue')]} />);
      reportWidth(600);
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });
  });

  describe('statistics', () => {
    // 101 rows of 50, with the extremes and the missing values placed by hand.
    const special: Record<number, unknown> = {
      3: -7,
      10: -7,
      42: 900,
      60: 900,
      5: null,
      6: undefined,
      7: 'x',
      8: Number.NaN,
      9: Number.POSITIVE_INFINITY,
      // Numeric text and a boolean are not numbers: both count missing.
      11: '-100',
      12: true,
    };
    const tricky = rows(101, i => (i in special ? special[i] : 50));

    it('counts points and missing values and names the first extreme of a tie', () => {
      render(<Chart data={tricky} xKey="month" series={[bar('revenue')]} />);
      reportWidth(600);
      expect(summaryItems()).toEqual([
        'revenue: 101 points, from -7 at m3 to 900 at m42, 7 missing',
      ]);
    });

    it('names the summary after the chart', () => {
      render(
        <Chart
          data={tricky}
          xKey="month"
          title="Revenue"
          series={[bar('revenue')]}
        />,
      );
      reportWidth(600);
      expect(screen.getByText('Revenue data summary')).toBeInTheDocument();
    });

    it('reads extremes from raw values, and shows them with the column format', () => {
      // The format shows text for an empty value, which still counts missing.
      const format = (value: unknown) =>
        value == null ? 'none' : `$${String(value)}`;
      render(
        <Chart
          data={tricky}
          xKey="month"
          formatXValue={value => `month ${String(value)}`}
          series={[bar('revenue', {formatValue: format})]}
        />,
      );
      reportWidth(600);
      expect(summaryItems()).toEqual([
        'revenue: 101 points, from $-7 at month m3 to $900 at month m42, 7 missing',
      ]);
    });

    it('shows the same text the replaced table shows for the same rows', () => {
      const format = (value: unknown) => `<${String(value)}>`;
      const formatX = (value: unknown) => `[${String(value)}]`;
      const props = {
        xKey: 'month',
        formatXValue: formatX,
        series: [bar('revenue', {formatValue: format})],
      };
      const {unmount} = render(<Chart data={tricky} {...props} />);
      reportWidth(600);
      const [summary] = summaryItems();
      unmount();

      // The same extreme rows, few enough for the table.
      render(
        <Chart
          data={[tricky[3], tricky[42]]}
          {...props}
          series={[bar('revenue', {formatValue: format})]}
        />,
      );
      reportWidth(600);
      const cells = screen.getAllByRole('cell').map(cell => cell.textContent);
      const headers = screen
        .getAllByRole('rowheader')
        .map(cell => cell.textContent);
      expect(summary).toBe(
        `revenue: 101 points, from ${cells[0]} at ${headers[0]} to ${cells[1]} at ${headers[1]}, 7 missing`,
      );
    });

    it('shows the no-data text where the format returns nothing for an extreme', () => {
      render(
        <Chart
          data={rows(101, i => i)}
          xKey="month"
          series={[
            bar('revenue', {formatValue: v => (v === 0 ? null : String(v))}),
          ]}
        />,
      );
      reportWidth(600);
      expect(summaryItems()).toEqual([
        'revenue: 101 points, from No data at m0 to 100 at m100, 0 missing',
      ]);
    });

    it('gives only the counts for a column with no finite value', () => {
      render(
        <Chart
          data={rows(101, () => null)}
          xKey="month"
          series={[bar('revenue')]}
        />,
      );
      reportWidth(600);
      expect(summaryItems()).toEqual(['revenue: 101 points, 101 missing']);
    });

    it('gives one entry per value column, named by its header', () => {
      const data = Array.from({length: 26}, (_, i) => ({
        day: `d${i}`,
        o: 10 + i,
        h: 20 + i,
        l: i - 5,
        c: 15 + (i % 3),
      }));
      render(
        <Chart
          data={data}
          xKey="day"
          series={[candlestick({open: 'o', high: 'h', low: 'l', close: 'c'})]}
        />,
      );
      reportWidth(600);
      expect(summaryItems()).toEqual([
        'o: 26 points, from 10 at d0 to 35 at d25, 0 missing',
        'h: 26 points, from 20 at d0 to 45 at d25, 0 missing',
        'l: 26 points, from -5 at d0 to 20 at d25, 0 missing',
        'c: 26 points, from 15 at d0 to 17 at d2, 0 missing',
      ]);
    });
  });

  describe('catalog words', () => {
    it('takes its words from the catalog and counts in the locale', () => {
      render(
        <InternationalizationProvider
          locale="de-DE"
          messages={{
            'de-DE': {
              '@astryx.chart.dataSummaryEntry': {
                defaultMessage:
                  '{name}: {points, number} Werte, {min} ({minPlace}) bis {max} ({maxPlace}), {missing, number} fehlen',
              },
            },
          }}>
          <Chart
            data={rows(1201, i => (i === 7 ? 3 : 10))}
            xKey="month"
            series={[bar('revenue')]}
          />
        </InternationalizationProvider>,
      );
      reportWidth(600);
      expect(summaryItems()).toEqual([
        'revenue: 1.201 Werte, 3 (m7) bis 10 (m0), 0 fehlen',
      ]);
    });
  });

  it('keeps a 10,000-point summary to a few nodes', () => {
    render(
      <Chart
        data={rows(10000, i => i % 97)}
        xKey="month"
        series={[bar('revenue')]}
      />,
    );
    reportWidth(600);
    const region = screen.getByRole('list').parentElement!;
    expect(region.querySelectorAll('*').length).toBeLessThanOrEqual(3);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('Chart heatmap tables', () => {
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

  const heat = (valueKey = 'v') =>
    heatmapGL({
      xKey: 'hour',
      yKey: 'day',
      valueKey,
      colorRange: ['#ffffff', '#000000'],
    });

  /** Every row of a table as its cells' text, headers included. */
  const tableRows = (table: HTMLElement) =>
    within(table)
      .getAllByRole('row')
      .map(row =>
        Array.from(row.querySelectorAll('th, td')).map(c => c.textContent),
      );

  // Two hours by two days, in data order: 9 and 10, Mon and Tue.
  const small = [
    {hour: '9', day: 'Mon', v: 1},
    {hour: '10', day: 'Mon', v: 2},
    {hour: '9', day: 'Tue', v: 3},
    // A duplicate pair: the last finite value, 4, wins, and the later
    // missing value erases nothing.
    {hour: '10', day: 'Tue', v: 9},
    {hour: '10', day: 'Tue', v: 4},
    {hour: '10', day: 'Tue', v: null},
  ];

  it('lays a heatmap out as a table: a row per x category, a column per row category', () => {
    render(<Chart data={small} xKey="hour" title="Load" series={[heat()]} />);
    reportWidth(600);
    const table = screen.getByRole('table', {name: 'Load: Heatmap'});
    expect(tableRows(table)).toEqual([
      ['hour', 'Mon', 'Tue'],
      ['9', '1', '3'],
      ['10', '2', '4'],
    ]);
  });

  it('reads a missing pair as no data', () => {
    render(
      <Chart
        data={small.filter(d => !(d.hour === '9' && d.day === 'Tue'))}
        xKey="hour"
        title="Load"
        series={[heat()]}
      />,
    );
    reportWidth(600);
    expect(tableRows(screen.getByRole('table'))[1]).toEqual([
      '9',
      '1',
      'No data',
    ]);
  });

  it('associates each value with its row and column headers', () => {
    render(<Chart data={small} xKey="hour" title="Load" series={[heat()]} />);
    reportWidth(600);
    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map(c => c.textContent),
    ).toEqual(['hour', 'Mon', 'Tue']);
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map(c => c.textContent),
    ).toEqual(['9', '10']);
    for (const header of within(table).getAllByRole('rowheader')) {
      expect(header).toHaveAttribute('scope', 'row');
    }
  });

  it('formats row headers with formatXValue and shows values without a format', () => {
    render(
      <Chart
        data={small}
        xKey="hour"
        title="Load"
        formatXValue={value => `${String(value)}:00`}
        series={[heat()]}
      />,
    );
    reportWidth(600);
    expect(tableRows(screen.getByRole('table'))).toEqual([
      ['hour', 'Mon', 'Tue'],
      ['9:00', '1', '3'],
      ['10:00', '2', '4'],
    ]);
  });

  it('resolves the pairs once per layout, data array and key set', () => {
    const cells = {xKey: 'hour', yKey: 'day', valueKey: 'v', cellGap: 1};
    const layout = {};
    const first = resolveHeatmapPairs(small, cells, layout);
    expect(resolveHeatmapPairs(small, {...cells}, layout)).toBe(first);
    expect(
      resolveHeatmapPairs(small, {...cells, valueKey: 'w'}, layout),
    ).not.toBe(first);
    expect(resolveHeatmapPairs([...small], cells, layout)).not.toBe(first);
    expect(resolveHeatmapPairs(small, cells, {})).not.toBe(first);
    expect(first.valueAt('10', 'Tue')).toBe(4);
  });

  it('keeps the pairs of each layout when two charts draw the same rows', () => {
    const cells = {xKey: 'hour', yKey: 'day', valueKey: 'v', cellGap: 1};
    const rows = [...small];
    const first = {};
    const second = {};
    const firstPairs = resolveHeatmapPairs(rows, cells, first);
    const secondPairs = resolveHeatmapPairs(rows, cells, second);
    expect(secondPairs).not.toBe(firstPairs);
    expect(resolveHeatmapPairs(rows, cells, first)).toBe(firstPairs);
    expect(resolveHeatmapPairs(rows, cells, second)).toBe(secondPairs);
  });

  it('reads each data row once when it resolves the pairs', () => {
    // heatmapCells PR1: resolving duplicate rows reads each data row once.
    const cells = {xKey: 'hour', yKey: 'day', valueKey: 'v', cellGap: 1};
    const reads = new Map<number, number>();
    const rows = new Proxy([...small], {
      get(target, property, receiver) {
        if (typeof property === 'string' && /^\d+$/.test(property)) {
          const index = Number(property);
          reads.set(index, (reads.get(index) ?? 0) + 1);
        }
        return Reflect.get(target, property, receiver);
      },
    });
    resolveHeatmapPairs(rows, cells, {});
    expect([...reads.values()]).toEqual(small.map(() => 1));
  });

  it('keeps the values it resolved until it resolves again', () => {
    // Resolved pairs belong to one layout; a row changed in place shows at
    // the next layout, not inside this one.
    const cells = {xKey: 'hour', yKey: 'day', valueKey: 'v', cellGap: 1};
    const rows = small.map(row => ({...row}));
    const resolved = resolveHeatmapPairs(rows, cells, {});
    rows[4].v = null;
    expect(resolved.valueAt('10', 'Tue')).toBe(4);
  });

  it('summarizes resolved pairs once', () => {
    const cells = {xKey: 'hour', yKey: 'day', valueKey: 'v', cellGap: 1};
    const resolved = resolveHeatmapPairs(small, cells, {});
    const summary = summarizePairs(resolved, ['9', '10'], ['Mon', 'Tue']);
    expect(summary).toEqual({
      filled: 4,
      min: {value: 1, index: 0, x: '9', row: 'Mon'},
      max: {value: 4, index: 4, x: '10', row: 'Tue'},
    });
    expect(summarizePairs(resolved, ['9', '10'], ['Mon', 'Tue'])).toBe(summary);
  });

  it('resolves pairs as a last-finite oracle does, over generated rows', () => {
    // An independent oracle: for each pair, the last finite number in data
    // order; the summary counts the pairs inside the categories and names
    // the lowest and highest, ties by data order.
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const pick = <T,>(items: readonly T[]) =>
      items[Math.floor(random() * items.length)];
    const cells = {xKey: 'x', yKey: 'y', valueKey: 'v', cellGap: 1};
    for (let run = 0; run < 150; run++) {
      const xs = ['a', 'b', 'c', 'd'].slice(0, 1 + Math.floor(random() * 4));
      const ys = ['p', 'q', 'r'].slice(0, 1 + Math.floor(random() * 3));
      const data = Array.from({length: Math.floor(random() * 30)}, () => ({
        x: pick([...xs, 'z']),
        y: pick([...ys, 'w']),
        v: pick([1, 2, 2, 5, -3, 0, null, Number.NaN, '7', Infinity]),
      }));
      const oracle = new Map<string, {value: number; index: number}>();
      data.forEach((d, index) => {
        if (typeof d.v === 'number' && Number.isFinite(d.v)) {
          oracle.set(`${d.x}|${d.y}`, {value: d.v, index});
        }
      });
      const resolved = resolveHeatmapPairs(data, cells, {});
      for (const x of [...xs, 'z']) {
        for (const y of [...ys, 'w']) {
          expect(resolved.valueAt(x, y)).toBe(oracle.get(`${x}|${y}`)?.value);
        }
      }
      const inside = [...oracle]
        .filter(([key]) => {
          const [x, y] = key.split('|');
          return xs.includes(x) && ys.includes(y);
        })
        .map(([key, pair]) => {
          const [x, row] = key.split('|');
          return {...pair, x, row};
        });
      const by = (sign: number) =>
        inside.reduce<(typeof inside)[number] | null>(
          (best, pair) =>
            best == null ||
            sign * (pair.value - best.value) < 0 ||
            (pair.value === best.value && pair.index < best.index)
              ? pair
              : best,
          null,
        );
      expect(summarizePairs(resolved, xs, ys)).toEqual({
        filled: inside.length,
        min: by(1),
        max: by(-1),
      });
    }
  });

  it('reads rows changed in place once the chart lays out again', () => {
    // Chart lays out again when its size changes, and reads the rows again;
    // the table follows that layout, as the paint does.
    const rows = small.map(row => ({...row}));
    const defs = [heat()];
    const {rerender} = render(
      <Chart data={rows} xKey="hour" title="Load" height={300} series={defs} />,
    );
    reportWidth(600);
    expect(tableRows(screen.getByRole('table'))[1][1]).toBe('1');
    rows[0].v = 17;
    rerender(
      <Chart data={rows} xKey="hour" title="Load" height={340} series={defs} />,
    );
    expect(tableRows(screen.getByRole('table'))[1][1]).toBe('17');
  });

  it('renders without a heatmap table when the slot holds none for its React', () => {
    // A chart reads the table that its own React copy's heatmapGL installed,
    // and does not import the heatmap mark itself.
    const series = [heat()];
    const installed = readHeatmapTables()!;
    heatmapTables.byReact.delete(useState);
    try {
      render(<Chart data={small} xKey="hour" title="Load" series={series} />);
      reportWidth(600);
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    } finally {
      installHeatmapTables(installed);
    }
  });

  it('renders only the per-row table for a chart without a heatmap, after a heatmap was built', () => {
    // The installed tables read the heatmaps among the chart's series; a
    // chart with none, here bars on a category axis, gets none of them.
    heat();
    expect(readHeatmapTables()).toBeDefined();
    const data = small.map(d => ({...d, total: 5}));
    render(
      <Chart data={data} xKey="hour" title="Load" series={[bar('total')]} />,
    );
    reportWidth(600);
    const tables = screen.getAllByRole('table');
    expect(tables).toHaveLength(1);
    expect(tables[0]).toHaveAccessibleName('Load data');
  });

  it('names a heatmap with a label by that label, and one without by its place', () => {
    const data = small.map(d => ({...d, w: (d.v ?? 0) * 10}));
    const traffic = Object.assign(heat('w'), {label: 'Traffic'});
    render(
      <Chart
        data={data}
        xKey="hour"
        title="Load"
        series={[heat('v'), traffic]}
      />,
    );
    reportWidth(600);
    expect(
      screen
        .getAllByRole('table')
        .map(t => t.querySelector('caption')!.textContent),
    ).toEqual(['Load: Heatmap 1', 'Load: Traffic']);
  });

  it('renders no table that another React copy installed', () => {
    // Another React copy's heatmapGL installs its table under that copy's
    // key; rendering it with this React would break its hooks.
    const series = [heat()];
    const installed = readHeatmapTables()!;
    const otherReact = {};
    const OtherTable = vi.fn(() => <table />);
    heatmapTables.byReact.delete(useState);
    heatmapTables.byReact.set(otherReact, OtherTable);
    try {
      render(<Chart data={small} xKey="hour" title="Load" series={series} />);
      reportWidth(600);
      expect(OtherTable).not.toHaveBeenCalled();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    } finally {
      heatmapTables.byReact.delete(otherReact);
      installHeatmapTables(installed);
    }
    render(<Chart data={small} xKey="hour" title="Load" series={series} />);
    reportWidth(600);
    expect(screen.getByRole('table')).toHaveAccessibleName('Load: Heatmap');
  });

  it('gives each heatmap its own captioned table, after the per-row table', () => {
    const data = small.map(d => ({...d, w: (d.v ?? 0) * 10, total: 5}));
    render(
      <Chart
        data={data}
        xKey="hour"
        title="Load"
        series={[bar('total'), heat('v'), heat('w')]}
      />,
    );
    reportWidth(600);
    expect(
      screen
        .getAllByRole('table')
        .map(t => t.querySelector('caption')!.textContent),
    ).toEqual(['Load data', 'Load: Heatmap 1', 'Load: Heatmap 2']);
  });

  describe('heatmap names', () => {
    const data = small.map(d => ({...d, w: (d.v ?? 0) * 10, x: 1}));
    // The factory takes no label; a label set on the built series is kept.
    const labeled = (valueKey: string, label: string) =>
      Object.assign(heat(valueKey), {label});
    const captions = () =>
      screen
        .getAllByRole('table')
        .map(t => t.querySelector('caption')!.textContent);

    it('numbers each unlabeled heatmap by its place among all heatmaps', () => {
      render(
        <Chart
          data={data}
          xKey="hour"
          title="Load"
          series={[heat('v'), labeled('w', 'Traffic'), heat('x')]}
        />,
      );
      reportWidth(600);
      expect(captions()).toEqual([
        'Load: Heatmap 1',
        'Load: Traffic',
        'Load: Heatmap 3',
      ]);
    });

    it('uses the label of a labeled heatmap beside an unlabeled one', () => {
      render(
        <Chart
          data={data}
          xKey="hour"
          title="Load"
          series={[labeled('v', 'Traffic'), heat('w')]}
        />,
      );
      reportWidth(600);
      expect(captions()).toEqual(['Load: Traffic', 'Load: Heatmap 2']);
    });

    it('reads a supplied translation and formats the number for the locale', () => {
      render(
        <InternationalizationProvider
          locale="ar-SA"
          messages={{
            'ar-SA': {
              '@astryx.chart.heatmapNameNumbered': {
                defaultMessage: 'خريطة حرارية {position, number}',
              },
            },
          }}>
          <Chart
            data={data}
            xKey="hour"
            title="Load"
            series={[heat('v'), heat('w')]}
          />
        </InternationalizationProvider>,
      );
      reportWidth(600);
      expect(
        captions().map(caption => caption.slice(caption.indexOf(':') + 2)),
      ).toEqual(['خريطة حرارية ١', 'خريطة حرارية ٢']);
    });

    it("reads a supplied translation of a chart's only heatmap", () => {
      render(
        <InternationalizationProvider
          locale="ar-SA"
          messages={{
            'ar-SA': {
              '@astryx.chart.heatmapName': {defaultMessage: 'خريطة حرارية'},
            },
          }}>
          <Chart data={data} xKey="hour" title="Load" series={[heat()]} />
        </InternationalizationProvider>,
      );
      reportWidth(600);
      expect(
        captions().map(caption => caption.slice(caption.indexOf(':') + 2)),
      ).toEqual(['خريطة حرارية']);
    });

    it('numbers each unlabeled heatmap in the summary above the cap', () => {
      const rows = grid(11, 10).map(d => ({...d, w: d.v}));
      render(
        <Chart
          data={rows}
          xKey="hour"
          title="Load"
          series={[heat('v'), heat('w')]}
        />,
      );
      reportWidth(600);
      expect(
        screen.getByText('Load: Heatmap 1 data summary'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Load: Heatmap 2 data summary'),
      ).toBeInTheDocument();
    });

    it("falls back to shipped English without a translation, with the locale's digits", () => {
      render(
        <InternationalizationProvider locale="ar-SA" messages={{'ar-SA': {}}}>
          <Chart
            data={data}
            xKey="hour"
            title="Load"
            series={[heat('v'), heat('w')]}
          />
        </InternationalizationProvider>,
      );
      reportWidth(600);
      expect(
        captions().map(caption => caption.slice(caption.indexOf(':') + 2)),
      ).toEqual(['Heatmap ١', 'Heatmap ٢']);
    });

    it('names heatmaps as the rule does, over generated mixes', () => {
      let seed = 11;
      const next = () => {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return seed / 2147483648;
      };
      const keys = ['a', 'b', 'c', 'd', 'e'];
      for (let run = 0; run < 40; run++) {
        const count = 1 + Math.floor(next() * keys.length);
        const labels = keys
          .slice(0, count)
          .map(key => (next() < 0.4 ? `Label ${key}` : null));
        const rows = small.map(d =>
          Object.fromEntries([
            ['hour', d.hour],
            ['day', d.day],
            ...keys.map((key, k) => [key, k + 1]),
          ]),
        );
        // The oracle: a label names its heatmap; otherwise a lone heatmap is
        // "Heatmap", and each of several is numbered by its place.
        const expected = labels.map((label, i) =>
          label != null
            ? `Load: ${label}`
            : count === 1
              ? 'Load: Heatmap'
              : `Load: Heatmap ${i + 1}`,
        );
        const series = labels.map((label, i) =>
          label != null ? labeled(keys[i], label) : heat(keys[i]),
        );
        const view = render(
          <Chart data={rows} xKey="hour" title="Load" series={series} />,
        );
        reportWidth(600);
        expect({run, captions: captions()}).toEqual({
          run,
          captions: expected,
        });
        view.unmount();
      }
    });
  });

  const grid = (hours: number, days: number) =>
    Array.from({length: hours * days}, (_, i) => ({
      hour: `h${Math.floor(i / days)}`,
      day: `d${i % days}`,
      v: i,
    }));

  it.each([
    ['10 by 10', 10, 10, true],
    ['11 by 10', 11, 10, false],
  ])(
    'a %s grid gets a table only within 100 cells',
    (_name, hours, days, hasTable) => {
      render(
        <Chart
          data={grid(hours, days)}
          xKey="hour"
          title="Load"
          series={[heat()]}
        />,
      );
      reportWidth(600);
      expect(screen.queryByRole('table') != null).toBe(hasTable);
      expect(screen.queryByRole('list') != null).toBe(!hasTable);
    },
  );

  it('keeps a small per-row table beside a large heatmap, and the reverse', () => {
    // 20 rows name 11 hours and 10 days: a 110-cell grid but a 20-cell
    // per-row table.
    const sparse = Array.from({length: 20}, (_, i) => ({
      hour: `h${i % 11}`,
      day: `d${i % 10}`,
      v: i,
      total: 1,
    }));
    const {unmount} = render(
      <Chart
        data={sparse}
        xKey="hour"
        title="Load"
        series={[bar('total'), heat()]}
      />,
    );
    reportWidth(600);
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(screen.getByRole('table')).toHaveAccessibleName('Load data');
    expect(screen.getByText('Load: Heatmap data summary')).toBeInTheDocument();
    unmount();

    // 101 rows over a 2-by-2 grid: a large per-row table, a small heatmap.
    const dense = Array.from({length: 101}, (_, i) => ({
      hour: `h${i % 2}`,
      day: `d${Math.floor(i / 2) % 2}`,
      v: i,
      total: 1,
    }));
    render(
      <Chart
        data={dense}
        xKey="hour"
        title="Load"
        series={[bar('total'), heat()]}
      />,
    );
    reportWidth(600);
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(screen.getByRole('table')).toHaveAccessibleName('Load: Heatmap');
    expect(screen.getByText('Load data summary')).toBeInTheDocument();
  });

  it('summarizes a large sparse heatmap from its resolved cells', () => {
    // 11 hours by 10 days; only four pairs hold a value. h3/d4 holds a smaller
    // value first, then a later one that supersedes it.
    const data = [
      ...grid(11, 10).map(d => ({...d, v: null as number | null})),
      {hour: 'h0', day: 'd0', v: 5},
      {hour: 'h3', day: 'd4', v: -50},
      {hour: 'h3', day: 'd4', v: 7},
      {hour: 'h9', day: 'd2', v: 12},
      {hour: 'h10', day: 'd9', v: 5},
    ];
    render(<Chart data={data} xKey="hour" title="Load" series={[heat()]} />);
    reportWidth(600);
    expect(screen.getByText('Load: Heatmap data summary')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list'))
        .getAllByRole('listitem')
        .map(item => item.textContent),
    ).toEqual([
      // −50 is superseded; the tie at 5 names h0, d0, first in data order.
      'Heatmap: 110 points, from 5 at h0, d0 to 12 at h9, d2, 106 missing',
    ]);
  });

  it('gives only the counts for a large heatmap with no value', () => {
    render(
      <Chart
        data={grid(11, 10).map(d => ({...d, v: null}))}
        xKey="hour"
        title="Load"
        series={[heat()]}
      />,
    );
    reportWidth(600);
    expect(screen.getByRole('listitem').textContent).toBe(
      'Heatmap: 110 points, 110 missing',
    );
  });

  it('keeps a 200 by 200 heatmap summary to a few nodes', () => {
    render(
      <Chart
        data={grid(200, 200)}
        xKey="hour"
        title="Load"
        series={[heat()]}
      />,
    );
    reportWidth(600);
    const region = screen.getByRole('list').parentElement!;
    expect(region.querySelectorAll('*').length).toBeLessThanOrEqual(3);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('Chart data table empty values', () => {
  const englishCatalog = JSON.parse(
    readFileSync(join(__dirname, '../../core/locales/en.json'), 'utf8'),
  ) as Record<string, {defaultMessage: string}>;
  const NO_DATA = englishCatalog['@astryx.chart.noData'].defaultMessage;

  const tableText = () =>
    within(screen.getByRole('table'))
      .getAllByRole('row')
      .map(row =>
        Array.from(row.querySelectorAll('th, td')).map(
          cell => cell.textContent,
        ),
      );

  it('shows the catalog phrase for empty cells and row headers', () => {
    render(
      <Chart
        data={[
          {month: 'Jan', revenue: 100, profit: Number.NaN},
          {month: 'Feb', revenue: null, profit: 40},
          {month: 'Mar', revenue: 150},
          {month: null, revenue: Number.POSITIVE_INFINITY, profit: 0},
          {month: 'May', revenue: '', profit: 30},
        ]}
        xKey="month"
        series={[bar('revenue'), bar('profit')]}
      />,
    );
    reportWidth(600);

    expect(tableText()).toEqual([
      ['month', 'revenue', 'profit'],
      ['Jan', '100', 'NaN'],
      ['Feb', NO_DATA, '40'],
      ['Mar', '150', NO_DATA],
      [NO_DATA, 'Infinity', '0'],
      ['May', '', '30'],
    ]);
  });

  it('translates the phrase for the provider locale', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        messages={{
          fr: {'@astryx.chart.noData': {defaultMessage: 'Aucune donnée'}},
        }}>
        <Chart
          data={[
            {month: 'Jan', revenue: 100},
            {month: 'Feb', revenue: null},
          ]}
          xKey="month"
          series={[bar('revenue')]}
        />
      </InternationalizationProvider>,
    );
    reportWidth(600);

    expect(tableText()).toEqual([
      ['month', 'revenue'],
      ['Jan', '100'],
      ['Feb', 'Aucune donnée'],
    ]);
  });
});

describe('Chart measurement gate', () => {
  it('renders only an empty height-reserving placeholder until the container reports a width', () => {
    const {container} = render(
      <Chart data={data} xKey="month" series={[bar('revenue')]} height={300} />,
    );

    expect(container.querySelector('svg')).toBeNull();
    const placeholder = container.firstElementChild as HTMLElement;
    expect(placeholder.tagName).toBe('DIV');
    expect(placeholder.style.height).toBe('300px');
    expect(placeholder.childElementCount).toBe(0);
  });
});

describe('Chart root contract', () => {
  it('forwards DOM props and the ref to the root container', () => {
    const ref = createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Chart
        ref={ref}
        data-testid="chart-root"
        className="consumer-chart"
        style={{maxWidth: 480}}
        onClick={onClick}
        data={data}
        xKey="month"
        series={[bar('revenue')]}
      />,
    );
    reportWidth(600);

    const root = screen.getByTestId('chart-root');
    expect(ref.current).toBe(root);
    expect(root).toHaveClass('consumer-chart');
    expect(root).toHaveStyle({maxWidth: '480px'});

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('Chart render delegation', () => {
  it('renders one clipped group per series', () => {
    const {container} = render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue'), line('profit')]}
      />,
    );
    reportWidth(600);

    const plot = container.querySelector('g[clip-path]');
    expect(plot).not.toBeNull();
    const seriesGroups = Array.from(plot!.children).filter(
      el => el.tagName === 'g',
    );
    expect(seriesGroups).toHaveLength(2);
    // Each series' render() output lands in its own group: bar paths in the
    // first, the line's stroke path in the second.
    expect(seriesGroups[0].querySelectorAll('path').length).toBeGreaterThan(0);
    expect(seriesGroups[1].querySelectorAll('path').length).toBeGreaterThan(0);
  });

  it('sizes the transparent event-capture rect to the plot area inside the default margins', () => {
    const {container} = render(
      <Chart data={data} xKey="month" series={[bar('revenue')]} height={300} />,
    );
    reportWidth(600);

    // 600 - 48 (left) - 24 (right) = 528; 300 - 24 (top) - 32 (bottom) = 244.
    const eventRect = container.querySelector(
      'svg > g > rect[fill="transparent"]',
    );
    expect(eventRect).not.toBeNull();
    expect(eventRect).toHaveAttribute('width', '528');
    expect(eventRect).toHaveAttribute('height', '244');
  });

  it('assigns distinct palette colors to series that do not declare one', () => {
    const {container} = render(
      <Chart
        data={data}
        xKey="month"
        series={[line('revenue'), line('profit')]}
      />,
    );
    reportWidth(600);

    const strokes = Array.from(
      container.querySelectorAll('g[clip-path] path[stroke]'),
    ).map(p => p.getAttribute('stroke'));
    expect(strokes).toHaveLength(2);
    expect(strokes[0]).toBeTruthy();
    expect(strokes[1]).toBeTruthy();
    expect(strokes[0]).not.toBe(strokes[1]);
  });
});

describe('Chart legend slot', () => {
  it('derives legend items from series labels when legend is enabled', () => {
    render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue', {label: 'Revenue'}), line('profit')]}
        legend
      />,
    );
    reportWidth(600);

    const list = screen.getByRole('list', {name: 'Chart legend'});
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Revenue')).toBeInTheDocument();
    // Label falls back to the dataKey when not provided.
    expect(within(rows[1]).getByText('profit')).toBeInTheDocument();
  });
});

describe('Chart derived legend: one item per label, color and swatch shape', () => {
  const ONLINE = '#0171E3';
  const legendRows = () =>
    within(screen.getByRole('list', {name: 'Chart legend'})).getAllByRole(
      'listitem',
    );

  it('shows one item for two stacks that each hold an Online series of one color', () => {
    render(
      <Chart
        data={[{month: 'Jan', a: 1, b: 2, c: 3, d: 4}]}
        xKey="month"
        series={[
          bar('a', {label: 'Online', color: ONLINE, stack: 'north'}),
          bar('b', {label: 'Store', color: '#EB6E00', stack: 'north'}),
          bar('c', {label: 'Online', color: ONLINE, stack: 'south'}),
          bar('d', {label: 'Store', color: '#EB6E00', stack: 'south'}),
        ]}
        legend
      />,
    );
    reportWidth(600);
    expect(legendRows().map(row => row.textContent)).toEqual([
      'Online',
      'Store',
    ]);
  });

  it('merges two series whose palette colors wrap to the same color', () => {
    // The categorical palette has ten colors, so the eleventh series that
    // needs one gets the first series' color again.
    const keys = Array.from({length: 11}, (_, i) => `k${i}`);
    render(
      <Chart
        data={[Object.fromEntries([['x', 'A'], ...keys.map(k => [k, 1])])]}
        xKey="x"
        series={keys.map((k, i) =>
          line(k, {label: i === 0 || i === 10 ? 'Same' : `S${i}`}),
        )}
        legend
      />,
    );
    reportWidth(600);
    const labels = legendRows().map(row => row.textContent);
    expect(labels).toHaveLength(10);
    expect(labels.filter(label => label === 'Same')).toHaveLength(1);
    expect(labels[0]).toBe('Same');
  });

  it('keeps separate items when only the color or only the swatch shape differs', () => {
    render(
      <Chart
        data={[{month: 'Jan', a: 1, b: 2, c: 3}]}
        xKey="month"
        series={[
          bar('a', {label: 'Web', color: ONLINE}),
          line('b', {label: 'Web', color: ONLINE}),
          line('c', {label: 'Web', color: '#EB6E00'}),
        ]}
        legend
      />,
    );
    reportWidth(600);
    expect(legendRows().map(row => row.textContent)).toEqual([
      'Web',
      'Web',
      'Web',
    ]);
  });

  it('leaves caller-supplied items as they are, repeats included', () => {
    const items = [
      {label: 'Web', color: ONLINE, type: 'bar'},
      {label: 'Web', color: ONLINE, type: 'bar'},
    ];
    render(
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue', {label: 'Web', color: ONLINE})]}
        legend={{items}}
      />,
    );
    reportWidth(600);
    expect(legendRows()).toHaveLength(2);
  });
});

describe('deriveLegendEntries over generated series lists', () => {
  // A small seeded generator, so a failure names a seed that reproduces it.
  function seededRandom(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const TYPES = [
    'bar',
    'line',
    'area',
    'dot',
    'dotGL',
    'dotGLInteractive',
    'streamGL',
    'candlestick',
    'referenceLine',
    'band',
    'errorBar',
    'trendLine',
  ];
  const UTILITY = new Set(['referenceLine', 'band', 'errorBar', 'trendLine']);
  const pick = <T,>(rnd: () => number, values: readonly T[]): T =>
    values[Math.floor(rnd() * values.length)];

  function randomSeries(rnd: () => number): SeriesDef[] {
    const count = Math.floor(rnd() * 13);
    return Array.from({length: count}, (_, i) => {
      const def = {
        type: pick(rnd, TYPES),
        key: pick(rnd, ['a', 'b', 'c']),
        label: rnd() < 0.3 ? undefined : pick(rnd, ['A', 'B', 'a']),
        color: rnd() < 0.5 ? pick(rnd, ['#111111', '#222222']) : undefined,
        _resolvedColor:
          rnd() < 0.8 ? pick(rnd, ['#111111', '#333333']) : undefined,
        dataKeys: [],
        layout: {},
        _uid: `s${i}`,
        resolve: () => [],
        render: () => null,
      };
      return def as unknown as SeriesDef;
    });
  }

  // The oracle reads the contract directly: a primary series shows its label
  // (or key), its static color, else its palette color, else the accent
  // fallback, and a square key for bars and a line key for every other mark.
  // It groups by comparing each series with every earlier one.
  function expectedGroups(series: SeriesDef[]) {
    const look = (s: SeriesDef) => ({
      label: s.label ?? s.key,
      color: s.color ?? s._resolvedColor ?? 'var(--color-accent)',
      shape: s.type === 'bar' ? 'square' : 'line',
    });
    const primary = series.filter(s => !UTILITY.has(s.type));
    const groups: SeriesDef[][] = [];
    for (const s of primary) {
      const mine = look(s);
      const group = groups.find(g => {
        const theirs = look(g[0]);
        return (
          theirs.label === mine.label &&
          theirs.color === mine.color &&
          theirs.shape === mine.shape
        );
      });
      if (group) {
        group.push(s);
      } else {
        groups.push([s]);
      }
    }
    return groups.map(group => ({
      item: {...look(group[0]), type: group[0].type},
      uids: group.map(s => s._uid),
    }));
  }

  it('matches the pairwise oracle for 5,000 seeded series lists', () => {
    let merged = 0;
    for (let seed = 1; seed <= 5000; seed++) {
      const series = randomSeries(seededRandom(seed));
      const actual = deriveLegendEntries(series).map(entry => ({
        item: {
          label: entry.item.label,
          color: entry.item.color,
          shape: entry.item.type === 'bar' ? 'square' : 'line',
          type: entry.item.type,
        },
        uids: entry.series.map(s => s._uid),
      }));
      const expected = expectedGroups(series);
      merged += expected.filter(group => group.uids.length > 1).length;
      expect(actual, `seed ${seed}`).toEqual(expected);
      expect(deriveLegendItems(series), `seed ${seed}`).toEqual(
        actual.map(entry => ({
          label: entry.item.label,
          color: entry.item.color,
          type: entry.item.type,
        })),
      );
    }
    // The generator must reach the merge partition, not only distinct series.
    expect(merged).toBeGreaterThan(1000);
  });
});

describe('Chart plot measurement', () => {
  // A line series renders no theme-radius probe, so the probe's observer and
  // read stay out of these counts; marks.test.tsx covers the probe.
  const sideSeries = [line('revenue', {label: 'Revenue'})];
  const plotWidth = (container: HTMLElement) =>
    container
      .querySelector('svg > g > rect[fill="transparent"]')
      ?.getAttribute('width');
  const liveObservers = () => observers.filter(o => !o.disconnected);
  // The one element a live observer watches.
  const observedElement = () => {
    const elements = liveObservers().flatMap(o => o.elements);
    expect(elements).toHaveLength(1);
    return elements[0];
  };

  it.each(['start', 'end'] as const)(
    '%s legend: one observer watches the chart area, and the plot follows its width',
    position => {
      const {container} = render(
        <Chart
          data={data}
          xKey="month"
          series={sideSeries}
          legend={{position}}
          height={300}
        />,
      );
      const root = container.firstElementChild as HTMLElement;
      const legendList = screen.getByRole('list', {name: 'Chart legend'});

      // No plot is drawn until the chart area beside the legend reports a
      // width. The root is not observed.
      expect(container.querySelector('svg')).toBeNull();
      expect(observers).toHaveLength(1);
      const area = observedElement();
      expect(area).not.toBe(root);
      expect(area.parentElement).toContainElement(legendList);

      reportElementWidth(area, 400);
      expect(area).toContainElement(container.querySelector('svg'));
      // 400 - 48 (left) - 24 (right) = 328.
      expect(plotWidth(container)).toBe('328');

      // Only the chart area changes, for example when the legend gets wider.
      reportElementWidth(area, 300);
      expect(plotWidth(container)).toBe('228');
    },
  );

  it.each([
    ['bottom', {position: 'bottom'}],
    ['top', {position: 'top'}],
    ['no', undefined],
  ] as const)(
    '%s legend: one observer watches the root, as before',
    (_, legendConfig) => {
      const {container} = render(
        <Chart
          data={data}
          xKey="month"
          series={sideSeries}
          legend={legendConfig}
        />,
      );
      const root = container.firstElementChild as HTMLElement;
      expect(observers).toHaveLength(1);
      expect(observedElement()).toBe(root);

      reportElementWidth(root, 600);
      expect(observers).toHaveLength(1);
      expect(plotWidth(container)).toBe('528');
    },
  );

  it.each([
    ['end', {position: 'end'}],
    ['bottom', {position: 'bottom'}],
    ['no', undefined],
  ] as const)(
    '%s legend: the plot is drawn in two commits, and each reported width commits once',
    (_, legendConfig) => {
      let commits = 0;
      const {container} = render(
        <Profiler id="chart" onRender={() => commits++}>
          <Chart
            data={data}
            xKey="month"
            series={sideSeries}
            legend={legendConfig}
          />
        </Profiler>,
      );
      expect(commits).toBe(1);
      const element = observedElement();
      reportElementWidth(element, 600);
      expect(commits).toBe(2);
      expect(container.querySelector('svg')).not.toBeNull();
      reportElementWidth(element, 500);
      expect(commits).toBe(3);
    },
  );

  it('moves the observer between the chart area and the root when the legend moves, and measures again each time', () => {
    const chart = (position: 'end' | 'bottom') => (
      <Chart
        data={data}
        xKey="month"
        series={sideSeries}
        legend={{position}}
        height={300}
      />
    );
    const {container, rerender} = render(chart('end'));
    const root = container.firstElementChild as HTMLElement;
    const firstArea = observedElement();
    reportElementWidth(firstArea, 400);
    expect(plotWidth(container)).toBe('328');

    rerender(chart('bottom'));
    expect(observedElement()).toBe(root);
    // The root has not reported yet, so the chart area's 400 px is not reused.
    expect(container.querySelector('svg')).toBeNull();
    reportElementWidth(root, 600);
    // 600 - 48 - 24 = 528.
    expect(plotWidth(container)).toBe('528');

    rerender(chart('end'));
    const secondArea = observedElement();
    expect(secondArea).not.toBe(root);
    // The new chart area has not reported yet, so the root's 600 px is not
    // reused.
    expect(container.querySelector('svg')).toBeNull();
    reportElementWidth(secondArea, 350);
    // 350 - 48 - 24 = 278.
    expect(plotWidth(container)).toBe('278');
  });

  it('mounts the plot after a legend move only at the new element width, in one commit per step', () => {
    // A child of the plot records the plot width it mounts with.
    const mountWidths: number[] = [];
    function MountWidth() {
      const [widthAtMount] = useState(useChart().width);
      useLayoutEffect(() => {
        mountWidths.push(widthAtMount);
      }, [widthAtMount]);
      return null;
    }
    let commits = 0;
    const chart = (position: 'end' | 'bottom') => (
      <Profiler id="chart" onRender={() => commits++}>
        <Chart
          data={data}
          xKey="month"
          series={sideSeries}
          legend={{position}}
          height={300}>
          <MountWidth />
        </Chart>
      </Profiler>
    );
    const {container, rerender} = render(chart('bottom'));
    const root = container.firstElementChild as HTMLElement;
    reportElementWidth(root, 600);
    // 600 - 48 - 24 = 528.
    expect(mountWidths).toEqual([528]);

    commits = 0;
    rerender(chart('end'));
    expect(mountWidths).toEqual([528]);
    expect(commits).toBe(1);
    reportElementWidth(observedElement(), 400);
    expect(commits).toBe(2);
    // 400 - 48 - 24 = 328.
    expect(mountWidths).toEqual([528, 328]);

    commits = 0;
    rerender(chart('bottom'));
    expect(mountWidths).toEqual([528, 328]);
    expect(commits).toBe(1);
    reportElementWidth(root, 600);
    expect(commits).toBe(2);
    expect(mountWidths).toEqual([528, 328, 528]);
  });

  it.each([
    ['bottom', 'end'],
    ['end', 'bottom'],
  ] as const)(
    'a %s legend that moves to the %s and back before any new width mounts the plot only at a width its new observer reports',
    (home, away) => {
      // A child of the plot records the plot width it mounts with.
      const mountWidths: number[] = [];
      function MountWidth() {
        const [widthAtMount] = useState(useChart().width);
        useLayoutEffect(() => {
          mountWidths.push(widthAtMount);
        }, [widthAtMount]);
        return null;
      }
      const chart = (position: 'end' | 'bottom') => (
        <Chart
          data={data}
          xKey="month"
          series={sideSeries}
          legend={{position}}
          height={300}>
          <MountWidth />
        </Chart>
      );
      const {container, rerender} = render(chart(home));
      reportElementWidth(observedElement(), 600);
      // 600 - 48 - 24 = 528.
      expect(mountWidths).toEqual([528]);

      // No observer reports while the legend is away, so the element may
      // have resized unobserved. The old 600 px must not come back.
      rerender(chart(away));
      rerender(chart(home));
      expect(mountWidths).toEqual([528]);
      expect(container.querySelector('svg')).toBeNull();

      reportElementWidth(observedElement(), 500);
      // 500 - 48 - 24 = 428.
      expect(mountWidths).toEqual([528, 428]);
    },
  );

  it('draws the plot after a legend moves to the bottom while an app also observes the root through the shared observer', () => {
    const mountWidths: number[] = [];
    function MountWidth() {
      const [widthAtMount] = useState(useChart().width);
      useLayoutEffect(() => {
        mountWidths.push(widthAtMount);
      }, [widthAtMount]);
      return null;
    }
    // The app observes the chart root through the forwarded ref.
    const appWidths: number[] = [];
    const appRef = (element: HTMLDivElement | null) => {
      if (!element) {
        return;
      }
      return observeResize(element, entry => {
        if (entry.contentRect) {
          appWidths.push(entry.contentRect.width);
        }
      });
    };
    const chart = (position: 'end' | 'bottom') => (
      <Chart
        ref={appRef}
        data={data}
        xKey="month"
        series={sideSeries}
        legend={{position}}
        height={300}>
        <MountWidth />
      </Chart>
    );
    const {container, rerender} = render(chart('end'));
    const root = container.firstElementChild as HTMLElement;
    // The root is 600 px wide; the chart area beside the legend is 400 px.
    const widthOf = (element: Element) => (element === root ? 600 : 400);
    deliverFirstNotifications(widthOf);
    expect(appWidths).toEqual([600]);
    // 400 - 48 - 24 = 328.
    expect(mountWidths).toEqual([328]);

    // The root keeps its 600 px: no resize follows the move.
    rerender(chart('bottom'));
    deliverFirstNotifications(widthOf);
    // 600 - 48 - 24 = 528.
    expect(mountWidths).toEqual([328, 528]);
    expect(plotWidth(container)).toBe('528');

    // A later resize reaches both the chart and the app.
    resizeElement(root, 500);
    expect(plotWidth(container)).toBe('428');
    expect(appWidths).toEqual([600, 500]);
  });

  it.each([
    ['start', {position: 'start'}],
    ['bottom', {position: 'bottom'}],
  ] as const)(
    '%s legend: disconnects its observer on unmount',
    (_, legendConfig) => {
      const {unmount} = render(
        <Chart
          data={data}
          xKey="month"
          series={sideSeries}
          legend={legendConfig}
        />,
      );
      reportElementWidth(observedElement(), 400);
      expect(liveObservers()).toHaveLength(1);

      unmount();
      expect(liveObservers()).toHaveLength(0);
    },
  );
});

describe('Chart tooltip slot', () => {
  it('mounts the grouped tooltip portal only when tooltip is enabled', () => {
    const {unmount} = render(
      <Chart data={data} xKey="month" series={[bar('revenue')]} />,
    );
    reportWidth(600);
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    unmount();

    render(
      <Chart data={data} xKey="month" series={[bar('revenue')]} tooltip />,
    );
    reportWidth(600);
    expect(document.querySelector('[role="tooltip"]')).not.toBeNull();
  });
});

describe('Chart axis titles', () => {
  // A shortened title's target loads Core's tooltip module after it mounts.
  // Let that load settle inside act before the next test.
  afterEach(async () => {
    await act(() => new Promise(resolve => setTimeout(resolve, 20)));
  });

  // Default base inset {top 24, right 24, bottom 32, left 48} at 600 x 300.
  // A titled edge adds a 24px allowance outside its base inset.
  const englishCatalog = JSON.parse(
    readFileSync(join(__dirname, '../../core/locales/en.json'), 'utf8'),
  ) as Record<string, {defaultMessage: string}>;
  const entry = (edge: 'bottom' | 'left', title: string) =>
    englishCatalog[`@astryx.chart.${edge}AxisTitle`].defaultMessage.replace(
      '{title}',
      title,
    );

  function renderTitled(props: Partial<React.ComponentProps<typeof Chart>>) {
    const utils = render(
      <Chart data={data} xKey="month" series={[bar('revenue')]} {...props} />,
    );
    reportWidth(600);
    return utils;
  }

  const plotGroup = (container: HTMLElement) =>
    container.querySelector('svg > g')!;
  const clipRect = (container: HTMLElement) =>
    container.querySelector('clipPath rect')!;
  const drawnText = (container: HTMLElement, text: string) =>
    Array.from(container.querySelectorAll('svg text')).find(
      node => node.textContent === text,
    );
  const targets = (container: HTMLElement) =>
    Array.from(
      container.querySelectorAll<HTMLElement>('svg ~ span:not([hidden])'),
    );
  // A target's box, in CSS px from the svg's top left corner. Its dynamic
  // StyleX style sets each value as a CSS variable: the offsets are
  // `calc(anchor(left) + Npx)` on the svg's anchor name.
  const boxOf = (target: HTMLElement) => {
    const value = (name: string) =>
      target.style.getPropertyValue(`--x-${name}`);
    const offset = (name: string) =>
      Number(/\+ (-?[\d.]+)px\)$/.exec(value(name))?.[1]);
    return {
      anchor: value('positionAnchor'),
      x: offset('left'),
      y: offset('top'),
      width: Number.parseFloat(value('width')),
      height: Number.parseFloat(value('height')),
    };
  };
  const describedBy = () =>
    (screen.getByRole('img').getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map(id => document.getElementById(id)?.textContent);

  describe('selected titles (FR1)', () => {
    it('draws each non-empty title and names it in the description', () => {
      const {container} = renderTitled({
        bottomAxisTitle: 'Month',
        leftAxisTitle: 'Revenue (USD)',
      });
      expect(drawnText(container, 'Month')).toBeDefined();
      expect(drawnText(container, 'Revenue (USD)')).toBeDefined();
      expect(describedBy()).toEqual([
        entry('bottom', 'Month'),
        entry('left', 'Revenue (USD)'),
      ]);
    });

    it('treats an empty title as no title', () => {
      const untitled = renderTitled({});
      // useId differs between mounts, so compare the markup without ids.
      const withoutIds = (html: string) => html.replace(/_r_\w+_/g, 'ID');
      const untitledSvg = withoutIds(
        untitled.container.querySelector('svg')!.outerHTML,
      );
      untitled.unmount();
      const empty = renderTitled({bottomAxisTitle: '', leftAxisTitle: ''});
      expect(withoutIds(empty.container.querySelector('svg')!.outerHTML)).toBe(
        untitledSvg,
      );
      expect(empty.container.querySelectorAll('[hidden]')).toHaveLength(0);
    });

    it('keeps the allowance and the entry of a title too long to draw any glyph', () => {
      // Plot height 50 - 24 - 32 = -6 clamps to 0: no character fits.
      const {container} = renderTitled({
        height: 50,
        leftAxisTitle: 'Revenue (USD)',
      });
      expect(drawnText(container, 'Revenue (USD)')).toBeUndefined();
      expect(container.querySelectorAll('svg text')).toHaveLength(0);
      expect(plotGroup(container)).toHaveAttribute(
        'transform',
        'translate(72,24)',
      );
      expect(describedBy()).toEqual([entry('left', 'Revenue (USD)')]);
      expect(targets(container)).toHaveLength(0);
    });
  });

  describe('the allowance (FR2)', () => {
    it('adds 24px outside the default base inset of each titled edge', () => {
      const {container} = renderTitled({
        bottomAxisTitle: 'Month',
        leftAxisTitle: 'Revenue (USD)',
      });
      expect(plotGroup(container)).toHaveAttribute(
        'transform',
        'translate(72,24)',
      );
      // 600 - 72 - 24 = 504 wide; 300 - 24 - 56 = 220 tall.
      expect(clipRect(container)).toHaveAttribute('width', '504');
      expect(clipRect(container)).toHaveAttribute('height', '220');
      expect(container.querySelector('svg')).toHaveAttribute('height', '300');
    });

    it('adds the allowance outside a caller margin, on the titled edge only', () => {
      const {container} = renderTitled({
        leftAxisTitle: 'Revenue (USD)',
        margin: {left: 60, bottom: 40},
      });
      expect(plotGroup(container)).toHaveAttribute(
        'transform',
        'translate(84,24)',
      );
      expect(clipRect(container)).toHaveAttribute('height', String(300 - 64));
    });

    it('reports the inset with the allowance through useChart', () => {
      let reported: unknown;
      function ReadMargin() {
        reported = useChart().margin;
        return null;
      }
      render(
        <Chart
          data={data}
          xKey="month"
          series={[bar('revenue')]}
          bottomAxisTitle="Month"
          margin={{left: 60}}>
          <ReadMargin />
        </Chart>,
      );
      reportWidth(600);
      expect(reported).toEqual({top: 24, right: 24, bottom: 56, left: 60});
    });

    it('places the pointer layer on the plot inside the allowance', () => {
      const {container} = renderTitled({bottomAxisTitle: 'Month'});
      const pointerLayer = container.querySelector('rect[fill="transparent"]');
      expect(pointerLayer).toHaveAttribute('width', '528');
      expect(pointerLayer).toHaveAttribute('height', '220');
    });

    it('shrinks the plot to zero, not below, when the allowance fills the chart', () => {
      const {container} = renderTitled({height: 60, bottomAxisTitle: 'Month'});
      expect(clipRect(container)).toHaveAttribute('height', '0');
      expect(container.innerHTML).not.toContain('NaN');
    });
  });

  describe('composition (FR3)', () => {
    function CompactAxes() {
      return (
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" />
        </>
      );
    }

    it.each([
      ['no axes', undefined],
      ['axes inside a wrapper component', <CompactAxes key="w" />],
      [
        'axes given directly',
        [
          <ChartAxis key="b" position="bottom" />,
          <ChartAxis key="l" position="left" />,
        ],
      ],
    ])('draws the titles and their allowance with %s', (_, axes) => {
      const untitled = renderTitled({axes: axes as React.ReactNode});
      const untitledLines =
        untitled.container.querySelectorAll('svg line').length;
      untitled.unmount();
      const {container} = renderTitled({
        axes: axes as React.ReactNode,
        bottomAxisTitle: 'Month',
        leftAxisTitle: 'Revenue (USD)',
      });
      expect(plotGroup(container)).toHaveAttribute(
        'transform',
        'translate(72,24)',
      );
      expect(drawnText(container, 'Month')).toBeDefined();
      expect(drawnText(container, 'Revenue (USD)')).toBeDefined();
      // A title draws no ticks and no edge line of its own.
      expect(container.querySelectorAll('svg line')).toHaveLength(
        untitledLines,
      );
    });
  });

  describe('placement (FR4)', () => {
    it('centers the bottom title horizontally in its allowance', () => {
      const {container} = renderTitled({bottomAxisTitle: 'Month'});
      const title = drawnText(container, 'Month')!;
      // Plot 528 x 220; the allowance's center line is 12px above the svg edge.
      expect(title).toHaveAttribute('x', '264');
      expect(title).toHaveAttribute('y', String(220 + 56 - 12));
      expect(title).toHaveAttribute('text-anchor', 'middle');
      expect(title).not.toHaveAttribute('transform');
    });

    it('rotates the left title counterclockwise, centered on the plot height', () => {
      const {container} = renderTitled({leftAxisTitle: 'Revenue (USD)'});
      expect(drawnText(container, 'Revenue (USD)')).toHaveAttribute(
        'transform',
        'translate(-60,122) rotate(-90)',
      );
    });

    it('keeps both edges physical on a right-to-left page', () => {
      render(
        <div dir="rtl">
          <Chart
            data={[
              {month: 'Jan', revenue: -40},
              {month: 'Feb', revenue: 60},
            ]}
            xKey="month"
            series={[bar('revenue')]}
            bottomAxisTitle="Month"
            leftAxisTitle="Revenue (USD)"
          />
        </div>,
      );
      reportWidth(600);
      const svg = screen.getByRole('img');
      expect(
        within(svg as unknown as HTMLElement).getByText('Revenue (USD)'),
      ).toHaveAttribute('transform', 'translate(-60,110) rotate(-90)');
      expect(
        within(svg as unknown as HTMLElement).getByText('Month'),
      ).toHaveAttribute('x', '252');
    });
  });

  describe('fit (FR5)', () => {
    const LONG =
      'Monthly recurring revenue per active customer, by billing month';

    it('shortens a long title with an ellipsis and keeps it in the description', () => {
      const {container} = renderTitled({height: 160, leftAxisTitle: LONG});
      const drawn = Array.from(container.querySelectorAll('svg text')).map(
        node => node.textContent ?? '',
      );
      expect(drawn).toHaveLength(1);
      expect(drawn[0].endsWith('\u2026')).toBe(true);
      expect(LONG.startsWith(drawn[0].slice(0, -1))).toBe(true);
      expect(describedBy()).toEqual([entry('left', LONG)]);
    });

    // No right-to-left letter reads left to right, only right-to-left letters
    // read right to left, and mixed scripts follow the page, so they set no
    // direction.
    it.each([
      ['a Latin title', 'Revenue (USD)', 'ltr'],
      ['an Arabic title', 'الإيرادات الشهرية', 'rtl'],
      ['a Latin title with Arabic words', 'Revenue الإيرادات', null],
      ['an Arabic title with Latin words', 'الإيرادات USD', null],
      ['a title of digits and punctuation only', '2024–2025', 'ltr'],
    ])(
      'isolates %s in the direction of its full text',
      (_, axisTitle, direction) => {
        const {container} = renderTitled({leftAxisTitle: axisTitle});
        const title = container.querySelector('svg text')!;
        if (direction == null) {
          expect(title).not.toHaveAttribute('direction');
        } else {
          expect(title).toHaveAttribute('direction', direction);
        }
        expect(getComputedStyle(title).getPropertyValue('unicode-bidi')).toBe(
          'isolate',
        );
      },
    );

    it('reads a shortened title right to left when its only letters are past the drawn digits', () => {
      // The drawn prefix has digits only; the full title's letters are all
      // Arabic.
      const {container} = renderTitled({
        height: 160,
        leftAxisTitle: '12345678901234567890 العربية',
      });
      const title = container.querySelector('svg text')!;
      expect(title.textContent).toMatch(/^\d+\u2026$/);
      expect(title).toHaveAttribute('direction', 'rtl');
    });

    it('measures no text', () => {
      const proto = window.SVGElement.prototype as unknown as Record<
        string,
        unknown
      >;
      const measure = vi.fn(() => {
        throw new Error('measured');
      });
      const saved = {
        getComputedTextLength: proto.getComputedTextLength,
        getBBox: proto.getBBox,
        getSubStringLength: proto.getSubStringLength,
      };
      Object.assign(proto, {
        getComputedTextLength: measure,
        getBBox: measure,
        getSubStringLength: measure,
      });
      try {
        const {container} = renderTitled({
          height: 160,
          bottomAxisTitle: LONG,
          leftAxisTitle: LONG,
        });
        reportWidth(320);
        expect(container.querySelectorAll('svg text')).toHaveLength(2);
        expect(measure).not.toHaveBeenCalled();
      } finally {
        Object.assign(proto, saved);
      }
    });
  });

  describe('lifetimes as titles come and go', () => {
    it('keeps the svg and its children mounted', () => {
      let mounts = 0;
      function Probe() {
        useState(() => {
          mounts++;
          return 0;
        });
        return <g data-testid="probe" />;
      }
      const LONG =
        'Monthly recurring revenue per active customer, by billing month';
      const chart = (props: Partial<React.ComponentProps<typeof Chart>>) => (
        <Chart
          data={data}
          xKey="month"
          series={[bar('revenue')]}
          axes={<ChartAxis position="bottom" />}
          height={160}
          {...props}>
          <Probe />
        </Chart>
      );
      const {container, rerender} = render(chart({}));
      reportWidth(320);
      const svg = container.querySelector('svg');
      const tick = container.querySelector('svg text');
      for (const props of [
        {bottomAxisTitle: 'Month'},
        {bottomAxisTitle: 'Month', leftAxisTitle: LONG},
        {leftAxisTitle: LONG},
        {leftAxisTitle: 'Revenue'},
        {leftAxisTitle: ''},
        {},
      ]) {
        rerender(chart(props));
        expect(container.querySelector('svg')).toBe(svg);
        expect(container.querySelector('svg text')).toBe(tick);
      }
      reportWidth(300);
      expect(container.querySelector('svg')).toBe(svg);
      expect(mounts).toBe(1);
    });
  });

  describe('untitled charts (FR6)', () => {
    it.each([
      ['no margin or subtitle', {}],
      [
        'a caller margin and a subtitle',
        {margin: {left: 60}, subtitle: 'Revenue per month'},
      ],
    ])(
      'keep their plot, reported margin and description with %s',
      (_, props) => {
        let reported: unknown;
        function ReadMargin() {
          reported = useChart().margin;
          return null;
        }
        const {container} = render(
          <Chart data={data} xKey="month" series={[bar('revenue')]} {...props}>
            <ReadMargin />
          </Chart>,
        );
        reportWidth(600);
        const left = 'margin' in props ? 60 : 48;
        expect(plotGroup(container)).toHaveAttribute(
          'transform',
          `translate(${left},24)`,
        );
        expect(clipRect(container)).toHaveAttribute(
          'width',
          String(600 - left - 24),
        );
        expect(clipRect(container)).toHaveAttribute('height', '244');
        expect(reported).toEqual({top: 24, right: 24, bottom: 32, left});
        const svg = container.querySelector('svg')!;
        const desc = svg.querySelector('desc');
        expect(svg.getAttribute('aria-describedby')).toBe(desc?.id ?? null);
        expect(container.querySelectorAll('[hidden]')).toHaveLength(0);
        expect(
          container.querySelectorAll('svg ~ span:not([hidden])'),
        ).toHaveLength(0);
      },
    );
  });

  describe('the full-title tooltip (FR7)', () => {
    const LONG =
      'Monthly recurring revenue per active customer, by billing month';

    it('puts a target over a shortened title only', () => {
      const {container} = renderTitled({
        height: 160,
        bottomAxisTitle: 'Month',
        leftAxisTitle: LONG,
      });
      // The bottom title fits; the left one, on a 160 - 24 - 56 = 80px plot
      // height, is shortened.
      expect(targets(container)).toHaveLength(1);
    });

    it('puts no target over a title drawn in full', () => {
      const {container} = renderTitled({
        height: 160,
        bottomAxisTitle: LONG,
        leftAxisTitle: 'Revenue',
      });
      reportWidth(320);
      // The bottom title is shortened on a 248px plot; the left one fits its
      // 160 - 24 - 56 = 80px plot height.
      expect(targets(container)).toHaveLength(1);
      expect(boxOf(targets(container)[0]).y).toBeGreaterThan(0);
    });

    it('centers the bottom target on the drawn title, inside the allowance', () => {
      const {container} = renderTitled({height: 160, bottomAxisTitle: LONG});
      reportWidth(320);
      // Plot 320 - 48 - 24 = 248 wide and 160 - 24 - 56 = 80 tall, at (48, 24).
      const box = boxOf(targets(container)[0]);
      expect(box.x + box.width / 2).toBeCloseTo(48 + 124);
      expect(box.width).toBeLessThanOrEqual(248);
      expect(box.width).toBeGreaterThan(0);
      // Across the edge it covers the allowance: below the base inset, above
      // the svg edge, so it takes no input from the plot or the tick labels.
      expect(box.y).toBe(24 + 80 + 32);
      expect(box.height).toBe(24);
      expect(box.y + box.height).toBe(160);
    });

    it('centers the left target on the rotated title, inside the allowance', () => {
      const {container} = renderTitled({height: 160, leftAxisTitle: LONG});
      const box = boxOf(targets(container)[0]);
      // Plot height 160 - 24 - 32 = 104, from y = 24. The left allowance is
      // the svg's first 24px.
      expect(box.y + box.height / 2).toBeCloseTo(24 + 52);
      expect(box.height).toBeLessThanOrEqual(104);
      expect(box.x).toBe(0);
      expect(box.width).toBe(24);
    });

    it('follows the fit as the chart resizes: shortened, full, then no glyph', () => {
      const {container} = renderTitled({bottomAxisTitle: LONG});
      reportWidth(300);
      expect(targets(container)).toHaveLength(1);
      reportWidth(900);
      expect(targets(container)).toHaveLength(0);
      expect(drawnText(container, LONG)).toBeDefined();
      reportWidth(84);
      expect(targets(container)).toHaveLength(0);
      expect(container.querySelectorAll('svg text')).toHaveLength(0);
      expect(describedBy()).toEqual([entry('bottom', LONG)]);
    });

    it.each([
      ['the default inset', undefined],
      ['a zero caller inset', {top: 0, right: 0, bottom: 0, left: 0}],
    ])(
      'spaces short targets for WCAG 2.5.8 on a tiny plot with %s',
      (_, margin) => {
        // A 24px plot each way leaves room for one character and an ellipsis
        // on each edge: targets shorter than 24px along their edge.
        const base = margin ?? {top: 24, right: 24, bottom: 32, left: 48};
        const height = 24 + base.top + base.bottom + 24;
        const {container} = renderTitled({
          height,
          margin,
          bottomAxisTitle: 'Revenue',
          leftAxisTitle: 'Revenue',
        });
        const width = 24 + base.left + 24 + base.right;
        reportWidth(width);
        const plot = {
          x: base.left + 24,
          y: base.top,
          width: 24,
          height: 24,
        };
        const boxes = targets(container).map(boxOf);
        expect(boxes).toHaveLength(2);
        // Each is 24px deep and shorter than 24px long.
        for (const box of boxes) {
          expect(Math.max(box.width, box.height)).toBe(24);
          expect(Math.min(box.width, box.height)).toBeLessThan(24);
        }
        // A 24px circle on each target's center reaches neither the plot nor
        // the other target.
        const reaches = (
          center: {x: number; y: number},
          rect: {x: number; y: number; width: number; height: number},
        ) => {
          const dx = Math.max(
            rect.x - center.x,
            0,
            center.x - (rect.x + rect.width),
          );
          const dy = Math.max(
            rect.y - center.y,
            0,
            center.y - (rect.y + rect.height),
          );
          return Math.hypot(dx, dy) < 12;
        };
        for (const [i, box] of boxes.entries()) {
          const center = {x: box.x + box.width / 2, y: box.y + box.height / 2};
          expect(reaches(center, plot)).toBe(false);
          expect(reaches(center, boxes[1 - i])).toBe(false);
        }
      },
    );

    it('puts a target inside the svg, on the same box, for browsers without anchor positioning', async () => {
      const proto = window.HTMLElement.prototype;
      const saved = {show: proto.showPopover, hide: proto.hidePopover};
      const showPopover = vi.fn<() => void>();
      proto.showPopover = showPopover;
      proto.hidePopover = vi.fn();
      try {
        const {container} = renderTitled({
          height: 160,
          bottomAxisTitle: LONG,
          leftAxisTitle: LONG,
        });
        reportWidth(320);
        const anchored = targets(container).map(boxOf);
        const inSvg = Array.from(
          container.querySelectorAll('svg foreignObject'),
        );
        expect(inSvg).toHaveLength(anchored.length);
        // The svg target sits in the plot group, at the plot inset (72, 24).
        inSvg.forEach((frame, i) => {
          expect(Number(frame.getAttribute('x')) + 72).toBeCloseTo(
            anchored[i].x,
          );
          expect(Number(frame.getAttribute('y')) + 24).toBeCloseTo(
            anchored[i].y,
          );
          expect(Number(frame.getAttribute('width'))).toBeCloseTo(
            anchored[i].width,
          );
          expect(Number(frame.getAttribute('height'))).toBeCloseTo(
            anchored[i].height,
          );
          expect(frame.closest('[aria-hidden="true"]')).not.toBeNull();
        });
        const span = inSvg[1].querySelector('span')!;
        expect(span).not.toHaveAttribute('tabindex');
        fireEvent.pointerEnter(span, {pointerType: 'mouse'});
        fireEvent.mouseEnter(span);
        fireEvent.pointerMove(span, {pointerType: 'mouse'});
        await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
          timeout: 10_000,
        });
        expect(screen.getByRole('tooltip', {hidden: true})).toHaveTextContent(
          LONG,
        );
      } finally {
        proto.showPopover = saved.show;
        proto.hidePopover = saved.hide;
      }
    });

    it('keeps the target beside a side legend', () => {
      const {container} = render(
        <Chart
          data={data}
          xKey="month"
          series={[bar('revenue')]}
          legend={{position: 'end'}}
          height={160}
          leftAxisTitle={LONG}
        />,
      );
      reportWidth(400);
      expect(targets(container)).toHaveLength(1);
      expect(boxOf(targets(container)[0]).x).toBe(0);
    });

    it('adds no native title tooltip to an axis title', () => {
      const {container} = renderTitled({
        title: 'Revenue',
        height: 160,
        leftAxisTitle: LONG,
      });
      const titles = Array.from(container.querySelectorAll('svg title'));
      expect(titles.map(node => node.textContent)).toEqual(['Revenue']);
      expect(container.querySelector('[title]')).toBeNull();
    });

    it('shows the full title in the truncation tooltip on hover', async () => {
      const proto = window.HTMLElement.prototype;
      const saved = {show: proto.showPopover, hide: proto.hidePopover};
      const showPopover = vi.fn();
      proto.showPopover = showPopover;
      proto.hidePopover = vi.fn();
      try {
        const {container} = renderTitled({height: 160, leftAxisTitle: LONG});
        const target = targets(container)[0];
        fireEvent.pointerEnter(target, {pointerType: 'mouse'});
        fireEvent.mouseEnter(target);
        fireEvent.pointerMove(target, {pointerType: 'mouse'});
        await waitFor(() => expect(showPopover).toHaveBeenCalled(), {
          timeout: 10_000,
        });
        const tooltip = screen.getByRole('tooltip', {hidden: true});
        expect(tooltip).toHaveTextContent(LONG);
        // The tooltip is undescribed and its content is hidden from AT.
        expect(tooltip.querySelector('[aria-hidden="true"]')).toHaveTextContent(
          LONG,
        );
        const describers = Array.from(
          document.querySelectorAll('[aria-describedby]'),
        );
        expect(describers).toEqual([screen.getByRole('img')]);
      } finally {
        proto.showPopover = saved.show;
        proto.hidePopover = saved.hide;
      }
    });
  });

  describe('assistive technology (AR1, AR2)', () => {
    it('reads the subtitle, then the bottom title, then the left title', () => {
      renderTitled({
        title: 'Quarterly revenue',
        subtitle: 'Revenue grew in March.',
        leftAxisTitle: 'Revenue (USD)',
        bottomAxisTitle: 'Month',
      });
      const svg = screen.getByRole('img', {name: 'Quarterly revenue'});
      expect(svg).toHaveAccessibleDescription(
        `Revenue grew in March. ${entry('bottom', 'Month')} ${entry('left', 'Revenue (USD)')}`,
      );
    });

    it('keeps each entry id while its title changes', () => {
      const {rerender} = renderTitled({leftAxisTitle: 'Revenue'});
      const before = screen.getByRole('img').getAttribute('aria-describedby');
      rerender(
        <Chart
          data={data}
          xKey="month"
          series={[bar('revenue')]}
          leftAxisTitle="Revenue (USD)"
        />,
      );
      expect(screen.getByRole('img').getAttribute('aria-describedby')).toBe(
        before,
      );
      expect(describedBy()).toEqual([entry('left', 'Revenue (USD)')]);
    });

    it('reads the entries from the provider catalog', () => {
      render(
        <InternationalizationProvider
          locale="fr"
          messages={{
            fr: {
              '@astryx.chart.bottomAxisTitle': {
                defaultMessage: 'Axe du bas : {title}',
              },
              '@astryx.chart.leftAxisTitle': {
                defaultMessage: 'Axe de gauche : {title}',
              },
            },
          }}>
          <Chart
            data={data}
            xKey="month"
            series={[bar('revenue')]}
            bottomAxisTitle="Mois"
            leftAxisTitle="Revenus"
          />
        </InternationalizationProvider>,
      );
      reportWidth(600);
      expect(describedBy()).toEqual([
        'Axe du bas : Mois',
        'Axe de gauche : Revenus',
      ]);
    });

    it('hides the drawn titles, which can be shortened, from assistive technology', () => {
      const {container} = renderTitled({
        height: 160,
        bottomAxisTitle: 'Month',
        leftAxisTitle:
          'Monthly recurring revenue per active customer, by billing month',
      });
      for (const text of container.querySelectorAll('svg text')) {
        expect(text.closest('[aria-hidden="true"]')).not.toBeNull();
      }
    });

    it('hides the target from assistive technology and keeps it out of the tab order', () => {
      const {container} = renderTitled({
        height: 160,
        leftAxisTitle:
          'Monthly recurring revenue per active customer, by billing month',
      });
      const target = targets(container)[0];
      expect(target).toHaveAttribute('aria-hidden', 'true');
      expect(target).not.toHaveAttribute('tabindex');
      expect(target.tabIndex).toBe(-1);
      expect(target).not.toHaveAttribute('aria-describedby');
    });
  });
});

// ─── Time axis (module:Chart/timeScale) ─────────────────────────────────────

const DAY_MS = 86_400_000;
const T0 = Date.UTC(2024, 0, 1);

/** The resolved x pixels of one series in a time layout. */
function timePixels(
  rows: Record<string, unknown>[],
  options: Partial<Parameters<typeof computeLayout>[0]> = {},
): number[] {
  const series = options.series ?? [line('v')];
  const layout = computeLayout({
    data: rows,
    xKey: 'x',
    series,
    width: 230,
    height: 100,
    xScaleType: 'time',
    xTimezoneID: 'UTC',
    ...options,
  });
  return (layout.resolved.get(series[0]._uid ?? '') ?? []).map(p => p.px);
}

/** The `d` of every bar path the chart draws, in document order. */
function barPaths(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll('g[opacity] > path'),
    path => path.getAttribute('d') ?? '',
  );
}

/** Expects two lists of paths to draw the same shapes, to 1e-9 px. */
function expectSamePaths(actual: string[], expected: string[]) {
  const numbers = (d: string) =>
    (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number);
  expect(actual).toHaveLength(expected.length);
  actual.forEach((d, i) => {
    expect(d.replace(/[-\d.e]+/g, '#')).toBe(
      expected[i].replace(/[-\d.e]+/g, '#'),
    );
    const want = numbers(expected[i]);
    numbers(d).forEach((value, j) => expect(value).toBeCloseTo(want[j], 9));
  });
}

function expectCloseList(actual: number[], expected: number[]) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 9));
}

function ReadXScale({onScale}: {onScale: (scale: unknown) => void}) {
  const {xScale} = useChart();
  onScale(xScale);
  return null;
}

describe('Chart time axis: when it applies (FR1)', () => {
  const dates = [
    {x: new Date(T0), v: 1},
    {x: new Date(T0 + DAY_MS), v: 2},
  ];

  it('builds a time axis only with xScaleType="time"', () => {
    let scale: unknown;
    const {rerender} = render(
      <Chart
        data={dates}
        xKey="x"
        series={[line('v')]}
        interactions={<ReadXScale onScale={s => (scale = s)} />}
      />,
    );
    reportWidth(300);
    expect(isBandScale(scale as ChartScale)).toBe(true);
    expect(timeScaleInfo(scale as ChartScale)).toBeUndefined();

    rerender(
      <Chart
        data={dates}
        xKey="x"
        xScaleType="time"
        series={[line('v')]}
        interactions={<ReadXScale onScale={s => (scale = s)} />}
      />,
    );
    expect(isBandScale(scale as ChartScale)).toBe(false);
    expect(timeScaleInfo(scale as ChartScale)).toBeDefined();
  });

  it('keeps a finite numeric window linear, not time, without the option', () => {
    const layout = computeLayout({
      data: dates,
      xKey: 'x',
      series: [line('v')],
      width: 100,
      height: 100,
      xDomain: [T0, T0 + DAY_MS],
    });
    expect(isBandScale(layout.xScale)).toBe(false);
    expect(timeScaleInfo(layout.xScale)).toBeUndefined();
  });
});

describe('Chart time axis: placement (FR2)', () => {
  it('spaces rows by elapsed milliseconds', () => {
    // Rows 1 day and 22 days apart over 230 px: 10 px per day.
    expect(
      timePixels([
        {x: new Date(T0), v: 1},
        {x: new Date(T0 + DAY_MS), v: 2},
        {x: new Date(T0 + 23 * DAY_MS), v: 3},
      ]),
    ).toEqual([0, 10, 230]);
  });

  it('places epoch numbers and the continuous conversion, and parses no date string', () => {
    const rows = [
      {x: 0, v: 1},
      {x: 10, v: 1},
      {x: '4', v: 1},
      {x: [6], v: 1},
      {x: [], v: 1},
      {x: '2024-01-01', v: 1},
      {x: new Date(Number.NaN), v: 1},
      {x: null, v: 1},
    ];
    // Domain 0 to 10 ms over 230 px: 23 px per ms.
    expect(timePixels(rows)).toEqual([0, 230, 92, 138, 0, NaN, NaN, NaN]);
  });

  it('places the ends of the Date range and nothing beyond them', () => {
    const px = timePixels([
      {x: -8.64e15, v: 1},
      {x: 8.64e15, v: 1},
      {x: 1e16, v: 1},
    ]);
    expect(px).toEqual([0, 230, NaN]);
  });

  it('lets a conversion that throws throw out of the layout', () => {
    expect(() => timePixels([{x: Symbol('x'), v: 1}])).toThrow(TypeError);
  });
});

describe('Chart time axis: domain (FR3)', () => {
  const rows = [
    {x: new Date(T0 + DAY_MS), v: 1},
    {x: new Date(T0 + 2 * DAY_MS), v: 2},
  ];

  it('uses a valid explicit domain as given, in either order or equal', () => {
    expect(timePixels(rows, {xDomain: [T0, T0 + 4 * DAY_MS]})).toEqual([
      57.5, 115,
    ]);
    // Descending: later instants on the left.
    expect(timePixels(rows, {xDomain: [T0 + 4 * DAY_MS, T0]})).toEqual([
      172.5, 115,
    ]);
    // Equal: every instant at the middle.
    expect(timePixels(rows, {xDomain: [T0 + DAY_MS, T0 + DAY_MS]})).toEqual([
      115, 115,
    ]);
  });

  it('ignores an explicit domain with an end that is not finite or out of range', () => {
    expect(timePixels(rows, {xDomain: [Number.NaN, T0]})).toEqual([0, 230]);
    expect(timePixels(rows, {xDomain: [T0, 1e16]})).toEqual([0, 230]);
  });

  it('widens one instant by 12 hours each way, clamped to the Date range', () => {
    expect(timePixels([{x: new Date(T0), v: 1}])).toEqual([115]);
    const layout = computeLayout({
      data: [{x: 8.64e15, v: 1}],
      xKey: 'x',
      series: [line('v')],
      width: 100,
      height: 100,
      xScaleType: 'time',
    });
    expect(layout.xScale.domain()).toEqual([8.64e15 - DAY_MS / 2, 8.64e15]);
  });

  it('has no domain and places nothing without an instant', () => {
    const layout = computeLayout({
      data: [{x: null, v: 1}],
      xKey: 'x',
      series: [line('v')],
      width: 100,
      height: 100,
      xScaleType: 'time',
    });
    expect(timeScaleInfo(layout.xScale)?.domain).toBeNull();
    expect(xPixel({x: 0}, 'x', layout.xScale)).toBeNaN();
  });

  it('joins a reference line beyond the data, and drops one outside the Date range', () => {
    expect(
      timePixels(rows, {
        series: [line('v'), referenceLine({x: T0 + 5 * DAY_MS})],
      }),
    ).toEqual([0, 57.5]);
    expect(
      timePixels(rows, {
        series: [line('v'), referenceLine({x: 1e16, x2: T0 + 5 * DAY_MS})],
      }),
    ).toEqual([0, 230]);
  });

  it('maps every instant to the left edge of a zero-width plot', () => {
    expect(timePixels(rows, {width: 0})).toEqual([0, 0]);
  });
});

describe('Chart time axis: bars (FR6)', () => {
  it('draws evenly spaced time bars exactly as category bars', () => {
    const values = [4, 8, 3, 6, 5, 7];
    const {container: bandChart} = render(
      <Chart
        data={values.map((v, i) => ({x: `d${i}`, v}))}
        xKey="x"
        series={[bar('v')]}
      />,
    );
    reportWidth(600);
    const expected = barPaths(bandChart);
    expect(expected).toHaveLength(6);
    const {container: timeChart} = render(
      <Chart
        data={values.map((v, i) => ({x: new Date(T0 + i * DAY_MS), v}))}
        xKey="x"
        xScaleType="time"
        series={[bar('v')]}
      />,
    );
    reportWidth(600);
    expectSamePaths(barPaths(timeChart), expected);
  });

  it('gives one instant the width of one category', () => {
    const {container: bandChart} = render(
      <Chart data={[{x: 'a', v: 5}]} xKey="x" series={[bar('v')]} />,
    );
    reportWidth(420);
    const {container: timeChart} = render(
      <Chart
        data={[{x: new Date(T0), v: 5}]}
        xKey="x"
        xScaleType="time"
        series={[bar('v')]}
      />,
    );
    reportWidth(420);
    expectSamePaths(barPaths(timeChart), barPaths(bandChart));
  });

  it('leaves a missing period empty and sizes bars from the smallest gap', () => {
    const layout = computeLayout({
      data: [
        {x: T0, v: 1},
        {x: T0 + DAY_MS, v: 1},
        {x: T0 + 3 * DAY_MS, v: 1},
      ],
      xKey: 'x',
      series: [bar('v')],
      width: 420,
      height: 100,
      xScaleType: 'time',
    });
    // One-day slot over a 3-day span: 420 / (3 + 1.2) = 100 px.
    expect(timeScaleInfo(layout.xScale)?.barGroupWidth).toBeCloseTo(80, 9);
    const centers = (layout.resolved.values().next().value ?? []).map(
      p => p.px,
    );
    expectCloseList(centers, [60, 160, 360]);
  });

  it('places grouped bars inside a group centered on the instant', () => {
    const series = [bar('a', {group: 'g'}), bar('b', {group: 'g'})];
    const layout = computeLayout({
      data: [
        {x: T0, a: 1, b: 2},
        {x: T0 + DAY_MS, a: 1, b: 2},
      ],
      xKey: 'x',
      series,
      width: 440,
      height: 100,
      xScaleType: 'time',
    });
    // Slot 440 / 2.2 = 200 px; group 160 px; two bars of 76 px with an 8 px
    // gutter, centered 42 px each side of the instant.
    const [a, b] = series.map(s => layout.resolved.get(s._uid ?? '') ?? []);
    expectCloseList(
      a.map(p => p.px),
      [120 - 42, 320 - 42],
    );
    expectCloseList(
      b.map(p => p.px),
      [120 + 42, 320 + 42],
    );
  });

  it('draws no rectangle for a bar outside an explicit window', () => {
    const {container} = render(
      <Chart
        data={[
          {x: new Date(T0), v: 1},
          {x: new Date(T0 + 10 * DAY_MS), v: 2},
        ]}
        xKey="x"
        xScaleType="time"
        xDomain={[T0 - DAY_MS, T0 + DAY_MS]}
        series={[bar('v')]}
      />,
    );
    reportWidth(400);
    expect(barPaths(container).filter(d => d !== '')).toHaveLength(1);
  });
});

describe('Chart time axis: categorical rows (FR6)', () => {
  const rows = [
    {x: new Date(T0), day: 'Mon', heat: 3, v: 2},
    {x: new Date(T0 + DAY_MS), day: 'Tue', heat: 5, v: 4},
  ];
  const heatmap = () =>
    heatmapGL({
      xKey: 'x',
      yKey: 'day',
      valueKey: 'heat',
      colorRange: ['#ffffff', '#000000'],
    });

  it('draws no categorical series, keeps the bars and leaves the legend out', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container, rerender} = render(
      <Chart
        data={rows}
        xKey="x"
        xScaleType="time"
        series={[heatmap(), bar('v', {label: 'Sales'})]}
        legend
      />,
    );
    reportWidth(400);
    expect(barPaths(container).filter(d => d !== '')).toHaveLength(2);
    expect(container.querySelector('canvas')).toBeNull();
    expect(screen.getByText('Sales')).toBeInTheDocument();
    expect(screen.queryByText('heatmap-heat')).toBeNull();
    rerender(
      <Chart
        data={rows}
        xKey="x"
        xScaleType="time"
        series={[heatmap(), bar('v', {label: 'Sales'})]}
        legend
      />,
    );
    const messages = warn.mock.calls.map(call => String(call[0]));
    expect(messages.filter(m => m.includes('heatmapGL'))).toHaveLength(1);
    warn.mockRestore();
  });

  it('keeps a categorical series on a chart without the option', () => {
    const layout = computeLayout({
      data: rows.map(row => ({...row, x: 'Jan'})),
      xKey: 'x',
      series: [heatmap()],
      width: 400,
      height: 200,
    });
    expect(layout.yBandScale?.domain()).toEqual(['Mon', 'Tue']);
  });
});

describe('Chart time axis: xTimezoneID without a time axis (FR5)', () => {
  it('warns once for a supplied value and never for an omitted one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const rows = [{x: 'a', v: 1}];
    const {rerender} = render(
      <Chart data={rows} xKey="x" series={[line('v')]} />,
    );
    expect(warn).not.toHaveBeenCalled();
    rerender(
      <Chart data={rows} xKey="x" xTimezoneID="UTC" series={[line('v')]} />,
    );
    rerender(
      <Chart data={rows} xKey="x" xTimezoneID="local" series={[line('v')]} />,
    );
    const timezoneWarnings = warn.mock.calls.filter(call =>
      String(call[0]).includes('xTimezoneID'),
    );
    expect(timezoneWarnings).toHaveLength(1);
    warn.mockRestore();
  });

  it('does not warn on a time axis', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Chart
        data={[{x: T0, v: 1}]}
        xKey="x"
        xScaleType="time"
        xTimezoneID="UTC"
        series={[line('v')]}
      />,
    );
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('Chart time axis: the scale readers see (FR7)', () => {
  it('is linear over milliseconds and places only numeric references', () => {
    let scale: ScaleLinear<number, number> | undefined;
    const {container} = render(
      <Chart
        data={[
          {x: new Date(T0), v: 1},
          {x: new Date(T0 + 10 * DAY_MS), v: 2},
        ]}
        xKey="x"
        xScaleType="time"
        series={[
          line('v'),
          referenceLine({x: T0 + 5 * DAY_MS, label: 'mid'}),
          referenceLine({x: '2024-01-03', label: 'text'}),
        ]}
        interactions={
          <ReadXScale
            onScale={s => (scale = s as ScaleLinear<number, number>)}
          />
        }
      />,
    );
    reportWidth(400);
    expect(scale?.invert(scale(T0 + 5 * DAY_MS))).toBe(T0 + 5 * DAY_MS);
    expect(within(container).queryByText('mid')).not.toBeNull();
    expect(within(container).queryByText('text')).toBeNull();
  });
});

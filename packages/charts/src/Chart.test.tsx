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
import {
  Profiler,
  createRef,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';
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
import {
  area,
  band,
  bar,
  candlestick,
  dot,
  dotGL,
  follow,
  line,
  referenceLine,
  trendLine,
} from './marks';
import {heatmapGL} from './marks/heatmapGL';
import {streamGL} from './marks/streamGL';
import {computeLayout} from './layout';
import {deriveLegendEntries, deriveLegendItems} from './legend';
import type {SeriesDef} from './types';
import {
  ChartSeriesHighlightContext,
  createSeriesHighlightStore,
  resolveHighlightTarget,
  seriesPaintOrder,
  type ChartSeriesHighlightValue,
} from './seriesHighlight';
import {InternationalizationProvider} from '@astryxdesign/core';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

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

    it.each([
      ['heatmapGL', heatmap],
      ['streamGL', stream],
    ])('omits the table for a %s-only chart', (_name, makeKeyless) => {
      render(<Chart data={data} xKey="month" series={[makeKeyless()]} />);
      reportWidth(600);

      expect(screen.queryByRole('table')).not.toBeInTheDocument();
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

        const table = screen.getByRole('table');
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
  const sideSeries = [bar('revenue', {label: 'Revenue'})];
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

// ─── Series highlight ──────────────────────────────────────────────────────

interface HighlightProbeRef {
  current: ChartSeriesHighlightValue | null;
}

/** Reads Chart's series highlight from inside the chart, through `children`. */
function HighlightProbe({probe}: {probe: HighlightProbeRef}) {
  probe.current = useContext(ChartSeriesHighlightContext);
  return null;
}

const highlightData = [
  {x: 'a', v: 1, w: 2, hi: 3, lo: 1},
  {x: 'b', v: 2, w: 3, hi: 4, lo: 2},
];

interface ProbeSeriesOptions {
  type?: string;
  label?: string;
  color?: string;
}

/**
 * A custom series that draws one tagged group, so a test reads each series'
 * place in the layer without depending on a mark's own markup.
 */
function probeSeries(
  name: string,
  {type = 'line', label = name, color}: ProbeSeriesOptions = {},
): SeriesDef {
  return {
    type,
    key: name,
    label,
    color:
      color ??
      `#${(name.charCodeAt(0) * 9973).toString(16).slice(-6).padStart(6, '0')}`,
    dataKeys: ['v'],
    layout: {},
    resolve: ctx =>
      ctx.data.map((_, dataIndex) => ({
        px: dataIndex * 10,
        py: 10,
        py0: 10,
        dataIndex,
      })),
    render: () => <g data-probe={name} />,
  };
}

/** A built-in mark whose output sits in a tagged group. */
function tagged(def: SeriesDef, name: string): SeriesDef {
  return {
    ...def,
    render: (resolved, ctx) => (
      <g data-probe={name}>{def.render(resolved, ctx)}</g>
    ),
  };
}

function renderHighlight(
  series: SeriesDef[],
  props: Partial<React.ComponentProps<typeof Chart>> = {},
) {
  const probe: HighlightProbeRef = {current: null};
  const view = render(
    <Chart data={highlightData} xKey="x" series={series} legend {...props}>
      <HighlightProbe probe={probe} />
    </Chart>,
  );
  reportWidth(600);
  return {...view, probe};
}

/** The tagged series in the order the layer paints them, bottom first. */
function paintedOrder(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll('g[clip-path] [data-probe]'),
    element => element.getAttribute('data-probe') ?? '',
  );
}

/** The series group that holds the tagged series `name`. */
function groupOf(container: HTMLElement, name: string): Element {
  const group = container
    .querySelector(`g[clip-path] [data-probe="${name}"]`)
    ?.closest('g[clip-path] > g');
  if (!group) {
    throw new Error(`no series group for ${name}`);
  }
  return group;
}

function isDimmed(element: Element): boolean {
  return getComputedStyle(element).opacity.includes('--opacity-data-dimmed');
}

function dimmedProbes(container: HTMLElement): string[] {
  return paintedOrder(container).filter(name =>
    isDimmed(groupOf(container, name)),
  );
}

/** The key of the legend item whose series include `series[index]`. */
function itemKeyFor(
  probe: HighlightProbeRef,
  series: readonly SeriesDef[],
  index: number,
): string {
  const uid = `${index}:${series[index].key}`;
  const item = probe.current?.items?.find(candidate =>
    candidate.series.includes(uid),
  );
  if (!item) {
    throw new Error(`no highlight item for ${uid}`);
  }
  return item.key;
}

describe('Chart series highlight: target, paint order and emphasis', () => {
  it('raises the hovered item’s series above the others and dims the rest', () => {
    const series = ['A', 'B', 'C'].map(name => probeSeries(name));
    const {container, probe} = renderHighlight(series);
    expect(paintedOrder(container)).toEqual(['A', 'B', 'C']);
    expect(dimmedProbes(container)).toEqual([]);

    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 1)),
    );
    expect(paintedOrder(container)).toEqual(['A', 'C', 'B']);
    expect(dimmedProbes(container)).toEqual(['A', 'C']);

    act(() => probe.current!.store.end('hover'));
    expect(paintedOrder(container)).toEqual(['A', 'B', 'C']);
    expect(dimmedProbes(container)).toEqual([]);
  });

  it('restores the base order after a two-series target hands off to a one-series target and clears', () => {
    // Series 1 and 3 share a label and a color, so one item targets both.
    const series = [
      probeSeries('s0'),
      probeSeries('s1', {label: 'Same', color: '#123456'}),
      probeSeries('s2'),
      probeSeries('s3', {label: 'Same', color: '#123456'}),
    ];
    const {container, probe} = renderHighlight(series);
    const store = probe.current!.store;
    act(() => store.start('hover', itemKeyFor(probe, series, 1)));
    expect(paintedOrder(container)).toEqual(['s0', 's2', 's1', 's3']);
    act(() => store.start('hover', itemKeyFor(probe, series, 2)));
    expect(paintedOrder(container)).toEqual(['s0', 's1', 's3', 's2']);
    act(() => store.end('hover'));
    expect(paintedOrder(container)).toEqual(['s0', 's1', 's2', 's3']);
  });

  it.each([['A→B→C→none', [0, 1, 2, null]]] as const)(
    'gives each step of %s the order of its own target',
    (_, steps) => {
      const names = ['A', 'B', 'C', 'D'];
      const series = names.map(name => probeSeries(name));
      const {container, probe} = renderHighlight(series);
      for (const step of steps) {
        act(() =>
          step == null
            ? probe.current!.store.end('hover')
            : probe.current!.store.start(
                'hover',
                itemKeyFor(probe, series, step),
              ),
        );
        expect(paintedOrder(container)).toEqual(
          step == null
            ? names
            : [...names.filter((_, i) => i !== step), names[step]],
        );
      }
    },
  );

  it('keeps an annotation that painted above a raised series above it', () => {
    // A labelled reference line after two bars, and one between them.
    const series = [
      probeSeries('bar1', {type: 'bar'}),
      tagged(referenceLine({y: 1, label: 'Between'}), 'between'),
      probeSeries('bar2', {type: 'bar'}),
      tagged(trendLine('v', {label: 'Trend'}), 'trend'),
    ];
    const {container, probe} = renderHighlight(series);
    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 0)),
    );
    // bar1 rises above bar2; both annotations painted above bar1, so they stay
    // above it, and neither dims.
    expect(paintedOrder(container)).toEqual([
      'bar2',
      'bar1',
      'between',
      'trend',
    ]);
    expect(dimmedProbes(container)).toEqual(['bar2']);
    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 2)),
    );
    expect(paintedOrder(container)).toEqual([
      'bar1',
      'between',
      'bar2',
      'trend',
    ]);
  });

  it('gives a band that follows a line that line’s emphasis, and an unlinked band none', () => {
    const owner = probeSeries('owner');
    const series = [
      tagged(band({series: follow(owner), upper: 'hi', lower: 'lo'}), 'linked'),
      tagged(band({upper: 'hi', lower: 'lo'}), 'free'),
      owner,
      probeSeries('other'),
    ];
    const {container, probe} = renderHighlight(series);
    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 3)),
    );
    expect(dimmedProbes(container)).toEqual(['linked', 'owner']);
    // The linked band keeps its place; the free band painted below the target.
    expect(paintedOrder(container)).toEqual([
      'linked',
      'free',
      'owner',
      'other',
    ]);
    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 2)),
    );
    expect(dimmedProbes(container)).toEqual(['other']);
  });

  it('does not apply where the highlight does not', () => {
    const one = renderHighlight([probeSeries('only')]);
    expect(one.probe.current?.items).toBeNull();
    one.unmount();

    const pair = [probeSeries('A'), probeSeries('B')];
    const items = renderHighlight(pair, {
      legend: {
        items: [
          {label: 'A', color: '#000000'},
          {label: 'B', color: '#ffffff'},
        ],
      },
    });
    expect(items.probe.current?.items).toBeNull();
    items.unmount();

    // The heatmap mounts its canvas against the SVG, which jsdom cannot
    // measure.
    const svgProto = SVGElement.prototype as unknown as {
      getScreenCTM?: () => unknown;
    };
    const addedCTM = !('getScreenCTM' in svgProto);
    if (addedCTM) {
      svgProto.getScreenCTM = () => null;
    }
    const withHeatmap = renderHighlight([
      ...pair.map(def => ({...def})),
      heatmapGL({
        xKey: 'x',
        yKey: 'x',
        valueKey: 'v',
        colorRange: ['#000000', '#ffffff'],
      }),
    ]);
    expect(withHeatmap.probe.current?.items).toBeNull();
    withHeatmap.unmount();
    if (addedCTM) {
      delete svgProto.getScreenCTM;
    }

    const noLegend = renderHighlight(
      pair.map(def => ({...def})),
      {
        legend: false,
      },
    );
    expect(noLegend.probe.current?.items).toBeNull();
    const before = noLegend.container.innerHTML;
    act(() => noLegend.probe.current!.store.start('hover', '0:A'));
    expect(noLegend.container.innerHTML).toBe(before);
  });

  it('clears the target when a render ends the highlight, and keeps it across a data change', () => {
    const series = [probeSeries('A'), probeSeries('B')];
    const {container, probe, rerender} = renderHighlight(series);
    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 0)),
    );
    expect(dimmedProbes(container)).toEqual(['B']);

    const nextData = highlightData.map(row => ({...row, v: row.v + 1}));
    rerender(
      <Chart data={nextData} xKey="x" series={series} legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual(['B']);

    // Caller-supplied items end the highlight: the series stay, the dim goes.
    rerender(
      <Chart
        data={nextData}
        xKey="x"
        series={series}
        legend={{
          items: [
            {label: 'A', color: '#000000'},
            {label: 'B', color: '#ffffff'},
          ],
        }}>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual([]);
    expect(paintedOrder(container)).toEqual(['A', 'B']);
    expect(probe.current!.store.getSources()).toEqual([]);

    rerender(
      <Chart data={nextData} xKey="x" series={[series[0]]} legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual([]);
    expect(paintedOrder(container)).toEqual(['A']);
  });

  it('falls back to the next newest source when the newest source’s item leaves the legend', () => {
    const series = [probeSeries('A'), probeSeries('B'), probeSeries('C')];
    const {container, probe, rerender} = renderHighlight(series);
    act(() =>
      probe.current!.store.start('focus', itemKeyFor(probe, series, 0)),
    );
    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 2)),
    );
    expect(dimmedProbes(container)).toEqual(['A', 'B']);
    rerender(
      <Chart data={highlightData} xKey="x" series={series.slice(0, 2)} legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual(['B']);
    // The hover on C ended with C: C's return does not bring it back.
    expect(probe.current!.store.getSources().map(s => s.kind)).toEqual([
      'focus',
    ]);
    rerender(
      <Chart data={highlightData} xKey="x" series={series} legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual(['B', 'C']);
  });

  it('keeps a target whose label holds delimiter and control characters when an unrelated item arrives', () => {
    const odd = probeSeries('A', {label: 'x\u0001y\u0000"z', color: '#123456'});
    const b = probeSeries('B', {label: 'B'});
    const {container, probe, rerender} = renderHighlight([odd, b]);
    act(() => probe.current!.store.start('hover', itemKeyFor(probe, [odd], 0)));
    expect(dimmedProbes(container)).toEqual(['B']);
    rerender(
      <Chart
        data={highlightData}
        xKey="x"
        series={[odd, b, probeSeries('C', {label: 'C'})]}
        legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual(['B', 'C']);
    expect(probe.current!.store.getSources()).toHaveLength(1);
  });

  it('keeps a merged item’s target while its series change, and ends it when the item leaves', () => {
    const shared = {label: 'Shared', color: '#123456'};
    const [a1, a2, b] = [
      probeSeries('A1', shared),
      probeSeries('A2', shared),
      probeSeries('B'),
    ];
    const {container, probe, rerender} = renderHighlight([a1, a2, b]);
    act(() => probe.current!.store.start('hover', itemKeyFor(probe, [a1], 0)));
    expect(dimmedProbes(container)).toEqual(['B']);
    // A2 leaves; the item keeps its label, color and key shape, so it stays.
    rerender(
      <Chart data={highlightData} xKey="x" series={[a1, b]} legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual(['B']);
    // A1 now carries another label: the Shared item left, its source ended.
    rerender(
      <Chart
        data={highlightData}
        xKey="x"
        series={[probeSeries('A1', {label: 'Other', color: '#123456'}), b]}
        legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual([]);
    expect(probe.current!.store.getSources()).toEqual([]);
    rerender(
      <Chart data={highlightData} xKey="x" series={[a1, a2, b]} legend>
        <HighlightProbe probe={probe} />
      </Chart>,
    );
    expect(dimmedProbes(container)).toEqual([]);
  });
});

describe('Chart series highlight: overlay canvases and cost', () => {
  const calls = new Map<string, number>();
  const canvasProto = HTMLCanvasElement.prototype;
  let originalGetContext: typeof canvasProto.getContext;
  const svgProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => unknown;
  };
  let addedGetScreenCTM = false;
  const count = (name: string) => calls.set(name, (calls.get(name) ?? 0) + 1);

  beforeEach(() => {
    calls.clear();
    originalGetContext = canvasProto.getContext;
    const contexts = new WeakMap<HTMLCanvasElement, unknown>();
    canvasProto.getContext = function (this: HTMLCanvasElement, kind: string) {
      count('getContext');
      if (kind !== 'webgl') {
        return null;
      }
      if (!contexts.has(this)) {
        count('newContext');
        contexts.set(
          this,
          new Proxy(
            {
              canvas: this,
              getShaderParameter: () => true,
              getProgramParameter: () => true,
            },
            {
              get(target, property) {
                if (typeof property !== 'string') {
                  return undefined;
                }
                if (property in target) {
                  return target[property as keyof typeof target];
                }
                if (/^[A-Z0-9_]+$/.test(property)) {
                  return 1;
                }
                return () => {
                  count(property);
                  return /^create/.test(property) ? {} : undefined;
                };
              },
            },
          ),
        );
      }
      return contexts.get(this);
    } as unknown as typeof canvasProto.getContext;
    addedGetScreenCTM = !('getScreenCTM' in svgProto);
    if (addedGetScreenCTM) {
      svgProto.getScreenCTM = () => null;
    }
  });

  afterEach(() => {
    canvasProto.getContext = originalGetContext;
    if (addedGetScreenCTM) {
      delete svgProto.getScreenCTM;
    }
  });

  const overlayCanvases = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('canvas'));

  it('dims an overlay canvas outside the target and raises one inside it, without moving canvases', () => {
    const series = [
      tagged(dotGL('v', {color: '#0171E3'}), 'gl1'),
      probeSeries('svg'),
      tagged(dotGL('w', {color: '#EB6E00'}), 'gl2'),
    ];
    const {container, probe} = renderHighlight(series);
    const canvases = overlayCanvases(container);
    expect(canvases).toHaveLength(2);
    const [first, second] = canvases;
    const style = (canvas: HTMLCanvasElement) => getComputedStyle(canvas);

    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 1)),
    );
    expect(isDimmed(first) && isDimmed(second)).toBe(true);
    expect(style(first).zIndex).not.toBe('1');
    // The SVG series rises in the SVG; the overlay series draw on their
    // canvases, so their SVG groups never rise.
    expect(paintedOrder(container)).toEqual(['gl1', 'gl2', 'svg']);

    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 0)),
    );
    expect(isDimmed(first)).toBe(false);
    expect(style(first).zIndex).toBe('1');
    expect(isDimmed(second)).toBe(true);
    expect(style(second).zIndex).not.toBe('1');
    expect(dimmedProbes(container)).toEqual(['svg', 'gl2']);
    expect(paintedOrder(container)).toEqual(['gl1', 'svg', 'gl2']);

    act(() => probe.current!.store.end('hover'));
    for (const canvas of canvases) {
      expect(isDimmed(canvas)).toBe(false);
      expect(style(canvas).zIndex).not.toBe('1');
    }
    // The same two canvases, in the order they mounted.
    expect(overlayCanvases(container)).toEqual(canvases);
  });

  it('stacks real canvases by the order they mounted, not series order, through a merged target, a hand-off and a clear', () => {
    // Series [A, B, C]; canvases mount B, then A, then C: A and C start as
    // SVG series and become dotGL later, so each mounts a new canvas.
    const ab = {
      a: {label: 'A', color: '#0171E3'},
      b: {label: 'B', color: '#EB6E00'},
    };
    const c = {label: 'C', color: '#0B991F'};
    // dotGL takes no label option; its definition carries one.
    const gl = (key: string, look: {label: string; color: string}) => ({
      ...dotGL(key, {color: look.color}),
      label: look.label,
    });
    const stage = (
      aType: 'svg' | 'gl',
      cType: 'svg' | 'gl',
      looks: typeof ab = ab,
    ): SeriesDef[] => [
      aType === 'gl'
        ? tagged(gl('v', looks.a), 'A')
        : probeSeries('A', looks.a),
      tagged(gl('w', looks.b), 'B'),
      cType === 'gl' ? tagged(gl('hi', c), 'C') : probeSeries('C', c),
    ];
    const {container, probe, rerender} = renderHighlight(stage('svg', 'svg'));
    const show = (series: SeriesDef[]) =>
      rerender(
        <Chart data={highlightData} xKey="x" series={series} legend>
          <HighlightProbe probe={probe} />
        </Chart>,
      );
    const named = new Map<HTMLCanvasElement, string>();
    const nameNewCanvas = (name: string) => {
      const added = overlayCanvases(container).filter(cv => !named.has(cv));
      expect(added, name).toHaveLength(1);
      named.set(added[0], name);
    };
    nameNewCanvas('B');
    show(stage('gl', 'svg'));
    nameNewCanvas('A');
    show(stage('gl', 'gl'));
    nameNewCanvas('C');
    const canvases = overlayCanvases(container);
    // The base order is the order observed in the page, with no target.
    const base = canvases.map(cv => named.get(cv)!);
    expect(base).toEqual(['B', 'A', 'C']);

    const zOf = (cv: HTMLCanvasElement) => {
      const z = Number.parseInt(getComputedStyle(cv).zIndex, 10);
      return Number.isNaN(z) ? 0 : z;
    };
    // The order the canvases paint in: z-index first, then DOM order.
    const painted = () =>
      overlayCanvases(container)
        .map((cv, dom) => ({cv, dom, z: zOf(cv)}))
        .sort((x, y) => x.z - y.z || x.dom - y.dom)
        .map(({cv}) => named.get(cv)!);
    const dimmedCanvases = () =>
      overlayCanvases(container)
        .filter(cv => isDimmed(cv))
        .map(cv => named.get(cv)!);
    // The contract: the rest in base order, then the target in base order.
    const expected = (target: readonly string[]) => [
      ...base.filter(name => !target.includes(name)),
      ...base.filter(name => target.includes(name)),
    ];
    const keyOf = (name: string) =>
      probe.current!.items!.find(item =>
        item.series.includes(
          `${'ABC'.indexOf(name)}:${['v', 'w', 'hi']['ABC'.indexOf(name)]}`,
        ),
      )!.key;

    act(() => probe.current!.store.start('hover', keyOf('A')));
    expect(painted()).toEqual(expected(['A']));
    expect(dimmedCanvases()).toEqual(['B', 'C']);

    // A and B now share a label and a color: one item targets both.
    show(stage('gl', 'gl', {a: ab.a, b: ab.a}));
    expect(probe.current!.items).toHaveLength(2);
    act(() => probe.current!.store.start('hover', keyOf('B')));
    expect(painted()).toEqual(expected(['A', 'B']));
    expect(painted()).toEqual(['C', 'B', 'A']);
    expect(dimmedCanvases()).toEqual(['C']);

    // Hand-off to C, then clear.
    act(() => probe.current!.store.start('focus', keyOf('C')));
    expect(painted()).toEqual(expected(['C']));
    expect(dimmedCanvases()).toEqual(['B', 'A']);
    act(() => probe.current!.store.endAll());
    expect(painted()).toEqual(base);
    expect(dimmedCanvases()).toEqual([]);
    // The canvases never moved.
    expect(overlayCanvases(container)).toEqual(canvases);
  });

  it('changes no layout, render, mark or WebGL resource on a target change', () => {
    let resolves = 0;
    let renders = 0;
    let markRenders = 0;
    function CountedMark({name}: {name: string}) {
      markRenders += 1;
      return <g data-probe={name} />;
    }
    const counted = (name: string): SeriesDef => {
      const def = probeSeries(name);
      return {
        ...def,
        resolve: (...args) => {
          resolves += 1;
          return def.resolve(...args);
        },
        render: () => {
          renders += 1;
          return <CountedMark name={name} />;
        },
      };
    };
    const gl = tagged(dotGL('w', {color: '#EB6E00'}), 'gl');
    const series = [counted('A'), counted('B'), counted('C'), gl];
    const {container, probe} = renderHighlight(series);
    const before = {resolves, renders, markRenders, calls: new Map(calls)};
    const canvas = overlayCanvases(container)[0];
    const store = probe.current!.store;
    for (let i = 0; i < series.length; i++) {
      act(() => store.start('hover', itemKeyFor(probe, series, i)));
    }
    act(() => store.start('focus', itemKeyFor(probe, series, 1)));
    act(() => store.start('hover', itemKeyFor(probe, series, 0)));
    act(() => store.endAll());
    expect({resolves, renders, markRenders}).toEqual({
      resolves: before.resolves,
      renders: before.renders,
      markRenders: before.markRenders,
    });
    expect(Object.fromEntries(calls)).toEqual(Object.fromEntries(before.calls));
    expect(overlayCanvases(container)[0]).toBe(canvas);
  });

  it('changes no mark output, accessible name, description or data table', () => {
    const series = [
      tagged(line('v', {label: 'Line', color: '#0171E3'}), 'line'),
      tagged(
        area('w', {label: 'Area', color: '#EB6E00', opacity: 0.3}),
        'area',
      ),
      tagged(bar('v', {label: 'Bar', color: '#6B1EFD'}), 'bar'),
    ];
    const {container, probe} = renderHighlight(series, {
      title: 'Orders',
      subtitle: 'Two months',
    });
    const marks = () =>
      paintedOrder(container)
        .sort()
        .map(
          name => container.querySelector(`[data-probe="${name}"]`)!.outerHTML,
        );
    const svg = container.querySelector('svg[role="img"]')!;
    const accessible = () => ({
      label: svg.getAttribute('aria-label'),
      describedBy: svg.getAttribute('aria-describedby'),
      table: container.querySelector('table')?.outerHTML,
    });
    const beforeMarks = marks();
    const beforeAccessible = accessible();
    act(() =>
      probe.current!.store.start('hover', itemKeyFor(probe, series, 1)),
    );
    expect(dimmedProbes(container)).toEqual(['line', 'bar']);
    expect(marks()).toEqual(beforeMarks);
    expect(accessible()).toEqual(beforeAccessible);
  });

  it('carries the motion tokens in the computed timing only where the highlight applies', () => {
    const pair = [probeSeries('A'), probeSeries('B')];
    const {container} = renderHighlight(pair);
    const group = groupOf(container, 'A');
    const style = getComputedStyle(group);
    // Script runs the fade; the computed timing carries the motion tokens.
    expect(style.transitionProperty).toBe('none');
    expect(style.transitionDuration).toContain('--duration-fast-min');
    expect(style.transitionTimingFunction).toContain('--ease-standard');

    const single = renderHighlight([probeSeries('only')]);
    const only = groupOf(single.container, 'only');
    expect(only.getAttribute('class')).toBeNull();
  });

  describe('fades each change of emphasis with a script animation', () => {
    // jsdom runs no animations. These stubs record animate() calls and
    // report the recorded fades that still run, as a browser does; a
    // running fade shows PRESENTED as its opacity.
    type Recorded = {
      element: Element;
      keyframes: Keyframe[];
      options: KeyframeAnimationOptions;
      cancel: ReturnType<typeof vi.fn>;
      done: boolean;
    };
    const PRESENTED = '0.55';
    let recorded: Recorded[];
    let duration: string;
    const elementProto = Element.prototype as unknown as {
      getAnimations?: () => Animation[];
      animate?: Element['animate'];
    };
    const running = (element: Element) =>
      recorded.filter(
        r =>
          r.element === element && !r.done && r.cancel.mock.calls.length === 0,
      );

    beforeEach(() => {
      recorded = [];
      duration = '0.13s';
      elementProto.getAnimations = function (this: Element) {
        return running(this).map(r => ({
          id: r.options.id,
          cancel: r.cancel,
        })) as unknown as Animation[];
      };
      elementProto.animate = function (
        this: Element,
        keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
        options?: number | KeyframeAnimationOptions,
      ) {
        const cancel = vi.fn();
        recorded.push({
          element: this,
          keyframes: keyframes as Keyframe[],
          options: options as KeyframeAnimationOptions,
          cancel,
          done: false,
        });
        return {cancel} as unknown as Animation;
      } as Element['animate'];
      const realGetComputedStyle = window.getComputedStyle;
      vi.spyOn(window, 'getComputedStyle').mockImplementation(
        (element: Element, pseudo?: string | null) => {
          const real = realGetComputedStyle(element, pseudo);
          return new Proxy(real, {
            get(target, property) {
              if (property === 'transitionDuration') {
                return duration;
              }
              if (property === 'transitionTimingFunction') {
                return 'ease';
              }
              if (property === 'opacity' && running(element).length > 0) {
                return PRESENTED;
              }
              const value = Reflect.get(target, property, target);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
        },
      );
    });

    afterEach(() => {
      delete elementProto.getAnimations;
      delete elementProto.animate;
      vi.restoreAllMocks();
    });

    const DIMMED = dataVars['--opacity-data-dimmed'];
    const fadesOf = (container: HTMLElement, name: string) =>
      recorded
        .filter(r => r.element === groupOf(container, name))
        .map(r => r.keyframes.map(frame => frame.opacity));
    function settle() {
      for (const r of recorded) {
        r.done = true;
      }
    }
    function setup() {
      const series = [probeSeries('A'), probeSeries('B'), probeSeries('C')];
      const view = renderHighlight(series);
      const store = view.probe.current!.store;
      const hover = (index: number) =>
        act(() => store.start('hover', itemKeyFor(view.probe, series, index)));
      const clear = () => act(() => store.endAll());
      return {...view, hover, clear};
    }

    it('fades every group whose emphasis changed, moved or not, between the two emphasis values', () => {
      const {container, hover, clear} = setup();
      hover(0);
      expect(fadesOf(container, 'A')).toEqual([]);
      expect(fadesOf(container, 'B')).toEqual([['1', DIMMED]]);
      expect(fadesOf(container, 'C')).toEqual([['1', DIMMED]]);
      settle();
      recorded = [];

      // Hand-off to C: React moves B and C back under A.
      hover(2);
      expect(fadesOf(container, 'A')).toEqual([['1', DIMMED]]);
      expect(fadesOf(container, 'B')).toEqual([]);
      expect(fadesOf(container, 'C')).toEqual([[DIMMED, '1']]);
      settle();
      recorded = [];

      clear();
      expect(fadesOf(container, 'A')).toEqual([[DIMMED, '1']]);
      expect(fadesOf(container, 'B')).toEqual([[DIMMED, '1']]);
      expect(fadesOf(container, 'C')).toEqual([]);
      for (const r of recorded) {
        expect(r.options.duration).toBe(130);
        expect(r.options.easing).toBe('ease');
        // No fill: when it ends, the element's own style shows.
        expect(r.options.fill).toBeUndefined();
      }
    });

    it('starts a reversal from the opacity a running fade shows and stops that fade first', () => {
      const {container, hover, clear} = setup();
      hover(0);
      const firstB = recorded.find(r => r.element === groupOf(container, 'B'))!;
      // Back to an earlier series before B's fade ends, then clear mid-fade.
      hover(1);
      expect(firstB.cancel).toHaveBeenCalledTimes(1);
      expect(fadesOf(container, 'B').at(-1)).toEqual([PRESENTED, '1']);
      expect(fadesOf(container, 'A').at(-1)).toEqual(['1', DIMMED]);
      hover(0);
      expect(fadesOf(container, 'A').at(-1)).toEqual([PRESENTED, '1']);
      expect(fadesOf(container, 'B').at(-1)).toEqual([PRESENTED, DIMMED]);
      clear();
      expect(fadesOf(container, 'B').at(-1)).toEqual([PRESENTED, '1']);
      expect(fadesOf(container, 'C').at(-1)).toEqual([PRESENTED, '1']);
      for (const r of recorded.slice(0, -2)) {
        expect(
          r.cancel.mock.calls.length + (r.done ? 1 : 0),
        ).toBeLessThanOrEqual(1);
      }
      expect(recorded.filter(r => running(r.element).length > 1)).toEqual([]);
    });

    it('adds no fade under a zero transition, as Reduce Motion gives, and still stops a running one', () => {
      const {container, hover, clear} = setup();
      hover(0);
      const firstB = recorded.find(r => r.element === groupOf(container, 'B'))!;
      duration = '0s';
      recorded = recorded.filter(r => r === firstB);
      hover(2);
      clear();
      expect(firstB.cancel).toHaveBeenCalledTimes(1);
      expect(recorded).toEqual([firstB]);
    });
  });
});

describe('the series highlight store', () => {
  it('starts each kind once, newest last, ignores a repeat on the same item, and retires sources whose item left', () => {
    const store = createSeriesHighlightStore();
    const notified: string[][] = [];
    store.subscribe(() =>
      notified.push(store.getSources().map(s => `${s.kind}:${s.item}`)),
    );
    store.start('hover', 'a');
    store.start('hover', 'a');
    store.start('focus', 'b');
    store.start('hover', 'c');
    store.retain(new Set(['a', 'b']));
    store.retain(new Set(['a', 'b', 'c']));
    store.end('focus');
    store.start('hover', 'a');
    store.retain(null);
    store.endAll();
    expect(notified).toEqual([
      ['hover:a'],
      ['hover:a', 'focus:b'],
      ['focus:b', 'hover:c'],
      ['focus:b'],
      [],
      ['hover:a'],
      [],
    ]);
  });

  it('moves a hover from one item to the next with no moment of no target between', () => {
    const store = createSeriesHighlightStore();
    const items = [
      {key: 'a', series: ['0:a']},
      {key: 'b', series: ['1:b']},
    ];
    const targets: (string[] | null)[] = [];
    store.subscribe(() => {
      const target = resolveHighlightTarget(store.getSources(), items);
      targets.push(target ? [...target] : null);
    });
    store.start('hover', 'a');
    store.start('hover', 'b');
    store.end('hover');
    expect(targets).toEqual([['0:a'], ['1:b'], null]);
  });
});

describe('Chart series highlight over generated series lists and input sequences', () => {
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
  const pick = <T,>(rnd: () => number, values: readonly T[]): T =>
    values[Math.floor(rnd() * values.length)];

  type Role = 'primary' | 'overlay' | 'linked' | 'free';
  interface Spec {
    name: string;
    role: Role;
    type: string;
    label: string;
    color: string;
    owner?: string;
  }
  const PRIMARY_TYPES = ['line', 'bar', 'dot', 'area', 'dotGLInteractive'];
  // Label text a caller may pass: control and delimiter characters, quotes,
  // right-to-left text, combining marks, emoji and a lone surrogate.
  const LABEL_TEXT = [
    '',
    '\u0000',
    '\u0001',
    '|',
    ',',
    '"',
    '\\',
    '[',
    ' ',
    '\u200f',
    'שלום',
    'e\u0301',
    '👩🏽‍💻',
    '\ud83d',
  ];
  const OVERLAY_TYPES = ['dotGL', 'streamGL'];

  /** A random chart: SVG and overlay series, free and linked utility marks. */
  function randomSpecs(rnd: () => number): Spec[] {
    const specs: Spec[] = [];
    const primaries = 2 + Math.floor(rnd() * 5);
    for (let i = 0; i < primaries; i++) {
      const overlay = rnd() < 0.2;
      const role: Role = overlay ? 'overlay' : 'primary';
      // About one series in five repeats an earlier one's look (and so its
      // kind of surface), so one legend item targets several series.
      const previous = specs.filter(spec => spec.role === role);
      const twin =
        previous.length > 0 && rnd() < 0.2 ? pick(rnd, previous) : undefined;
      const type =
        twin?.type ?? pick(rnd, overlay ? OVERLAY_TYPES : PRIMARY_TYPES);
      specs.push({
        name: `p${i}`,
        role,
        type,
        label:
          twin?.label ??
          `${pick(rnd, LABEL_TEXT)}P${i}${pick(rnd, LABEL_TEXT)}`,
        color:
          twin?.color ?? `#${(0x100000 + i * 0x2b3c1).toString(16).slice(-6)}`,
      });
    }
    const insert = (spec: Spec) =>
      specs.splice(Math.floor(rnd() * (specs.length + 1)), 0, spec);
    const frees = Math.floor(rnd() * 4);
    for (let i = 0; i < frees; i++) {
      insert({
        name: `f${i}`,
        role: 'free',
        type: pick(rnd, ['referenceLine', 'trendLine']),
        label: `F${i}`,
        color: '#000000',
      });
    }
    const lines = specs.filter(s => s.role === 'primary' && s.type === 'line');
    const linked = lines.length > 0 ? Math.floor(rnd() * 3) : 0;
    for (let i = 0; i < linked; i++) {
      insert({
        name: `l${i}`,
        role: 'linked',
        type: 'band',
        label: `L${i}`,
        color: '#000000',
        owner: pick(rnd, lines).name,
      });
    }
    return specs;
  }

  function buildSeries(specs: readonly Spec[]): SeriesDef[] {
    const defs = new Map<string, SeriesDef>();
    for (const spec of specs) {
      if (
        spec.role === 'primary' ||
        spec.role === 'overlay' ||
        spec.role === 'free'
      ) {
        defs.set(spec.name, probeSeries(spec.name, spec));
      }
    }
    return specs.map(spec =>
      spec.role === 'linked'
        ? tagged(
            band({
              series: follow(defs.get(spec.owner!)!),
              upper: 'hi',
              lower: 'lo',
            }),
            spec.name,
          )
        : defs.get(spec.name)!,
    );
  }

  // The legend items the contract gives: one per distinct label, color and
  // key shape among primary series, in first-appearance order.
  // `look` names an item in the model; items match on the three fields
  // themselves, never on a string built from them.
  function expectedItems(specs: readonly Spec[]) {
    const items: {
      look: string;
      label: string;
      color: string;
      shape: string;
      names: string[];
    }[] = [];
    for (const spec of specs) {
      if (spec.role !== 'primary' && spec.role !== 'overlay') {
        continue;
      }
      const shape = spec.type === 'bar' ? 'square' : 'line';
      const item = items.find(
        candidate =>
          candidate.label === spec.label &&
          candidate.color === spec.color &&
          candidate.shape === shape,
      );
      if (item) {
        item.names.push(spec.name);
      } else {
        items.push({
          look: `item ${items.length}`,
          label: spec.label,
          color: spec.color,
          shape,
          names: [spec.name],
        });
      }
    }
    return items;
  }

  /**
   * Checks one paint order against the contract's statements, not against
   * the ordering code: the order is a permutation of the base; with no target
   * it is the base; each SVG target series paints above every other SVG data
   * series; target series keep their base order, and so do the other data
   * series; a free utility mark that painted above a target series still
   * does.
   */
  function checkOrder(
    specs: readonly Spec[],
    order: readonly string[],
    target: ReadonlySet<string> | null,
    where: string,
  ) {
    const base = specs.map(s => s.name);
    expect([...order].sort(), where).toEqual([...base].sort());
    const at = (name: string) => order.indexOf(name);
    if (!target) {
      expect(order, where).toEqual(base);
      return;
    }
    const svgTargets = specs.filter(
      s => s.role === 'primary' && target.has(s.name),
    );
    const svgOthers = specs.filter(
      s => s.role === 'primary' && !target.has(s.name),
    );
    for (const t of svgTargets) {
      for (const o of svgOthers) {
        expect(
          at(t.name) > at(o.name),
          `${where}: ${t.name} above ${o.name}`,
        ).toBe(true);
      }
    }
    const inBaseOrder = (names: string[]) =>
      expect(names.map(at), where).toEqual(
        [...names.map(at)].sort((a, b) => a - b),
      );
    inBaseOrder(svgTargets.map(s => s.name));
    inBaseOrder(svgOthers.map(s => s.name));
    for (const t of svgTargets) {
      for (const f of specs.filter(s => s.role === 'free')) {
        if (base.indexOf(f.name) > base.indexOf(t.name)) {
          expect(
            at(f.name) > at(t.name),
            `${where}: ${f.name} stays above ${t.name}`,
          ).toBe(true);
        }
      }
    }
  }

  /** A linked mark takes its owner's emphasis; free marks never dim. */
  function checkDimmed(
    specs: readonly Spec[],
    dimmed: readonly string[],
    target: ReadonlySet<string> | null,
    where: string,
  ) {
    const expectedDimmed = target
      ? specs
          .filter(s =>
            s.role === 'linked'
              ? !target.has(s.owner!)
              : s.role !== 'free' && !target.has(s.name),
          )
          .map(s => s.name)
          .sort()
      : [];
    expect([...dimmed].sort(), where).toEqual(expectedDimmed);
  }

  it('orders and targets 5,000 seeded series lists, input and membership sequences as the contract states', () => {
    let multiTargets = 0;
    let liftedChecks = 0;
    let handOffs = 0;
    let retiredOnRemoval = 0;
    let returnsAfterRetire = 0;
    for (let seed = 1; seed <= 5000; seed++) {
      const rnd = seededRandom(seed);
      const specs = randomSpecs(rnd);
      const items = expectedItems(specs);
      const uidOf = (name: string) =>
        `${specs.findIndex(spec => spec.name === name)}:${name}`;
      const store = createSeriesHighlightStore();
      // Which items the legend shows now; a removed item takes its series
      // out of the layer too.
      const shown = new Set(items.map((_, i) => i));
      let applies = true;
      const retired = new Set<string>();
      let model: {kind: string; look: string}[] = [];
      let lastTarget: string | null = null;
      const steps = 1 + Math.floor(rnd() * 14);
      for (let s = 0; s < steps; s++) {
        const roll = rnd();
        const kind = rnd() < 0.5 ? 'hover' : 'focus';
        const visible = [...shown].sort((a, b) => a - b);
        const shownItems = () =>
          applies && shown.size >= 2
            ? [...shown]
                .sort((a, b) => a - b)
                .map(i => ({
                  key: items[i].look,
                  series: items[i].names.map(uidOf),
                }))
            : null;
        let op: string;
        if (roll < 0.5 && shownItems()) {
          op = 'start';
          const item = items[pick(rnd, visible)].look;
          store.start(kind, item);
          const current = model.find(m => m.kind === kind);
          if (current?.look !== item) {
            model = [...model.filter(m => m.kind !== kind), {kind, look: item}];
          }
        } else if (roll < 0.65) {
          op = 'end';
          store.end(kind);
          model = model.filter(m => m.kind !== kind);
        } else if (roll < 0.7) {
          op = 'endAll';
          store.endAll();
          model = [];
        } else if (roll < 0.82 && shown.size > 1) {
          op = 'remove';
          // Mostly an item a source targets: the removal under test.
          const targeted = visible.filter(i =>
            model.some(m => m.look === items[i].look),
          );
          const removed =
            targeted.length > 0 && rnd() < 0.7
              ? pick(rnd, targeted)
              : pick(rnd, visible);
          shown.delete(removed);
          if (model.some(m => m.look === items[removed].look)) {
            retiredOnRemoval++;
            retired.add(items[removed].look);
          }
        } else if (roll < 0.94 && shown.size < items.length) {
          op = 're-add';
          const hidden = items.map((_, i) => i).filter(i => !shown.has(i));
          const comeback = hidden.filter(i => retired.has(items[i].look));
          const back =
            comeback.length > 0 && rnd() < 0.7
              ? pick(rnd, comeback)
              : pick(rnd, hidden);
          shown.add(back);
          // The sources check below proves the retired source stays ended.
          if (retired.delete(items[back].look)) {
            returnsAfterRetire++;
          }
        } else {
          op = 'toggle applicability';
          applies = !applies;
        }
        // The commit that changed the items retires every source whose item
        // left; with no items, every source.
        const current = shownItems();
        store.retain(current ? new Set(current.map(item => item.key)) : null);
        model = current
          ? model.filter(m => current.some(item => item.key === m.look))
          : [];
        const winner = model.at(-1);
        const expected = winner
          ? new Set(items.find(item => item.look === winner.look)!.names)
          : null;
        const where = `seed ${seed} step ${s} ${op}`;
        expect(
          store.getSources().map(source => `${source.kind}:${source.item}`),
          `${where} sources`,
        ).toEqual(model.map(m => `${m.kind}:${m.look}`));
        const resolved = current
          ? resolveHighlightTarget(store.getSources(), current)
          : null;
        expect(
          resolved && [...resolved].map(uid => uid.split(':')[1]).sort(),
          where,
        ).toEqual(expected && [...expected].sort());
        const shownNames = new Set([...shown].flatMap(i => items[i].names));
        const layer = specs.filter(
          spec =>
            (spec.role !== 'primary' && spec.role !== 'overlay') ||
            shownNames.has(spec.name),
        );
        const order = seriesPaintOrder(
          layer.map(spec => ({uid: uidOf(spec.name), role: spec.role})),
          resolved,
        ).map(uid => uid.split(':')[1]);
        checkOrder(layer, order, expected, where);
        if (expected && expected.size > 1) {
          multiTargets++;
        }
        const key = expected ? [...expected].join() : null;
        if (key && lastTarget && key !== lastTarget) {
          handOffs++;
        }
        lastTarget = key;
        if (expected) {
          const lowest = Math.min(
            ...layer.flatMap((spec, i) =>
              spec.role === 'primary' && expected.has(spec.name) ? [i] : [],
            ),
          );
          liftedChecks += layer.filter(
            (spec, i) => spec.role === 'free' && i > lowest,
          ).length;
        }
      }
    }
    expect(multiTargets).toBeGreaterThan(500);
    expect(handOffs).toBeGreaterThan(1000);
    expect(liftedChecks).toBeGreaterThan(1000);
    expect(retiredOnRemoval).toBeGreaterThan(500);
    expect(returnsAfterRetire).toBeGreaterThan(300);
  });

  it('paints every step of 20 seeded charts, input and membership sequences as the contract states', () => {
    let multiTargets = 0;
    let liftedChecks = 0;
    let handOffs = 0;
    let freshChecks = 0;
    let retiredOnRemoval = 0;
    let returnsAfterRetire = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const rnd = seededRandom(seed);
      const specs = randomSpecs(rnd);
      const items = expectedItems(specs);
      const shown = new Set(items.map((_, i) => i));
      let callerItems = false;
      const retired = new Set<string>();
      // The specs the chart draws now: shown items' series, every free mark,
      // and the bands whose owner is drawn.
      const drawn = () => {
        const names = new Set([...shown].flatMap(i => items[i].names));
        return specs.filter(spec =>
          spec.role === 'primary' || spec.role === 'overlay'
            ? names.has(spec.name)
            : spec.role === 'free' || names.has(spec.owner!),
        );
      };
      const legend = () =>
        callerItems
          ? {
              items: [...shown].map(i => ({
                label: items[i].look,
                color: '#000000',
              })),
            }
          : true;
      const {container, probe, rerender, unmount} = renderHighlight(
        buildSeries(specs),
      );
      // An independent model of the sources: each kind holds one item, a new
      // item makes its kind the newest, the newest active source decides,
      // and a source whose item leaves the legend ends for good.
      let model: {kind: string; look: string}[] = [];
      const steps = 4 + Math.floor(rnd() * 10);
      let lastTarget: string | null = null;
      for (let s = 0; s < steps; s++) {
        const roll = rnd();
        const visible = [...shown].sort((a, b) => a - b);
        const applies = !callerItems && shown.size >= 2;
        let op: string;
        const store = probe.current!.store;
        if (roll < 0.5 && applies) {
          const kind = rnd() < 0.5 ? 'hover' : 'focus';
          const look = items[pick(rnd, visible)].look;
          op = `start ${kind} ${look}`;
          // The production key of the item that holds this look's first
          // series, read from the chart, not built here.
          const layer = drawn();
          const firstName = items.find(item => item.look === look)!.names[0];
          const uid = `${layer.findIndex(spec => spec.name === firstName)}:${firstName}`;
          const key = probe.current!.items!.find(item =>
            item.series.includes(uid),
          )!.key;
          act(() => store.start(kind, key));
          const current = model.find(m => m.kind === kind);
          if (current?.look !== look) {
            model = [...model.filter(m => m.kind !== kind), {kind, look}];
          }
        } else if (roll < 0.62) {
          const kind = rnd() < 0.5 ? 'hover' : 'focus';
          op = `end ${kind}`;
          act(() => store.end(kind));
          model = model.filter(m => m.kind !== kind);
        } else if (roll < 0.8 && shown.size > 1) {
          // Mostly an item a source targets: the removal under test.
          const targeted = visible.filter(i =>
            model.some(m => m.look === items[i].look),
          );
          const removed =
            targeted.length > 0 && rnd() < 0.7
              ? pick(rnd, targeted)
              : pick(rnd, visible);
          op = `remove ${items[removed].look}`;
          shown.delete(removed);
          if (model.some(m => m.look === items[removed].look)) {
            retiredOnRemoval++;
            retired.add(items[removed].look);
          }
        } else if (roll < 0.94 && shown.size < items.length) {
          const hidden = items.map((_, i) => i).filter(i => !shown.has(i));
          const comeback = hidden.filter(i => retired.has(items[i].look));
          const back =
            comeback.length > 0 && rnd() < 0.7
              ? pick(rnd, comeback)
              : pick(rnd, hidden);
          op = `re-add ${items[back].look}`;
          shown.add(back);
          if (retired.delete(items[back].look)) {
            returnsAfterRetire++;
          }
        } else {
          op = callerItems ? 'derived items' : 'caller items';
          callerItems = !callerItems;
        }
        const layer = drawn();
        rerender(
          <Chart
            data={highlightData}
            xKey="x"
            series={buildSeries(layer)}
            legend={legend()}>
            <HighlightProbe probe={probe} />
          </Chart>,
        );
        const appliesNow = !callerItems && shown.size >= 2;
        const shownLooks = new Set([...shown].map(i => items[i].look));
        model = appliesNow ? model.filter(m => shownLooks.has(m.look)) : [];
        const where = `seed ${seed} step ${s} ${op}`;
        expect(probe.current?.items != null, where).toBe(appliesNow);
        expect(
          probe.current!.store.getSources().length,
          `${where} sources`,
        ).toBe(model.length);
        const winner = model.at(-1);
        const target = winner
          ? new Set(items.find(item => item.look === winner.look)!.names)
          : null;
        const order = paintedOrder(container);
        const dimmed = dimmedProbes(container);
        checkOrder(layer, order, target, where);
        checkDimmed(layer, dimmed, target, where);
        if (target && target.size > 1) {
          multiTargets++;
        }
        if (target && lastTarget && lastTarget !== [...target].join()) {
          handOffs++;
        }
        lastTarget = target ? [...target].join() : null;
        if (target) {
          const lowest = Math.min(
            ...layer.flatMap((spec, i) =>
              spec.role === 'primary' && target.has(spec.name) ? [i] : [],
            ),
          );
          liftedChecks += layer.filter(
            (spec, i) => spec.role === 'free' && i > lowest,
          ).length;
          // The painted order is the order the base order and this target
          // give, whatever the earlier targets were (the 5,000-case check
          // above holds that order to the contract).
          const uidOf = (name: string) =>
            `${layer.findIndex(spec => spec.name === name)}:${name}`;
          expect(order, `${where} history`).toEqual(
            seriesPaintOrder(
              layer.map(spec => ({uid: uidOf(spec.name), role: spec.role})),
              new Set([...target].map(uidOf)),
            ).map(uid => uid.split(':')[1]),
          );
        }
      }
      // A fresh chart given only the final target paints the same as the
      // chart that reached it through every earlier step.
      const finalWinner = model.at(-1);
      if (finalWinner) {
        const layer = drawn();
        const order = paintedOrder(container);
        const dimmed = dimmedProbes(container);
        const fresh = renderHighlight(buildSeries(layer));
        const firstName = items.find(item => item.look === finalWinner.look)!
          .names[0];
        const uid = `${layer.findIndex(spec => spec.name === firstName)}:${firstName}`;
        act(() =>
          fresh.probe.current!.store.start(
            'hover',
            fresh.probe.current!.items!.find(item => item.series.includes(uid))!
              .key,
          ),
        );
        expect(paintedOrder(fresh.container), `seed ${seed} fresh`).toEqual(
          order,
        );
        expect(dimmedProbes(fresh.container), `seed ${seed} fresh`).toEqual(
          dimmed,
        );
        fresh.unmount();
        freshChecks++;
      }
      unmount();
    }
    // The generator must reach these partitions, not only simple cases.
    expect(freshChecks).toBeGreaterThan(3);
    expect(multiTargets).toBeGreaterThan(5);
    expect(handOffs).toBeGreaterThan(5);
    expect(liftedChecks).toBeGreaterThan(10);
    expect(retiredOnRemoval).toBeGreaterThan(3);
    expect(returnsAfterRetire).toBeGreaterThan(1);
  }, 120_000);
});

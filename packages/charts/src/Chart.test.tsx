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
import {render, screen, act, within, fireEvent} from '@testing-library/react';
import {Chart} from './Chart';
import {ChartAxis} from './ChartAxis';
import {ChartGrid} from './ChartGrid';
import {observeResize} from '@astryxdesign/core/utils';
import {useChart} from './ChartContext';
import {bar, dot, line} from './marks';
import {heatmapGL} from './marks/heatmapGL';
import {streamGL} from './marks/streamGL';
import {computeLayout} from './layout';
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

const isPlotMeasure = (element: Element) => element.tagName !== 'SPAN';

/** Reports a width to the element measuring the plot, not the spacing token. */
function reportWidth(width: number) {
  const root = observers
    .filter(o => !o.disconnected)
    .flatMap(o => o.elements)
    .filter(isPlotMeasure)
    .at(-1);
  if (!root) {
    throw new Error('Chart did not subscribe to ResizeObserver');
  }
  reportElementWidth(root, width);
}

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

describe('Chart default plot layout', () => {
  const monthly = [
    {month: 'Jan', value: 18},
    {month: 'Feb', value: 31},
    {month: 'Mar', value: 24},
    {month: 'Apr', value: 42},
  ];
  const input = {
    data: monthly,
    xKey: 'month',
    series: [bar('value')],
    height: 244,
    barEndSpacing: 16,
  };

  it('fits the automatic Y domain to the default guides, but honors an explicit domain', () => {
    const automatic = computeLayout({...input, width: 600}).yScale;
    expect(automatic.domain()).toEqual([0, 50]);
    expect(automatic.ticks(5).at(-1)).toBe(50);
    expect(automatic(50)).toBe(0);

    const explicit = computeLayout({
      ...input,
      width: 600,
      yDomain: [0, 43],
    }).yScale;
    expect(explicit.domain()).toEqual([0, 43]);
    expect(explicit(43)).toBe(0);
  });

  it('keeps the categorical bar end gaps while the space between bars responds to width', () => {
    const gaps = [336, 946].map(width => {
      const {xScale} = computeLayout({...input, width});
      if (!('bandwidth' in xScale)) {
        throw new Error('Expected a band scale');
      }
      const first = xScale('Jan')!;
      const last = xScale('Apr')!;
      const barWidth = xScale.bandwidth();
      expect(first).toBeCloseTo(16);
      expect(width - last - barWidth).toBeCloseTo(16);
      return xScale('Feb')! - first - barWidth;
    });
    expect(gaps[0]).toBeCloseTo(16);
    expect(gaps[1]).toBeGreaterThan(gaps[0]!);
  });

  it('caps the end spacing at a quarter of a very narrow plot', () => {
    const {xScale} = computeLayout({...input, width: 48, barEndSpacing: 20});
    expect(xScale.range()).toEqual([12, 36]);
  });

  it('uses the browser-resolved bar spacing and responds to token changes without a plot resize', () => {
    const ranges: number[][] = [];
    function CaptureRange() {
      const {xScale} = useChart();
      ranges.push(xScale.range());
      return null;
    }
    const {container} = render(
      <Chart data={monthly} xKey="month" series={input.series}>
        <CaptureRange />
      </Chart>,
    );
    const measure = container.querySelector('span[aria-hidden="true"]');
    if (!measure) {
      throw new Error('Expected a bar spacing measurement');
    }
    reportElementWidth(measure, 16);
    reportWidth(600);
    expect(ranges.at(-1)).toEqual([16, 512]);
    reportElementWidth(measure, 24);
    expect(ranges.at(-1)).toEqual([24, 504]);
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
  it('reserves height without drawing a plot before the container reports a width', () => {
    const {container} = render(
      <Chart data={data} xKey="month" series={[bar('revenue')]} height={300} />,
    );

    expect(container.querySelector('svg')).toBeNull();
    const placeholder = container.firstElementChild as HTMLElement;
    expect(placeholder.tagName).toBe('DIV');
    expect(placeholder.style.height).toBe('300px');
    expect(placeholder.querySelector('svg')).toBeNull();
    expect(placeholder.textContent).toBe('');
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

it('omits the bottom axis without changing the other axis, grid geometry, or bars', () => {
  const position = 'bottom';
  const other = 'left';
  function example(visible = true) {
    return (
      <Chart
        data={data}
        xKey="month"
        series={[bar('revenue')]}
        grid={<ChartGrid />}
        axes={
          <>
            {visible && <ChartAxis position={position} showTicks />}
            <ChartAxis position={other} />
          </>
        }
      />
    );
  }
  const {container, rerender} = render(example());
  reportWidth(600);
  const axis = (edge: string) =>
    container.querySelector(`g[aria-label="${edge} axis"]`);
  const plot = () => container.querySelector('g[clip-path]');
  const grid = () => plot()?.previousElementSibling;
  expect(axis(position)?.querySelector('text')).toBeInTheDocument();
  expect(axis(position)?.querySelector('line')).toBeInTheDocument();
  const otherMarkup = axis(other)?.outerHTML;
  const gridMarkup = grid()?.outerHTML;
  const plotMarkup = plot()?.outerHTML;
  expect(otherMarkup).toBeDefined();
  expect(grid()?.querySelector('line')).toBeInTheDocument();
  expect(plot()?.querySelectorAll('path')).toHaveLength(3);

  rerender(example(false));
  expect(axis(position)).toBeNull();
  expect(axis(other)?.outerHTML).toBe(otherMarkup);
  expect(grid()?.outerHTML).toBe(gridMarkup);
  expect(plot()?.outerHTML).toBe(plotMarkup);
  expect(screen.getByRole('table')).toBeInTheDocument();

  rerender(example(true));
  expect(axis(position)).toBeInTheDocument();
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

describe('Chart plot measurement', () => {
  const sideSeries = [bar('revenue', {label: 'Revenue'})];
  const plotWidth = (container: HTMLElement) =>
    container
      .querySelector('svg > g > rect[fill="transparent"]')
      ?.getAttribute('width');
  const liveObservers = () => observers.filter(o => !o.disconnected);
  const observedElement = () => {
    const elements = liveObservers()
      .flatMap(o => o.elements)
      .filter(isPlotMeasure);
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
      expect(observedElement()).toBe(root);

      reportElementWidth(root, 600);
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
    const widthOf = (element: Element) =>
      !isPlotMeasure(element) ? 16 : element === root ? 600 : 400;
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
      expect(liveObservers().flatMap(o => o.elements)).toHaveLength(2);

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

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartTooltip.test.tsx
 * @input Uses vitest, @testing-library/react, ChartTooltip, ChartProvider,
 *        ChartValueTextContext, d3-scale
 * @output Functional tests for the grouped tooltip — portal lifecycle, pointer
 *         subscription, card content/visibility, rows for series without a
 *         value key, hover dots, crosshair vs band highlight, and the custom
 *         render contract
 * @position Colocated test for ChartTooltip.tsx (issue #4295 viz coverage).
 *           Renders under a hand-built ChartProvider and value-text context
 *           so the pointer stream can be driven directly (jsdom has no SVG
 *           geometry for the real one).
 */

import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  it,
  expect,
  vi,
  type Mock,
} from 'vitest';
import {render, act, within, fireEvent} from '@testing-library/react';
import {useState} from 'react';
import {renderToString} from 'react-dom/server';
import {scaleLinear, scaleBand, type ScaleBand} from 'd3-scale';
import {timeBarTint} from './timeBars';
import {
  InternationalizationProvider,
  MediaTheme,
  Theme,
  defineTheme,
  useLocale,
  useTranslator,
} from '@astryxdesign/core';
import {ChartTooltip} from './ChartTooltip';
import {Chart} from './Chart';
import {useCalendarSystem} from '@astryxdesign/core/internal/calendar-system';
import {
  ChartProvider,
  ChartThemeCornerContext,
  ChartValueTextContext,
} from './ChartContext';
import {bar, cornerRadius} from './marks/bar';
import {heatmapGL} from './marks/heatmapGL';
import {line} from './marks/line';
import {referenceLine} from './marks/referenceLine';
import {streamGL} from './marks/streamGL';
import type {
  ChartContext,
  ChartPointerEvent,
  ResolvedPoint,
  SeriesDef,
} from './types';

const DATA = [
  {month: 'Jan', sales: 3, profit: 1},
  {month: 'Feb', sales: 7, profit: 2},
  {month: 'Mar', sales: 5, profit: 4},
];

const OUTER_THEME = defineTheme({
  name: 'chart-tooltip-outer-test',
  tokens: {'--color-accent': '#112233'},
});
const INNER_THEME = defineTheme({
  name: 'chart-tooltip-inner-test',
  tokens: {'--color-accent': '#445566'},
});

const SALES_POINTS: ResolvedPoint[] = [
  {px: 50, py: 120, py0: 200, dataIndex: 0},
  {px: 250, py: 40, py0: 200, dataIndex: 1},
  {px: 450, py: 80, py0: 200, dataIndex: 2},
];

/** Minimal post-layout series def, annotated the way computeLayout would. */
function makeSeries(overrides: Partial<SeriesDef> = {}): SeriesDef {
  return {
    type: 'line',
    key: 'sales',
    dataKeys: ['sales'],
    label: 'Sales',
    color: '#ff0000',
    layout: {},
    resolve: () => [],
    render: () => null,
    _uid: '0:sales',
    ...overrides,
  } as SeriesDef;
}

interface Harness {
  ctx: ChartContext;
  handlers: Set<(e: ChartPointerEvent) => void>;
  dispatch: (e: ChartPointerEvent) => void;
}

/**
 * Provides what Chart provides to its tooltip: the chart context and the
 * value-text context that Chart resolves from the nearest provider.
 */
function ChartHarness({
  ctx,
  children,
}: {
  ctx: ChartContext;
  children: React.ReactNode;
}) {
  const t = useTranslator();
  const locale = useLocale();
  const calendar = useCalendarSystem(undefined, 'Chart');
  return (
    <ChartProvider value={ctx}>
      <ChartValueTextContext.Provider
        value={{noDataText: t('@astryx.chart.noData'), locale, calendar}}>
        {children}
      </ChartValueTextContext.Provider>
    </ChartProvider>
  );
}

function makeHarness(overrides: Partial<ChartContext> = {}): Harness {
  const handlers = new Set<(e: ChartPointerEvent) => void>();
  const ctx: ChartContext = {
    width: 500,
    height: 200,
    margin: {top: 24, right: 24, bottom: 32, left: 48},
    data: DATA,
    xKey: 'month',
    xScale: scaleBand<string>()
      .domain(['Jan', 'Feb', 'Mar'])
      .range([0, 500])
      .padding(0.2),
    yScale: scaleLinear().domain([0, 10]).range([200, 0]),
    resolved: new Map([['0:sales', SALES_POINTS]]),
    onPointer: handler => {
      handlers.add(handler);
      return () => {
        handlers.delete(handler);
      };
    },
    svgRef: {current: null},
    ...overrides,
  };
  const dispatch = (e: ChartPointerEvent) => {
    act(() => {
      for (const h of handlers) {
        h(e);
      }
    });
  };
  return {ctx, handlers, dispatch};
}

function renderTooltip(
  harness: Harness,
  props: React.ComponentProps<typeof ChartTooltip> = {},
) {
  return render(
    <ChartHarness ctx={harness.ctx}>
      <svg ref={harness.ctx.svgRef}>
        <g>
          <ChartTooltip series={[makeSeries()]} {...props} />
        </g>
      </svg>
    </ChartHarness>,
  );
}

const hoverAt = (index: number): ChartPointerEvent => ({
  x: SALES_POINTS[index].px,
  y: 100,
  nearest: {...SALES_POINTS[index], seriesKey: 'sales'},
  active: false,
});

const staleHover: ChartPointerEvent = {
  x: 0,
  y: 0,
  nearest: {
    px: 50,
    py: 120,
    py0: 200,
    dataIndex: 99,
    seriesKey: 'sales',
  },
  active: false,
};

const pointerLeave: ChartPointerEvent = {
  x: -1,
  y: -1,
  nearest: null,
  active: false,
};

const card = () => document.querySelector('[role="tooltip"]') as HTMLElement;
const layerHost = () => card().parentElement as HTMLElement;

describe('ChartTooltip card', () => {
  it('portals the fixed Layer host to the nearest chart HTML container', () => {
    const harness = makeHarness();
    const {container} = renderTooltip(harness);
    const svg = container.querySelector('svg');

    expect(card()).not.toBeNull();
    expect(layerHost()).toHaveAttribute('popover', 'manual');
    expect(layerHost().parentElement).toBe(svg?.parentElement);
    // The card keeps local CSS inheritance without becoming invalid SVG.
    expect(svg?.contains(card())).toBe(false);
    expect(card().textContent).toBe('');
  });

  it('keeps the Layer host inside nested Theme and MediaTheme scopes', () => {
    const harness = makeHarness();
    const {container} = render(
      <Theme theme={OUTER_THEME}>
        <Theme theme={INNER_THEME}>
          <MediaTheme mode="dark">
            <ChartHarness ctx={harness.ctx}>
              <svg ref={harness.ctx.svgRef}>
                <g>
                  <ChartTooltip series={[makeSeries()]} />
                </g>
              </svg>
            </ChartHarness>
          </MediaTheme>
        </Theme>
      </Theme>,
    );

    const innerTheme = container.querySelector(
      '[data-astryx-theme="chart-tooltip-inner-test"]',
    );
    const mediaTheme = container.querySelector('[data-astryx-media="dark"]');
    expect(innerTheme).not.toBeNull();
    expect(mediaTheme).not.toBeNull();
    expect(innerTheme?.contains(layerHost())).toBe(true);
    expect(mediaTheme?.contains(layerHost())).toBe(true);
  });

  it('shows the hovered x value and the bare value for a single series', () => {
    const harness = makeHarness();
    renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    expect(card().textContent).toContain('Feb');
    expect(card().textContent).toContain('7');
  });

  it('lists a labeled row per series for multi-series charts', () => {
    const profitPoints = SALES_POINTS.map(p => ({...p, py: p.py + 30}));
    const harness = makeHarness({
      resolved: new Map([
        ['0:sales', SALES_POINTS],
        ['1:profit', profitPoints],
      ]),
    });
    const series = [
      makeSeries(),
      makeSeries({
        key: 'profit',
        dataKeys: ['profit'],
        label: 'Profit',
        _uid: '1:profit',
      }),
    ];
    renderTooltip(harness, {series});
    harness.dispatch(hoverAt(1));
    expect(card().textContent).toContain('Sales');
    expect(card().textContent).toContain('7');
    expect(card().textContent).toContain('Profit');
    expect(card().textContent).toContain('2');
  });

  it('reveals the card on hover and hides it again when the pointer leaves', () => {
    const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const hideSpy = vi.spyOn(HTMLElement.prototype, 'hidePopover');
    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const harness = makeHarness({svgRef: {current: svgEl}});

    try {
      renderTooltip(harness);
      harness.dispatch(hoverAt(0));
      expect(showSpy).toHaveBeenCalledOnce();

      harness.dispatch(pointerLeave);
      expect(hideSpy).toHaveBeenCalledOnce();
    } finally {
      showSpy.mockRestore();
      hideSpy.mockRestore();
    }
  });

  it('keeps the Layer open while moving between valid data points', () => {
    const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const hideSpy = vi.spyOn(HTMLElement.prototype, 'hidePopover');
    const harness = makeHarness();

    try {
      renderTooltip(harness);
      harness.dispatch(hoverAt(0));
      const openHost = layerHost();
      expect(card().textContent).toContain('Jan');

      harness.dispatch(hoverAt(1));

      expect(layerHost()).toBe(openHost);
      expect(card().textContent).toContain('Feb');
      expect(showSpy).toHaveBeenCalledOnce();
      expect(hideSpy).not.toHaveBeenCalled();

      harness.dispatch(pointerLeave);
      expect(hideSpy).toHaveBeenCalledOnce();

      harness.dispatch(hoverAt(2));
      expect(layerHost()).toBe(openHost);
      expect(card().textContent).toContain('Mar');
      expect(showSpy).toHaveBeenCalledTimes(2);
    } finally {
      showSpy.mockRestore();
      hideSpy.mockRestore();
    }
  });

  it('measures native Popover geometry after revealing the first card', () => {
    const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('popover') && this.style.display !== 'none'
          ? 120
          : 0;
      });
    const heightSpy = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('popover') && this.style.display !== 'none'
          ? 40
          : 0;
      });
    const harness = makeHarness();

    try {
      renderTooltip(harness, {placement: 'left'});
      harness.dispatch(hoverAt(1));

      expect(showSpy).toHaveBeenCalledOnce();
      // svgLeft(0) + marginLeft(48) + px(250) - width(120) - gap(8)
      expect(layerHost().style.left).toBe('170px');
    } finally {
      showSpy.mockRestore();
      widthSpy.mockRestore();
      heightSpy.mockRestore();
    }
  });

  it('keeps the non-Popover fallback hidden until hover', async () => {
    const showDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'showPopover',
    );
    const hideDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'hidePopover',
    );
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      configurable: true,
      value: undefined,
      writable: true,
    });
    Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
      configurable: true,
      value: undefined,
      writable: true,
    });
    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const harness = makeHarness({svgRef: {current: svgEl}});

    try {
      renderTooltip(harness);
      expect(layerHost().style.display).toBe('none');

      harness.dispatch(hoverAt(0));
      const openHost = layerHost();
      expect(openHost.style.display).not.toBe('none');
      expect(card().textContent).toContain('Jan');

      const priorStyles: Array<string | null> = [];
      const observer = new MutationObserver(records => {
        for (const record of records) {
          priorStyles.push(record.oldValue);
        }
      });
      observer.observe(openHost, {
        attributeFilter: ['style'],
        attributeOldValue: true,
        attributes: true,
      });

      harness.dispatch(hoverAt(1));
      await Promise.resolve();
      observer.disconnect();
      expect(layerHost()).toBe(openHost);
      expect(card().textContent).toContain('Feb');
      expect(openHost.style.display).not.toBe('none');
      expect(priorStyles.some(style => style?.includes('display: none'))).toBe(
        false,
      );

      harness.dispatch(pointerLeave);
      expect(openHost.style.display).toBe('none');
    } finally {
      if (showDescriptor) {
        Object.defineProperty(
          HTMLElement.prototype,
          'showPopover',
          showDescriptor,
        );
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
      }
      if (hideDescriptor) {
        Object.defineProperty(
          HTMLElement.prototype,
          'hidePopover',
          hideDescriptor,
        );
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, 'hidePopover');
      }
    }
  });

  it('pins the card beside the hovered point for placement="right"', () => {
    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const harness = makeHarness({svgRef: {current: svgEl}});
    renderTooltip(harness, {placement: 'right'});
    harness.dispatch(hoverAt(1));
    // jsdom rects are zero, so left = svgLeft(0) + margin.left(48) + px(250)
    // + the 8px gap.
    expect(layerHost().style.left).toBe('306px');
  });

  describe('grouped auto placement at the right viewport edge', () => {
    // hoverAt(1) puts the hovered x at svgLeft(0) + margin.left(48) +
    // px(250) = 298, so a card on the right starts at 306.
    function placeAt(
      innerWidth: number,
      cardWidth: number,
      placement?: React.ComponentProps<typeof ChartTooltip>['placement'],
    ) {
      vi.stubGlobal('innerWidth', innerWidth);
      const widthSpy = vi
        .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return this.hasAttribute('popover') ? cardWidth : 0;
        });
      const heightSpy = vi
        .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return this.hasAttribute('popover') ? 40 : 0;
        });
      try {
        const harness = makeHarness();
        renderTooltip(harness, placement ? {placement} : {});
        harness.dispatch(hoverAt(1));
        return layerHost().style.left;
      } finally {
        widthSpy.mockRestore();
        heightSpy.mockRestore();
        vi.unstubAllGlobals();
      }
    }

    it('flips left when the card would end inside the 8 px viewport margin', () => {
      // 306 + 120 ends 4 px from the edge; on the left: 298 - 120 - 8.
      expect(placeAt(306 + 120 + 4, 120)).toBe('170px');
    });

    it('keeps the card on the right when it ends exactly at the margin', () => {
      expect(placeAt(306 + 120 + 8, 120)).toBe('306px');
    });

    it('holds a flipped card at the margin when the left side lacks room too', () => {
      // Neither side fits a 290 px card: the left would start at 0.
      expect(298 - 290 - 8).toBeLessThan(8);
      expect(placeAt(600, 290)).toBe('8px');
    });

    it('starts a card wider than the viewport less both margins at the margin', () => {
      expect(placeAt(120 + 8 + 8 - 6, 120)).toBe('8px');
    });

    it('clamps an explicit right side at the margin, into its gap', () => {
      // 430 - 120 - 8: the clamp moves it 4 px into its gap.
      expect(placeAt(306 + 120 + 4, 120, 'right')).toBe('302px');
    });
  });

  it('does not open the card when the hovered index no longer exists in data', () => {
    const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const hideSpy = vi.spyOn(HTMLElement.prototype, 'hidePopover');
    const harness = makeHarness();

    try {
      renderTooltip(harness);
      harness.dispatch(staleHover);
      expect(card().textContent).toBe('');
      expect(showSpy).not.toHaveBeenCalled();
      expect(hideSpy).not.toHaveBeenCalled();
    } finally {
      showSpy.mockRestore();
      hideSpy.mockRestore();
    }
  });

  it('closes an open card for a stale index and reopens for later valid data', () => {
    const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const hideSpy = vi.spyOn(HTMLElement.prototype, 'hidePopover');
    const harness = makeHarness();

    try {
      renderTooltip(harness);
      harness.dispatch(hoverAt(0));
      expect(card().textContent).toContain('Jan');

      harness.dispatch(staleHover);
      expect(card().textContent).toBe('');
      expect(hideSpy).toHaveBeenCalledOnce();

      harness.dispatch(hoverAt(1));
      expect(card().textContent).toContain('Feb');
      expect(showSpy).toHaveBeenCalledTimes(2);
    } finally {
      showSpy.mockRestore();
      hideSpy.mockRestore();
    }
  });
});

/**
 * The value a style rule that matches `el` declares for `property`. jsdom's
 * computed style drops a `var()` from border shorthands, so the card's
 * declarations are read from its rules.
 */
function declared(el: Element, property: string): string {
  let value = '';
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      if (rule instanceof CSSStyleRule && el.matches(rule.selectorText)) {
        value = rule.style.getPropertyValue(property) || value;
      }
    }
  }
  return value;
}

describe('ChartTooltip card style', () => {
  const twoSeries = () => {
    const profit = makeSeries({
      key: 'profit',
      dataKeys: ['profit'],
      label: 'Profit',
      _uid: '1:profit',
    });
    const harness = makeHarness({
      resolved: new Map([
        ['0:sales', SALES_POINTS],
        ['1:profit', SALES_POINTS.map(p => ({...p, py: p.py + 30}))],
      ]),
    });
    renderTooltip(harness, {series: [makeSeries(), profit]});
    harness.dispatch(hoverAt(1));
  };

  function expectCardSurface(host: HTMLElement) {
    const expected: Record<string, string> = {
      'background-color': 'var(--color-background-surface)',
      'border-width': '1px',
      'border-style': 'solid',
      'border-color': 'var(--color-border)',
      'border-radius': 'var(--radius-container)',
      'box-shadow': 'var(--shadow-med)',
      // StyleX writes the block padding as physical top and bottom.
      'padding-top': 'var(--spacing-3)',
      'padding-bottom': 'var(--spacing-3)',
      'padding-inline-start': 'var(--spacing-3)',
      'padding-inline-end': 'var(--spacing-3)',
    };
    for (const [property, value] of Object.entries(expected)) {
      expect(declared(host, property), property).toBe(value);
    }
  }

  it('paints the surface card with an edge and pads it evenly', () => {
    twoSeries();
    expectCardSurface(layerHost());
  });

  it('keeps the card paint and padding around a custom render', () => {
    const harness = makeHarness();
    renderTooltip(harness, {render: () => <span>custom body</span>});
    harness.dispatch(hoverAt(1));
    expectCardSurface(layerHost());
  });

  it('puts the second spacing step between the title and the rows and between rows', () => {
    twoSeries();
    const title = within(card()).getByText('Feb');
    const content = title.parentElement as HTMLElement;
    const rows = content.children[1] as HTMLElement;
    expect(getComputedStyle(content).rowGap).toBe('var(--spacing-2)');
    expect(rows.children).toHaveLength(2);
    expect(getComputedStyle(rows).rowGap).toBe('var(--spacing-2)');
    expect(getComputedStyle(rows.children[0]).columnGap).toBe(
      'var(--spacing-2)',
    );
  });

  it('sets the title, label and value type of labelled rows', () => {
    twoSeries();
    const title = getComputedStyle(within(card()).getByText('Feb'));
    expect(title.fontSize).toBe('var(--text-body-size)');
    expect(title.lineHeight).toBe('var(--text-body-leading)');
    expect(title.fontWeight).toBe('var(--font-weight-semibold)');
    expect(title.color).toBe('var(--color-text-primary)');

    const label = getComputedStyle(within(card()).getByText('Sales'));
    expect(label.fontSize).toBe('var(--text-supporting-size)');
    expect(label.fontWeight).toBe('var(--text-supporting-weight)');
    expect(label.lineHeight).toBe('var(--text-supporting-leading)');
    expect(label.color).toBe('var(--color-text-secondary)');

    const value = getComputedStyle(within(card()).getByText('7'));
    expect(value.fontSize).toBe('var(--text-supporting-size)');
    expect(value.lineHeight).toBe('var(--text-supporting-leading)');
    expect(value.fontWeight).toBe('var(--font-weight-semibold)');
    expect(value.color).toBe('var(--color-text-secondary)');
  });

  it('draws the lone value of a one-series card at the regular supporting weight', () => {
    const harness = makeHarness();
    renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    const value = getComputedStyle(within(card()).getByText('7'));
    expect(value.fontSize).toBe('var(--text-supporting-size)');
    expect(value.fontWeight).toBe('var(--text-supporting-weight)');
    expect(value.color).toBe('var(--color-text-secondary)');
  });
});

describe('ChartTooltip series without a value key', () => {
  const heatmap = () =>
    heatmapGL({
      xKey: 'month',
      yKey: 'month',
      valueKey: 'profit',
      colorRange: ['#ffffff', '#000000'],
    });
  const stream = () => streamGL({color: '#00ff00'});
  const salesBar = () => bar('sales', {label: 'Sales', color: '#ff0000'});
  const salesLine = () => line('sales', {label: 'Sales', color: '#ff0000'});

  function renderAlone(makeKeyless: () => SeriesDef, renderFn?: Mock) {
    const keyless = makeKeyless();
    keyless._uid = `0:${keyless.key}`;
    // Inject hover points directly to test row derivation; streamGL.resolve() returns [].
    const harness = makeHarness({
      resolved: new Map([[keyless._uid, SALES_POINTS]]),
    });
    renderTooltip(harness, {
      series: [keyless],
      ...(renderFn ? {render: renderFn} : {}),
    });
    harness.dispatch({
      x: SALES_POINTS[1].px,
      y: 100,
      nearest: {...SALES_POINTS[1], seriesKey: keyless._uid},
      active: false,
    });
  }

  function renderBeside(
    makeValued: () => SeriesDef,
    makeKeyless: () => SeriesDef,
    renderFn?: Mock,
  ) {
    const valued = makeValued();
    valued._uid = '0:sales';
    const keyless = makeKeyless();
    keyless._uid = `1:${keyless.key}`;
    // Layout stores an entry for every series, keyless ones included.
    const harness = makeHarness({
      resolved: new Map([
        ['0:sales', SALES_POINTS],
        [keyless._uid, []],
      ]),
    });
    renderTooltip(harness, {
      series: [valued, keyless],
      ...(renderFn ? {render: renderFn} : {}),
    });
    harness.dispatch(hoverAt(1));
  }

  it.each([
    ['heatmapGL', heatmap],
    ['streamGL', stream],
  ])('adds no value row for a %s-only chart', (_name, makeKeyless) => {
    renderAlone(makeKeyless);
    expect(card().textContent).toBe('Feb');
    expect(card()).toHaveAccessibleName('Feb');
  });

  it.each([
    ['heatmapGL', heatmap],
    ['streamGL', stream],
  ])(
    'passes an empty row list to a custom render for a %s-only chart',
    (_name, makeKeyless) => {
      const renderFn = vi.fn(() => <span>custom body</span>);
      renderAlone(makeKeyless, renderFn);
      expect(renderFn).toHaveBeenCalled();
      for (const call of renderFn.mock.calls) {
        expect(call).toEqual(['Feb', []]);
      }
    },
  );

  it.each([
    ['heatmapGL', heatmap],
    ['streamGL', stream],
  ])(
    'passes only the bar row to a custom render beside %s',
    (_name, makeKeyless) => {
      const renderFn = vi.fn(() => <span>custom body</span>);
      renderBeside(salesBar, makeKeyless, renderFn);
      expect(renderFn).toHaveBeenCalled();
      for (const call of renderFn.mock.calls) {
        expect(call).toEqual([
          'Feb',
          [
            {
              key: 'sales',
              label: 'Sales',
              color: '#ff0000',
              type: 'bar',
              value: 7,
              formattedValue: '7',
            },
          ],
        ]);
      }
    },
  );

  it.each([
    ['a bar beside heatmapGL', salesBar, heatmap],
    ['a line beside heatmapGL', salesLine, heatmap],
    ['a bar beside streamGL', salesBar, stream],
  ])(
    'labels the one remaining row for %s',
    (_name, makeValued, makeKeyless) => {
      renderBeside(makeValued, makeKeyless);
      expect(card().textContent).toBe('FebSales7');
      expect(card()).toHaveAccessibleName('Feb Sales7');
      const row = within(card()).getByText('Sales').parentElement;
      expect(row?.textContent).toBe('Sales7');
    },
  );
});

describe('ChartTooltip on a chart that holds a heatmap', () => {
  const heatmap = (valueKey = 'profit') =>
    heatmapGL({
      xKey: 'month',
      yKey: 'month',
      valueKey,
      colorRange: ['#ffffff', '#000000'],
    });
  const salesBar = () => bar('sales', {label: 'Sales', color: '#ff0000'});
  const salesLine = () => line('sales', {label: 'Sales', color: '#ff0000'});

  /** Hovers Feb on a chart of `defs` and counts the markers drawn. */
  function hoverChart(
    defs: SeriesDef[],
    overrides: Partial<ChartContext> = {},
  ) {
    const resolved = new Map<string, ResolvedPoint[]>();
    defs.forEach((def, i) => {
      def._uid = `${i}:${def.key}`;
      resolved.set(def._uid, def.dataKeys.length ? SALES_POINTS : []);
    });
    const harness = makeHarness({resolved, ...overrides});
    const {container} = renderTooltip(harness, {series: defs});
    harness.dispatch({
      x: SALES_POINTS[1].px,
      y: 100,
      nearest: {...SALES_POINTS[1], seriesKey: defs[0]._uid!},
      active: false,
    });
    return {
      crosshairs: container.querySelectorAll('line').length,
      bands: container.querySelectorAll('rect').length,
      dots: container.querySelectorAll('circle').length,
    };
  }

  const none = {crosshairs: 0, bands: 0, dots: 0};

  it('draws no marker on a chart with two heatmaps', () => {
    expect(hoverChart([heatmap('profit'), heatmap('sales')])).toEqual(none);
    expect(card().textContent).toBe('Feb');
  });

  it('draws no band beside a bar, and keeps the bar row', () => {
    expect(hoverChart([salesBar(), heatmap()])).toEqual(none);
    expect(card().textContent).toBe('FebSales7');
  });

  it('draws no crosshair and no hover dot beside a line', () => {
    expect(hoverChart([salesLine(), heatmap()])).toEqual(none);
    expect(card().textContent).toBe('FebSales7');
  });

  it('draws no marker for one heatmap on a continuous x scale', () => {
    expect(
      hoverChart([heatmap()], {
        xScale: scaleLinear().domain([0, 2]).range([0, 500]),
        data: DATA.map((d, i) => ({...d, month: i})),
      }),
    ).toEqual(none);
  });

  it('keeps the markers beside a custom series typed heatmapGL', () => {
    const custom = makeSeries({
      type: 'heatmapGL',
      key: 'custom',
      dataKeys: [],
    });
    expect(hoverChart([salesLine(), custom])).toEqual({
      crosshairs: 1,
      bands: 0,
      dots: 1,
    });
  });
});

describe('ChartTooltip default layout', () => {
  it('shows the bare value for a chart with one series', () => {
    const harness = makeHarness();
    renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    expect(card().textContent).toBe('Feb7');
    expect(card()).toHaveAccessibleName('Feb7');
  });

  it('shows the bare value for one series beside a utility mark', () => {
    const salesBar = bar('sales', {label: 'Sales', color: '#ff0000'});
    salesBar._uid = '0:sales';
    const target = referenceLine({y: 5, label: 'Target'});
    target._uid = `1:${target.key}`;
    const harness = makeHarness({
      resolved: new Map([
        ['0:sales', SALES_POINTS],
        [target._uid, []],
      ]),
    });
    renderTooltip(harness, {series: [salesBar, target]});
    harness.dispatch(hoverAt(1));
    expect(card().textContent).toBe('Feb7');
    expect(card()).toHaveAccessibleName('Feb7');
  });

  it.each([
    [
      'sales first',
      ['sales', 'profit'],
      'FebSales7Profit2',
      'Feb Sales7 Profit2',
    ],
    [
      'profit first',
      ['profit', 'sales'],
      'FebProfit2Sales7',
      'Feb Profit2 Sales7',
    ],
  ])(
    'labels each row in series order (%s)',
    (_name, order, expectedText, expectedName) => {
      const profitPoints = SALES_POINTS.map(p => ({...p, py: p.py + 30}));
      const defs: Record<string, SeriesDef> = {
        sales: makeSeries(),
        profit: makeSeries({
          key: 'profit',
          dataKeys: ['profit'],
          label: 'Profit',
          _uid: '1:profit',
        }),
      };
      const harness = makeHarness({
        resolved: new Map([
          ['0:sales', SALES_POINTS],
          ['1:profit', profitPoints],
        ]),
      });
      renderTooltip(harness, {series: order.map(key => defs[key])});
      harness.dispatch(hoverAt(1));
      expect(card().textContent).toBe(expectedText);
      expect(card()).toHaveAccessibleName(expectedName);
    },
  );
});

describe('ChartTooltip hover indicators', () => {
  it('marks the hovered point of each series with a dot in the series color', () => {
    const harness = makeHarness();
    const {container} = renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    const dot = container.querySelector('circle')!;
    expect(dot).not.toBeNull();
    expect(dot).toHaveAttribute('cx', '250');
    expect(dot).toHaveAttribute('cy', '40');
    expect(dot).toHaveAttribute('stroke', '#ff0000');
  });

  it('skips the hover dot when the series value is missing at that index', () => {
    const gappy = SALES_POINTS.map((p, i) => (i === 1 ? {...p, py: NaN} : p));
    const harness = makeHarness({resolved: new Map([['0:sales', gappy]])});
    const {container} = renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    expect(container.querySelector('circle')).toBeNull();
  });

  it('draws a vertical crosshair through the hovered x for line charts', () => {
    const harness = makeHarness();
    const {container} = renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    const crosshair = container.querySelector('line')!;
    expect(crosshair).not.toBeNull();
    expect(crosshair.getAttribute('x1')).toBe(crosshair.getAttribute('x2'));
    expect(crosshair).toHaveAttribute('y1', '0');
    expect(crosshair).toHaveAttribute('y2', '200');
  });

  it('draws a soft band-highlight rect instead of a crosshair when the chart has bars', () => {
    const harness = makeHarness();
    const {container} = renderTooltip(harness, {
      series: [makeSeries({type: 'bar'})],
    });
    harness.dispatch(hoverAt(1));
    expect(container.querySelector('line')).toBeNull();
    const highlight = tintRect(container)!;
    expect(highlight).not.toBeNull();
    expect(Number(highlight.getAttribute('width'))).toBeGreaterThan(0);
  });

  it('reaches as far past a category band as a time-bar tint reaches past its group', () => {
    const harness = makeHarness();
    const {container} = renderTooltip(harness, {
      series: [makeSeries({type: 'bar'})],
    });
    harness.dispatch(hoverAt(1));
    const band = harness.ctx.xScale as ScaleBand<string>;
    const left = band('Feb') ?? 0;
    const expected = timeBarTint(
      left + band.bandwidth() / 2,
      band.bandwidth(),
      [],
      500,
    );
    const highlight = container.querySelector('rect')!;
    expect(Number(highlight.getAttribute('x'))).toBeCloseTo(expected.x, 9);
    expect(Number(highlight.getAttribute('width'))).toBeCloseTo(
      expected.width,
      9,
    );
  });
});

/** The drawn tint rectangle. */
function tintRect(container: ParentNode) {
  return container.querySelector('rect');
}

describe('ChartTooltip bar band paint', () => {
  const barSeries = makeSeries({type: 'bar'});

  /** The chart's theme corner once a bar series has read `innerRadius`. */
  const cornerOf = (innerRadius: number) => ({
    corner: (width: number, height: number) =>
      cornerRadius(undefined, innerRadius, width, height),
    report() {},
  });

  // The harness band scale: three categories on a 500 px plot with 0.2
  // padding, a 156.25 px step and 125 px bands from x = 31.25.
  function renderBand(
    innerRadius: number,
    overrides: Partial<ChartContext> = {},
    index = 1,
  ) {
    const harness = makeHarness(overrides);
    const {container} = render(
      <ChartHarness ctx={harness.ctx}>
        <svg ref={harness.ctx.svgRef}>
          <g>
            <ChartThemeCornerContext.Provider value={cornerOf(innerRadius)}>
              <ChartTooltip series={[barSeries]} />
            </ChartThemeCornerContext.Provider>
          </g>
        </svg>
      </ChartHarness>,
    );
    harness.dispatch(hoverAt(index));
    const band = tintRect(container)!;
    expect(band).not.toBeNull();
    const box = ['x', 'y', 'width', 'height', 'rx', 'ry'].map(name =>
      Number(band.getAttribute(name)),
    );
    return {band, box};
  }

  it('paints the hover tint token at 6%, not the text color', () => {
    const {band} = renderBand(6);
    expect(band).not.toHaveAttribute('fill');
    const style = getComputedStyle(band);
    expect(style.getPropertyValue('fill')).toBe('var(--color-tint-hover)');
    expect(style.getPropertyValue('opacity')).toBe('0.06');
    expect(style.getPropertyValue('pointer-events')).toBe('none');
  });

  it('keeps the band bounds and rounds all four corners with the theme radius', () => {
    // Feb: 187.5 − 8 to 312.5 + 8; 8 px above the plot under a 24 px margin.
    expect(renderBand(6).box).toEqual([179.5, -8, 141, 208, 6, 6]);
    expect(renderBand(4).box).toEqual([179.5, -8, 141, 208, 4, 4]);
  });

  it('draws square corners when the theme radius is 0', () => {
    expect(renderBand(0).box).toEqual([179.5, -8, 141, 208, 0, 0]);
  });

  it('clips the band at the plot sides and keeps its radius', () => {
    const edgeScale = scaleBand<string>()
      .domain(['Jan', 'Feb', 'Mar'])
      .range([0, 500])
      .padding(0);
    // Jan starts at 0, so the 8 px extension stops at the plot's left side.
    const left = renderBand(6, {xScale: edgeScale}, 0).box;
    expect(left[0]).toBe(0);
    expect(left[2]).toBeCloseTo(500 / 3 + 8, 6);
    expect(left.slice(4)).toEqual([6, 6]);
    // Mar ends at 500, so the extension stops at the plot's right side.
    const right = renderBand(6, {xScale: edgeScale}, 2).box;
    expect(right[0]).toBeCloseTo((2 * 500) / 3 - 8, 6);
    expect(right[0] + right[2]).toBeCloseTo(500, 6);
  });

  it('limits the extension above the plot by a small top margin', () => {
    const {box} = renderBand(6, {
      margin: {top: 4, right: 24, bottom: 32, left: 48},
    });
    expect(box.slice(1, 4)).toEqual([-4, 141, 204]);
  });

  it('draws the band with the theme corners in the hover update, and no other radius', () => {
    const harness = makeHarness();
    const {container} = render(
      <ChartHarness ctx={harness.ctx}>
        <svg ref={harness.ctx.svgRef}>
          <g>
            <ChartThemeCornerContext.Provider value={cornerOf(6)}>
              <ChartTooltip series={[barSeries]} />
            </ChartThemeCornerContext.Provider>
          </g>
        </svg>
      </ChartHarness>,
    );
    const radii = new Set<string | null>();
    const watcher = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          for (const rect of (node as Element).querySelectorAll?.('rect') ??
            []) {
            radii.add(rect.getAttribute('rx'));
          }
          if ((node as Element).localName === 'rect') {
            radii.add((node as Element).getAttribute('rx'));
          }
        }
        if (record.attributeName === 'rx') {
          radii.add(record.oldValue);
        }
      }
    });
    watcher.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['rx'],
      attributeOldValue: true,
    });
    harness.dispatch(hoverAt(0));
    // The band is there in the same update as the hover.
    expect(tintRect(container)).not.toBeNull();
    harness.dispatch(hoverAt(1));
    harness.dispatch(hoverAt(2));
    for (const record of watcher.takeRecords()) {
      if (record.attributeName === 'rx') {
        radii.add(record.oldValue);
      }
    }
    watcher.disconnect();
    radii.add(tintRect(container)!.getAttribute('rx'));
    radii.delete(null);
    expect([...radii]).toEqual(['6']);
  });

  it('takes the new theme corners when the theme changes under a resting hover', () => {
    // A bar series reports a new radius when its probe resizes; the band
    // follows without another pointer move.
    const harness = makeHarness();
    // Chart passes the same series array while only the theme changes.
    const series = [barSeries];
    let setRadius: (radius: number) => void = () => {};
    function Themed() {
      const [radius, set] = useState(6);
      setRadius = set;
      return (
        <ChartThemeCornerContext.Provider value={cornerOf(radius)}>
          <ChartTooltip series={series} />
        </ChartThemeCornerContext.Provider>
      );
    }
    const {container} = render(
      <ChartHarness ctx={harness.ctx}>
        <svg ref={harness.ctx.svgRef}>
          <g>
            <Themed />
          </g>
        </svg>
      </ChartHarness>,
    );
    harness.dispatch(hoverAt(1));
    expect(tintRect(container)!.getAttribute('rx')).toBe('6');
    act(() => setRadius(0));
    expect(tintRect(container)!.getAttribute('rx')).toBe('0');
    act(() => setRadius(12));
    expect(tintRect(container)!.getAttribute('rx')).toBe('12');
  });

  it('draws a square band on a chart whose bars have not read the theme', () => {
    const harness = makeHarness();
    const {container} = renderTooltip(harness, {
      series: [makeSeries({type: 'bar'})],
    });
    harness.dispatch(hoverAt(1));
    expect(tintRect(container)!.getAttribute('rx')).toBe('0');
  });

  it('caps the radius at half of a narrow band', () => {
    const narrow = scaleBand<string>()
      .domain(['Jan', 'Feb', 'Mar'])
      .range([0, 18])
      .padding(0);
    // Each band is 6 px wide. Feb (6 to 12) extends to 0 and 18: 18 px wide,
    // so a 12 px theme radius caps at 9.
    const {box} = renderBand(12, {xScale: narrow, width: 18});
    expect(box).toEqual([0, -8, 18, 208, 9, 9]);
  });
});

describe('ChartTooltip custom render', () => {
  it('replaces the card body and receives the x value plus one row per series', () => {
    const renderFn = vi.fn(() => <span>custom body</span>);
    const harness = makeHarness();
    renderTooltip(harness, {render: renderFn});
    harness.dispatch(hoverAt(1));
    expect(card().textContent).toBe('custom body');
    expect(renderFn).toHaveBeenCalledWith('Feb', [
      expect.objectContaining({key: 'sales', label: 'Sales', value: 7}),
    ]);
  });

  it('never opens the card when the custom render opts out with null', () => {
    const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const hideSpy = vi.spyOn(HTMLElement.prototype, 'hidePopover');
    const harness = makeHarness();

    try {
      renderTooltip(harness, {render: () => null});
      harness.dispatch(hoverAt(1));
      expect(card().textContent).toBe('');
      expect(showSpy).not.toHaveBeenCalled();
      expect(hideSpy).not.toHaveBeenCalled();
    } finally {
      showSpy.mockRestore();
      hideSpy.mockRestore();
    }
  });

  it('closes for custom null content and reopens for later content', () => {
    const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const hideSpy = vi.spyOn(HTMLElement.prototype, 'hidePopover');
    const harness = makeHarness();

    try {
      renderTooltip(harness, {
        render: xValue =>
          xValue === 'Feb' ? null : <span>{String(xValue)}</span>,
      });
      harness.dispatch(hoverAt(0));
      expect(card().textContent).toBe('Jan');

      harness.dispatch(hoverAt(1));
      expect(card().textContent).toBe('');
      expect(hideSpy).toHaveBeenCalledOnce();

      harness.dispatch(hoverAt(2));
      expect(card().textContent).toBe('Mar');
      expect(showSpy).toHaveBeenCalledTimes(2);
    } finally {
      showSpy.mockRestore();
      hideSpy.mockRestore();
    }
  });
});

describe('ChartTooltip server rendering', () => {
  it('omits the browser-only layer without a document', () => {
    const harness = makeHarness();
    const documentDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      'document',
    );

    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: undefined,
    });
    try {
      const markup = renderToString(
        <ChartHarness ctx={harness.ctx}>
          <svg>
            <g>
              <ChartTooltip series={[makeSeries()]} />
            </g>
          </svg>
        </ChartHarness>,
      );
      expect(markup).not.toContain('role="tooltip"');
    } finally {
      if (documentDescriptor) {
        Object.defineProperty(globalThis, 'document', documentDescriptor);
      }
    }
  });
});

describe('ChartTooltip lifecycle', () => {
  it('removes the portal and unsubscribes from the pointer stream on unmount', () => {
    const harness = makeHarness();
    const {unmount} = renderTooltip(harness);
    expect(harness.handlers.size).toBe(1);
    unmount();
    expect(card()).toBeNull();
    expect(harness.handlers.size).toBe(0);
  });
});

describe('ChartTooltip empty values', () => {
  const englishCatalog = JSON.parse(
    readFileSync(join(__dirname, '../../core/locales/en.json'), 'utf8'),
  ) as Record<string, {defaultMessage: string}>;
  const NO_DATA = englishCatalog['@astryx.chart.noData'].defaultMessage;

  const leafTexts = () =>
    Array.from(card().querySelectorAll('*'))
      .filter(el => el.children.length === 0 && el.textContent !== '')
      .map(el => el.textContent);

  const twoSeries = [
    makeSeries(),
    makeSeries({
      key: 'profit',
      dataKeys: ['profit'],
      label: 'Profit',
      _uid: '1:profit',
    }),
  ];
  const twoSeriesResolved = new Map([
    ['0:sales', SALES_POINTS],
    ['1:profit', SALES_POINTS],
  ]);

  it.each([
    ['null', null],
    ['undefined', undefined],
  ])(
    'shows the catalog phrase for a %s value of a single series',
    (_name, empty) => {
      const harness = makeHarness({
        data: [DATA[0], {month: 'Feb', sales: empty, profit: 2}, DATA[2]],
      });
      renderTooltip(harness);
      harness.dispatch(hoverAt(1));
      expect(leafTexts()).toEqual(['Feb', NO_DATA]);
    },
  );

  it('shows the catalog phrase in the row of the series with no value', () => {
    const harness = makeHarness({
      data: [DATA[0], {month: 'Feb', sales: 7, profit: null}, DATA[2]],
      resolved: twoSeriesResolved,
    });
    renderTooltip(harness, {series: twoSeries});
    harness.dispatch(hoverAt(1));
    expect(leafTexts()).toEqual(['Feb', 'Sales', '7', 'Profit', NO_DATA]);
  });

  it('shows the catalog phrase as the heading for an empty x value', () => {
    const harness = makeHarness({
      data: [DATA[0], {month: null, sales: 7, profit: 2}, DATA[2]],
    });
    renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    expect(leafTexts()).toEqual([NO_DATA, '7']);
  });

  it.each([
    ['NaN', Number.NaN, 'NaN'],
    ['Infinity', Number.POSITIVE_INFINITY, 'Infinity'],
    ['-Infinity', Number.NEGATIVE_INFINITY, '-Infinity'],
    ['0', 0, '0'],
  ])('keeps the String text of the present value %s', (_name, value, text) => {
    const harness = makeHarness({
      data: [DATA[0], {month: 'Feb', sales: value, profit: 2}, DATA[2]],
    });
    renderTooltip(harness);
    harness.dispatch(hoverAt(1));
    expect(leafTexts()).toEqual(['Feb', text]);
  });

  it('keeps an empty string value as a blank', () => {
    const harness = makeHarness({
      data: [DATA[0], {month: 'Feb', sales: '', profit: 2}, DATA[2]],
      resolved: twoSeriesResolved,
    });
    renderTooltip(harness, {series: twoSeries});
    harness.dispatch(hoverAt(1));
    expect(leafTexts()).toEqual(['Feb', 'Sales', 'Profit', '2']);
  });

  it('translates the phrase for the provider locale', () => {
    const harness = makeHarness({
      data: [DATA[0], {month: null, sales: null, profit: 2}, DATA[2]],
    });
    render(
      <InternationalizationProvider
        locale="fr"
        messages={{
          fr: {'@astryx.chart.noData': {defaultMessage: 'Aucune donnée'}},
        }}>
        <ChartHarness ctx={harness.ctx}>
          <svg ref={harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={[makeSeries()]} />
            </g>
          </svg>
        </ChartHarness>
      </InternationalizationProvider>,
    );
    harness.dispatch(hoverAt(1));
    expect(leafTexts()).toEqual(['Aucune donnée', 'Aucune donnée']);
  });
});

// ─── Time-bar groups ───────────────────────────────────────────────────────

describe('ChartTooltip on a time axis with bars', () => {
  const T0 = Date.UTC(2024, 0, 1);
  const DAY = 86_400_000;
  let resizeCallbacks: ResizeObserverCallback[] = [];
  const svgProto = SVGSVGElement.prototype as unknown as {
    createSVGPoint?: () => unknown;
  };
  const elementProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => unknown;
  };
  let saved: {point: unknown; ctm: unknown};

  beforeEach(() => {
    resizeCallbacks = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: ResizeObserverCallback) {
          resizeCallbacks.push(callback);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    saved = {point: svgProto.createSVGPoint, ctm: elementProto.getScreenCTM};
    // The pointer's client x reads as plot x.
    svgProto.createSVGPoint = () => {
      const point = {
        x: 0,
        y: 0,
        matrixTransform: () => ({x: point.x, y: point.y}),
      };
      return point;
    };
    elementProto.getScreenCTM = () => ({inverse: () => ({})});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    svgProto.createSVGPoint = saved.point as () => unknown;
    elementProto.getScreenCTM = saved.ctm as () => unknown;
  });

  function renderTimeChart(
    data: Record<string, unknown>[],
    series: SeriesDef[],
    tooltip: boolean | {hoverIndicator?: boolean} = true,
  ) {
    const utils = render(
      <Chart
        data={data}
        xKey="day"
        xScaleType="time"
        series={series}
        tooltip={tooltip}
      />,
    );
    act(() => {
      for (const callback of resizeCallbacks) {
        callback(
          [{contentRect: {width: 600}} as unknown as ResizeObserverEntry],
          {} as ResizeObserver,
        );
      }
    });
    return utils;
  }

  function hoverPlotX(container: HTMLElement, x: number) {
    const capture = container.querySelector('rect[fill="transparent"]');
    act(() => {
      fireEvent.pointerMove(capture as Element, {clientX: x, clientY: 40});
    });
  }

  const tint = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('rect')).filter(
      rect => rect.getAttribute('y') === '-8',
    );

  // Two instants over a 528 px plot: one slot is 240 px, a group 192 px,
  // with centers at 144 and 384 px.
  const rows = () => [
    {day: T0, trend: 5},
    {day: T0, sales: 3},
    {day: T0 + DAY, sales: 4, trend: 6},
  ];

  it('heads the card with the date text of the axis timezone (AST-115 FR22)', () => {
    const originalTZ = process.env.TZ;
    process.env.TZ = 'UTC';
    try {
      const {container} = renderTimeChart(rows(), [
        bar('sales', {label: 'Sales'}),
        line('trend', {label: 'Trend'}),
      ]);
      hoverPlotX(container, 150);
      expect(card()?.textContent ?? '').toMatch(/^Jan 1, 2024Sales/);
    } finally {
      if (originalTZ === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = originalTZ;
      }
    }
  });

  it('gives a custom render the raw x on a time axis', () => {
    const seen: unknown[] = [];
    const {container} = render(
      <Chart
        data={rows()}
        xKey="day"
        xScaleType="time"
        series={[bar('sales')]}
        tooltip={{
          render: xValue => {
            seen.push(xValue);
            return <span>custom</span>;
          },
        }}
      />,
    );
    act(() => {
      for (const callback of resizeCallbacks) {
        callback(
          [{contentRect: {width: 600}} as unknown as ResizeObserverEntry],
          {} as ResizeObserver,
        );
      }
    });
    hoverPlotX(container, 150);
    expect(seen.at(-1)).toBe(T0);
  });

  it('picks the bar row at the nearest instant and borrows no value', () => {
    const {container} = renderTimeChart(rows(), [
      bar('sales', {label: 'Sales'}),
      line('trend', {label: 'Trend'}),
    ]);
    hoverPlotX(container, 150);
    // The rows follow the date heading, whose digits depend on the timezone.
    const text = card()?.textContent ?? '';
    const rowText = text.slice(text.indexOf('Sales'));
    expect(rowText).toContain('Sales3');
    expect(rowText).toContain('TrendNo data');
    expect(rowText).not.toContain('5');
  });

  it('compares group centers, not bar positions, to pick the row', () => {
    // Centers 99, 264 and 429 px; group 1's second bar sits at 298.65 px.
    // At 350 px the line-only instant's center (79 px away) is nearer than
    // group 1's center (86 px away), though the bar itself is nearer.
    const {container} = renderTimeChart(
      [
        {day: T0, a: 3, b: 4},
        {day: T0 + DAY, a: 2, b: 1},
        {day: T0 + 2 * DAY, trend: 6},
      ],
      [
        bar('a', {group: 'g', label: 'A'}),
        bar('b', {group: 'g', label: 'B'}),
        line('trend', {label: 'Trend'}),
      ],
    );
    hoverPlotX(container, 350);
    expect(card()?.textContent ?? '').toContain('Trend6');
    expect(tint(container)).toHaveLength(0);
  });

  it('rounds the group tint with the corner the bars read from the theme', () => {
    // jsdom applies no theme CSS, so each bar series' radius probe reads
    // `probeWidth`, as a browser reads `--radius-inner`.
    let probeWidth = '';
    const real = globalThis.getComputedStyle.bind(globalThis);
    const spy = vi
      .spyOn(globalThis, 'getComputedStyle')
      .mockImplementation((element: Element, pseudo?: string | null) =>
        element.localName === 'rect' &&
        element.parentElement?.getAttribute('aria-hidden') === 'true'
          ? ({width: probeWidth} as CSSStyleDeclaration)
          : real(element, pseudo),
      );
    try {
      // A radius wider than the 208 px tint caps at half its width.
      for (const [theme, corner] of [
        ['6px', '6'],
        ['300px', '104'],
      ]) {
        probeWidth = theme;
        const {container, unmount} = renderTimeChart(rows(), [
          bar('sales', {group: 'g'}),
          bar('trend', {group: 'g'}),
        ]);
        hoverPlotX(container, 150);
        const [rect] = tint(container);
        expect([rect.getAttribute('rx'), rect.getAttribute('ry')]).toEqual([
          corner,
          corner,
        ]);
        unmount();
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('draws one tint for the whole group, bounded by the neighbour midpoint', () => {
    const {container} = renderTimeChart(rows(), [
      bar('sales', {group: 'g'}),
      bar('trend', {group: 'g'}),
    ]);
    hoverPlotX(container, 150);
    const rects = tint(container);
    expect(rects).toHaveLength(1);
    // 144 - 96 - 8 = 40 to 144 + 96 + 8 = 248; the midpoint 264 does not cut it.
    expect(Number(rects[0].getAttribute('x'))).toBeCloseTo(40, 9);
    expect(Number(rects[0].getAttribute('width'))).toBeCloseTo(208, 9);
    expect(container.querySelector('line[pointer-events="none"]')).toBeNull();
  });

  it('stops the tint at the midpoints to close neighbouring groups', () => {
    // Ten days over 528 px: one slot is 528 / 10.2 px, so the 8 px reach
    // passes the midpoints and they bound the tint to one slot.
    const slot = 528 / 10.2;
    const days = Array.from({length: 10}, (_, i) => ({
      day: T0 + i * DAY,
      sales: i + 1,
    }));
    const {container} = renderTimeChart(days, [bar('sales')]);
    const center = 0.6 * slot + slot;
    hoverPlotX(container, center);
    const rects = tint(container);
    expect(rects).toHaveLength(1);
    expect(Number(rects[0].getAttribute('x'))).toBeCloseTo(
      center - slot / 2,
      9,
    );
    expect(Number(rects[0].getAttribute('width'))).toBeCloseTo(slot, 9);
  });

  it('anchors the card at the selected instant, not at one bar of the group', () => {
    const {container} = renderTimeChart(rows(), [
      bar('sales', {group: 'g'}),
      bar('trend', {group: 'g'}),
    ]);
    hoverPlotX(container, 150);
    // The left inset (48 px) plus the instant (144 px) plus the 8 px gap.
    expect(Number.parseFloat(layerHost().style.left)).toBeCloseTo(200, 9);
  });

  it('draws the crosshair at an instant with a line and no bar', () => {
    const {container} = renderTimeChart(
      [
        {day: T0, sales: 3},
        {day: T0 + DAY, trend: 6},
      ],
      [bar('sales'), line('trend')],
    );
    hoverPlotX(container, 380);
    expect(tint(container)).toHaveLength(0);
    expect(
      container.querySelector('line[pointer-events="none"]'),
    ).not.toBeNull();
  });

  it('draws the crosshair, not a tint, at a missing value in a stack', () => {
    const {container} = renderTimeChart(
      [
        {day: T0, sales: null, trend: 5},
        {day: T0 + DAY, sales: 4, trend: 6},
      ],
      [bar('sales', {stack: 's'}), line('trend')],
    );
    hoverPlotX(container, 150);
    expect(tint(container)).toHaveLength(0);
    expect(
      container.querySelector('line[pointer-events="none"]'),
    ).not.toBeNull();
  });

  it('draws the crosshair, not a tint, where grouped bar slots have no width', () => {
    const keys = Array.from({length: 22}, (_, i) => `k${i}`);
    const values = (value: number) =>
      Object.fromEntries(keys.map(key => [key, value]));
    const {container} = renderTimeChart(
      [
        {day: T0, trend: 5, ...values(3)},
        {day: T0 + DAY, trend: 6, ...values(4)},
      ],
      [...keys.map(key => bar(key, {group: 'g'})), line('trend')],
    );
    hoverPlotX(container, 150);
    expect(tint(container)).toHaveLength(0);
    expect(
      container.querySelector('line[pointer-events="none"]'),
    ).not.toBeNull();
  });

  it('keeps the group tint when the card shows only the line', () => {
    const sales = bar('sales');
    const trend = line('trend');
    const {container} = render(
      <Chart
        data={[
          {day: T0, sales: 3, trend: 5},
          {day: T0 + DAY, sales: 4, trend: 6},
        ]}
        xKey="day"
        xScaleType="time"
        series={[sales, trend]}>
        <ChartTooltip series={[trend]} />
      </Chart>,
    );
    act(() => {
      for (const callback of resizeCallbacks) {
        callback(
          [{contentRect: {width: 600}} as unknown as ResizeObserverEntry],
          {} as ResizeObserver,
        );
      }
    });
    hoverPlotX(container, 150);
    expect(tint(container)).toHaveLength(1);
    expect(container.querySelector('line[pointer-events="none"]')).toBeNull();
  });

  it('draws no tint with hoverIndicator={false}', () => {
    const {container} = renderTimeChart(rows(), [bar('sales'), line('trend')], {
      hoverIndicator: false,
    });
    hoverPlotX(container, 150);
    expect(tint(container)).toHaveLength(0);
  });
});

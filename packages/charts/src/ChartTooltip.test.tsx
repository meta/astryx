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

import {Profiler} from 'react';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  type Mock,
} from 'vitest';
import {render, act, within, fireEvent} from '@testing-library/react';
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
import {placeCard} from './cardPlacement';
import {Chart} from './Chart';
import {useCalendarSystem} from '@astryxdesign/core/internal/calendar-system';
import {
  ChartBarShapeContext,
  ChartProvider,
  ChartValueTextContext,
} from './ChartContext';
import {bar} from './marks/bar';
import {dot} from './marks/dot';
import {heatmapGL} from './marks/heatmapGL';
import {heatmapHook} from './marks/heatmapHook';
import {line} from './marks/line';
import {referenceLine} from './marks/referenceLine';
import {streamGL} from './marks/streamGL';
import type {
  ChartScale,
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

describe('ChartTooltip cell mode', () => {
  // Three hours by two days on a 300 by 200 plot with no band padding: every
  // step is 100 px, and the mark's default 1 px gap leaves a 99 px paint box.
  const HOURS = ['9', '10', '11'];
  const DAYS = ['Mon', 'Tue'];
  const CELLS = [
    {hour: '9', day: 'Mon', v: 1},
    {hour: '10', day: 'Mon', v: 2},
    {hour: '11', day: 'Mon', v: null},
    {hour: '9', day: 'Tue', v: 4},
    // A duplicate pair: the last finite value, 5, wins.
    {hour: '10', day: 'Tue', v: 9},
    {hour: '10', day: 'Tue', v: 5},
  ];
  const heat = (valueKey = 'v') =>
    heatmapGL({
      xKey: 'hour',
      yKey: 'day',
      valueKey,
      colorRange: ['#ffffff', '#000000'],
    });

  function cellHarness(
    series: SeriesDef[],
    overrides: Partial<ChartContext> = {},
  ) {
    const resolved = new Map<string, ResolvedPoint[]>();
    series.forEach((def, i) => {
      def._uid = `${i}:${def.key}`;
      resolved.set(def._uid, [{px: 50, py: 50, py0: 50, dataIndex: 0}]);
    });
    return makeHarness({
      width: 300,
      height: 200,
      data: CELLS,
      xKey: 'hour',
      xScale: scaleBand<string>().domain(HOURS).range([0, 300]).padding(0),
      yBandScale: scaleBand<string>().domain(DAYS).range([0, 200]).padding(0),
      resolved,
      ...overrides,
    });
  }

  const at = (x: number, y: number): ChartPointerEvent => ({
    x,
    y,
    nearest: {px: x, py: y, py0: y, dataIndex: 0, seriesKey: '0:heatmap-v'},
    active: false,
  });
  const leave: ChartPointerEvent = {x: -1, y: -1, nearest: null, active: false};

  const tints = () =>
    Array.from(document.querySelectorAll('svg[aria-hidden="true"] rect')).map(
      rect =>
        ['x', 'y', 'width', 'height'].map(name =>
          Number(rect.getAttribute(name)),
        ),
    );

  function renderCells(
    props: React.ComponentProps<typeof ChartTooltip> = {},
    series: SeriesDef[] = [heat()],
    overrides: Partial<ChartContext> = {},
  ) {
    const harness = cellHarness(series, overrides);
    const view = renderTooltip(harness, {series, ...props});
    return {harness, ...view};
  }

  describe('mode', () => {
    it('describes the cell for one heatmap with both band scales', () => {
      const {harness} = renderCells();
      harness.dispatch(at(150, 50));
      expect(card().textContent).toBe('10Mon2');
    });

    it.each([
      ['a heatmap beside a bar', () => [bar('v', {label: 'V'}), heat()]],
      ['two heatmaps', () => [heat('v'), heat('w')]],
    ])('keeps the x-group card for %s', (_name, makeSeries) => {
      const {harness} = renderCells({}, makeSeries());
      harness.dispatch({
        ...at(150, 50),
        nearest: {...at(150, 50).nearest!, dataIndex: 1},
      });
      expect(card().textContent).not.toContain('Mon');
      expect(tints()).toEqual([]);
    });

    it('keeps the x-group card when the slot holds no cell mode', () => {
      // The tooltip reads cell mode from the slot the heatmapGL factory
      // fills, and does not import the heatmap mark itself.
      const series = [heat()];
      const installed = heatmapHook.cellMode;
      heatmapHook.cellMode = undefined;
      try {
        const {harness} = renderCells({}, series);
        harness.dispatch({
          ...at(150, 50),
          nearest: {...at(150, 50).nearest!, dataIndex: 1},
        });
        expect(card().textContent).toBe('10');
        expect(tints()).toEqual([]);
      } finally {
        heatmapHook.cellMode = installed;
      }
    });

    it('selects cell mode for one built-in heatmap with both band scales only', () => {
      const mode = heatmapHook.cellMode!;
      const x = scaleBand<string>().domain(HOURS).range([0, 300]).padding(0);
      const y = scaleBand<string>().domain(DAYS).range([0, 200]).padding(0);
      const select = (series: SeriesDef[], xs: ChartScale = x, ys = y) =>
        mode.select(series, xs, ys, CELLS);
      expect(select([heat()])).not.toBeNull();
      // A utility mark beside the heatmap is not a primary series.
      expect(select([heat(), referenceLine({y: 3})])).not.toBeNull();
      expect(select([heat(), heat()])).toBeNull();
      expect(select([heat(), bar('v')])).toBeNull();
      expect(select([{...heat()}])).toBeNull();
      expect(select([heat()], scaleLinear().domain([0, 1]))).toBeNull();
      expect(mode.select([heat()], x, undefined, CELLS)).toBeNull();
    });

    it('installs a cell session that reports and forgets its pick', () => {
      const mode = heatmapHook.cellMode!;
      const model = mode.select(
        [heat()],
        scaleBand<string>().domain(HOURS).range([0, 300]).padding(0),
        scaleBand<string>().domain(DAYS).range([0, 200]).padding(0),
        CELLS,
      )!;
      const session = mode.session();
      expect(session.current()).toBeNull();
      expect(session.move(at(150, 50), model, () => {})).toEqual({
        column: '10',
        row: 'Mon',
      });
      expect(session.current()).toEqual({column: '10', row: 'Mon'});
      session.clear();
      expect(session.current()).toBeNull();
    });

    it('describes cells once cell mode is installed after the tooltip mounted', () => {
      // The tooltip calls the same hooks with and without cell mode, so a
      // late install keeps hook order.
      const series = [heat()];
      const installed = heatmapHook.cellMode;
      heatmapHook.cellMode = undefined;
      let view: ReturnType<typeof renderCells>;
      try {
        view = renderCells({}, series);
        view.harness.dispatch({
          ...at(150, 50),
          nearest: {...at(150, 50).nearest!, dataIndex: 1},
        });
        expect(card().textContent).toBe('10');
      } finally {
        heatmapHook.cellMode = installed;
      }
      view.harness.dispatch(leave);
      view.rerender(
        <ChartHarness ctx={view.harness.ctx}>
          <svg ref={view.harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={series} />
            </g>
          </svg>
        </ChartHarness>,
      );
      view.harness.dispatch(at(150, 50));
      expect(card().textContent).toBe('10Mon2');
      expect(tints()).toEqual([[100.5, 0.5, 99, 99]]);
    });

    it('keeps the x-group card without the row band scale', () => {
      const {harness} = renderCells({}, [heat()], {yBandScale: undefined});
      harness.dispatch({
        ...at(150, 50),
        nearest: {...at(150, 50).nearest!, dataIndex: 1},
      });
      expect(card().textContent).toBe('10');
      expect(tints()).toEqual([]);
    });

    it('keeps the x-group card for a custom series typed heatmapGL', () => {
      const custom = makeSeries({type: 'heatmapGL', key: 'c', dataKeys: []});
      const {harness} = renderCells({}, [custom]);
      harness.dispatch({
        ...at(150, 50),
        nearest: {...at(150, 50).nearest!, dataIndex: 1},
      });
      expect(card().textContent).toBe('10');
      expect(tints()).toEqual([]);
    });
  });

  describe('pick', () => {
    it.each([
      ['in the gap left of a cell', 100.2, 50, '10Mon2'],
      ['on the boundary shared by two columns', 200, 50, '11MonNo data'],
      ['on the boundary shared by two rows', 50, 100, '9Tue4'],
      ['on a duplicate pair', 150, 150, '10Tue5'],
      ['on a pair with a null value', 250, 50, '11MonNo data'],
      ['on a pair no row names', 250, 150, '11TueNo data'],
    ])('%s', (_name, x, y, text) => {
      const {harness} = renderCells();
      harness.dispatch(at(x, y));
      expect(card().textContent).toBe(text);
    });

    it.each([
      ['past the last column', 300, 50],
      ['below the last row', 50, 200],
      ['above the plot', 50, -1],
    ])('hovers no cell %s', (_name, x, y) => {
      const {harness} = renderCells();
      harness.dispatch(at(x, y));
      expect(layerHost().style.display).toBe('none');
      expect(tints()).toEqual([]);
    });
  });

  describe('tint', () => {
    it('tints the hovered paint box in the hover tint, above the canvas', () => {
      const {harness} = renderCells();
      harness.dispatch(at(150, 50));
      expect(tints()).toEqual([[100.5, 0.5, 99, 99]]);
      const rect = document.querySelector('svg[aria-hidden="true"] rect')!;
      expect(getComputedStyle(rect).getPropertyValue('fill')).toBe(
        'var(--color-tint-hover)',
      );
      expect(getComputedStyle(rect).getPropertyValue('opacity')).toBe('0.06');
      // The overlay is outside the chart's SVG, so it paints above a canvas
      // mounted over that SVG.
      expect(rect.closest('svg')!.parentElement!.tagName).toBe('DIV');
    });

    it('tints a missing cell too', () => {
      const {harness} = renderCells();
      harness.dispatch(at(250, 150));
      expect(tints()).toEqual([[200.5, 100.5, 99, 99]]);
      // The cell tint is square, as the painted cell is.
      const rect = document.querySelector('svg[aria-hidden="true"] rect')!;
      expect(rect.hasAttribute('rx')).toBe(false);
      expect(rect.hasAttribute('ry')).toBe(false);
    });

    it('draws no tint with hoverIndicator off', () => {
      const {harness} = renderCells({hoverIndicator: false});
      harness.dispatch(at(150, 50));
      expect(card().textContent).toBe('10Mon2');
      expect(tints()).toEqual([]);
    });

    it('draws no crosshair, band or hover dot', () => {
      const {harness, container} = renderCells();
      harness.dispatch(at(150, 50));
      expect(container.querySelector('svg:not([aria-hidden]) line')).toBeNull();
      expect(container.querySelectorAll('circle')).toHaveLength(0);
      expect(
        container.querySelector('svg:not([aria-hidden]) > g > rect'),
      ).toBeNull();
    });
  });

  describe('card', () => {
    it('names the column, then the row without a swatch', () => {
      const {harness} = renderCells({}, [heat()], {
        formatXValue: value => `${String(value)}:00`,
      });
      harness.dispatch(at(150, 50));
      expect(card().textContent).toBe('10:00Mon2');
      expect(card().querySelector('svg')).toBeNull();
    });

    it('passes a custom render the column value and one row for the cell', () => {
      const renderFn = vi.fn(() => <span>cell</span>);
      const {harness} = renderCells({render: renderFn});
      harness.dispatch(at(250, 50));
      expect(renderFn).toHaveBeenLastCalledWith('11', [
        {
          key: 'heatmap-v',
          label: 'Mon',
          color: expect.any(String),
          type: 'heatmapGL',
          value: null,
          formattedValue: 'No data',
        },
      ]);
    });
  });

  describe('lifecycle', () => {
    it('commits nothing for moves within one cell', () => {
      let commits = 0;
      const series = [heat()];
      const harness = cellHarness(series);
      render(
        <Profiler id="t" onRender={() => commits++}>
          <ChartHarness ctx={harness.ctx}>
            <svg ref={harness.ctx.svgRef}>
              <g>
                <ChartTooltip series={series} />
              </g>
            </svg>
          </ChartHarness>
        </Profiler>,
      );
      act(() => harness.dispatch(at(150, 50)));
      const settled = commits;
      for (const [x, y] of [
        [101, 1],
        [199, 99],
        [120, 60],
        [180, 20],
      ]) {
        act(() => harness.dispatch(at(x, y)));
      }
      expect(commits).toBe(settled);
      act(() => harness.dispatch(at(250, 50)));
      expect(commits).toBeGreaterThan(settled);
    });

    it('closes the card and removes the tint when the pointer leaves', () => {
      const {harness} = renderCells();
      harness.dispatch(at(150, 50));
      expect(tints()).toHaveLength(1);
      harness.dispatch(leave);
      expect(layerHost().style.display).toBe('none');
      expect(tints()).toEqual([]);
    });

    it('updates the row in place on a data change that keeps the pair', () => {
      const series = [heat()];
      const harness = cellHarness(series);
      const view = render(
        <ChartHarness ctx={harness.ctx}>
          <svg ref={harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={series} />
            </g>
          </svg>
        </ChartHarness>,
      );
      harness.dispatch(at(150, 50));
      expect(card().textContent).toBe('10Mon2');
      const next = {
        ...harness.ctx,
        data: CELLS.map(d =>
          d.hour === '10' && d.day === 'Mon' ? {...d, v: 8} : d,
        ),
      };
      view.rerender(
        <ChartHarness ctx={next}>
          <svg ref={harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={series} />
            </g>
          </svg>
        </ChartHarness>,
      );
      expect(card().textContent).toBe('10Mon8');
      expect(tints()).toHaveLength(1);

      const without = {
        ...next,
        xScale: scaleBand<string>()
          .domain(['9', '11'])
          .range([0, 300])
          .padding(0),
      };
      view.rerender(
        <ChartHarness ctx={without}>
          <svg ref={harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={series} />
            </g>
          </svg>
        </ChartHarness>,
      );
      expect(layerHost().style.display).toBe('none');
      expect(tints()).toEqual([]);
    });

    it('closes the card but keeps the tint for a null render, and reopens', () => {
      const {harness} = renderCells({
        render: xValue =>
          xValue === '10' ? null : <span>{String(xValue)}</span>,
      });
      harness.dispatch(at(50, 50));
      expect(card().textContent).toBe('9');
      // The empty card's Layer closes, not only its box.
      const hideSpy = vi.spyOn(HTMLElement.prototype, 'hidePopover');
      harness.dispatch(at(150, 50));
      expect(hideSpy).toHaveBeenCalled();
      hideSpy.mockRestore();
      expect(layerHost().style.display).toBe('none');
      expect(tints()).toEqual([[100.5, 0.5, 99, 99]]);
      harness.dispatch(at(250, 50));
      expect(card().textContent).toBe('11');
    });
  });

  describe('placement', () => {
    const box = {left: 100, top: 50, right: 200, bottom: 150};
    const place = (
      b: typeof box,
      placement: 'auto' | 'left' | 'right' | 'top',
      rtl = false,
      card = {w: 80, h: 40},
    ) =>
      placeCard(
        b,
        {width: card.w, height: card.h},
        {width: 1000, height: 800},
        placement,
        {flipBelow: true, mirror: rtl},
      );

    it('starts auto one gap past the box on the inline end', () => {
      expect(place(box, 'auto')).toEqual({x: 208, y: 50});
      expect(place(box, 'auto', true)).toEqual({x: 12, y: 50});
    });

    it('takes the other side when the far edge would pass the margin', () => {
      const nearRight = {left: 850, top: 50, right: 950, bottom: 150};
      expect(place(nearRight, 'auto')).toEqual({x: 762, y: 50});
      const nearLeft = {left: 50, top: 50, right: 150, bottom: 150};
      expect(place(nearLeft, 'auto', true)).toEqual({x: 158, y: 50});
    });

    it('keeps the side when the far edge meets the margin exactly', () => {
      // 904 + 8 + 80 = 992, the viewport less its 8 px margin.
      const edge = {left: 804, top: 50, right: 904, bottom: 150};
      expect(place(edge, 'auto').x).toBe(912);
      // 92 − 8 − 80 = 4 < 8 on the left, so right to left takes the right.
      const rtlEdge = {left: 96, top: 50, right: 196, bottom: 150};
      expect(place(rtlEdge, 'auto', true).x).toBe(8);
    });

    it('takes explicit physical sides in both directions', () => {
      expect(place(box, 'right', true).x).toBe(208);
      expect(place(box, 'left').x).toBe(12);
    });

    it('moves a card up to stay above the bottom margin', () => {
      const low = {left: 100, top: 780, right: 200, bottom: 800};
      expect(place(low, 'auto').y).toBe(752);
    });

    it('starts a card taller than the viewport at the top margin', () => {
      expect(place(box, 'auto', false, {w: 80, h: 900}).y).toBe(8);
    });

    it('centers a top card above the box, or below it near the viewport top', () => {
      const mid = {left: 100, top: 300, right: 200, bottom: 400};
      expect(place(mid, 'top')).toEqual({x: 110, y: 252});
      const high = {left: 100, top: 20, right: 200, bottom: 120};
      expect(place(high, 'top')).toEqual({x: 110, y: 128});
    });

    it('clamps horizontally, starting a too-wide card at the margin', () => {
      expect(place(box, 'auto', false, {w: 1100, h: 40}).x).toBe(8);
    });
  });

  describe('placement after the card commits', () => {
    // The card is 80 px wide; jsdom puts the chart's SVG at 0, 0.
    function withCardWidth(run: () => void) {
      const widthSpy = vi
        .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return this.hasAttribute('popover') ? 80 : 0;
        });
      try {
        run();
      } finally {
        widthSpy.mockRestore();
      }
    }

    it('places the card beside each new cell, filled or missing', () => {
      withCardWidth(() => {
        const {harness} = renderCells();
        harness.dispatch(at(150, 50));
        expect(card().textContent).toBe('10Mon2');
        // margin 48 + paint box right 199.5 + gap 8; margin 24 + box top 0.5.
        expect(layerHost().style.left).toBe('255.5px');
        expect(layerHost().style.top).toBe('24.5px');
        harness.dispatch(at(250, 150));
        expect(card().textContent).toBe('11TueNo data');
        expect(layerHost().style.left).toBe('355.5px');
        expect(layerHost().style.top).toBe('124.5px');
      });
    });

    it('opens and places the card when a cell with content follows a null render', () => {
      withCardWidth(() => {
        const {harness} = renderCells({
          render: xValue =>
            xValue === '10' ? null : <span>{String(xValue)}</span>,
        });
        harness.dispatch(at(150, 50));
        expect(layerHost().style.display).toBe('none');
        harness.dispatch(at(50, 150));
        expect(card().textContent).toBe('9');
        expect(layerHost().style.display).not.toBe('none');
        expect(layerHost().style.left).toBe('155.5px');
        expect(layerHost().style.top).toBe('124.5px');
      });
    });

    it('opens the card before it reads the chart box, so an open costs one layout', () => {
      const order: string[] = [];
      const show = HTMLElement.prototype.showPopover;
      const rect = Element.prototype.getBoundingClientRect;
      HTMLElement.prototype.showPopover = function (this: HTMLElement) {
        order.push('open');
        show?.call(this);
      };
      Element.prototype.getBoundingClientRect = function (this: Element) {
        order.push('read');
        return rect.call(this);
      };
      try {
        const {harness} = renderCells();
        order.length = 0;
        harness.dispatch(at(150, 50));
        expect(card().textContent).toBe('10Mon2');
        expect(order[0]).toBe('open');
        expect(order).toContain('read');
      } finally {
        HTMLElement.prototype.showPopover = show;
        Element.prototype.getBoundingClientRect = rect;
      }
    });

    it('moves the card and the tint with the plot when the cell stays', () => {
      const series = [heat()];
      const harness = cellHarness(series);
      const tree = (ctx: ChartContext) => (
        <ChartHarness ctx={ctx}>
          <svg ref={harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={series} />
            </g>
          </svg>
        </ChartHarness>
      );
      withCardWidth(() => {
        const view = render(tree(harness.ctx));
        harness.dispatch(at(150, 50));
        const origin = () =>
          document
            .querySelector('svg[aria-hidden="true"]')
            ?.getAttribute('style') ?? '';
        expect(origin()).toMatch(/:\s*48px/);
        expect(layerHost().style.left).toBe('255.5px');

        const moved = {
          ...harness.ctx,
          margin: {...harness.ctx.margin, left: 68},
        };
        view.rerender(tree(moved));
        harness.dispatch(at(160, 60));
        expect(card().textContent).toBe('10Mon2');
        expect(origin()).toMatch(/:\s*68px/);
        expect(origin()).not.toMatch(/:\s*48px/);
        expect(layerHost().style.left).toBe('275.5px');
      });
    });

    it('finds a picked cell without scanning its axes', () => {
      // 2,000 columns: a changed-cell move must not walk an axis.
      const hours = Array.from({length: 2000}, (_, i) => `h${i}`);
      const data = hours.map((hour, i) => ({hour, day: 'Mon', v: i}));
      const series = [heat()];
      const harness = cellHarness(series, {
        data,
        xScale: scaleBand<string>().domain(hours).range([0, 300]).padding(0),
        yBandScale: scaleBand<string>().domain(['Mon']).range([0, 200]),
      });
      renderTooltip(harness, {series});
      const indexOf = vi.spyOn(Array.prototype, 'indexOf');
      try {
        for (const x of [10, 100, 200, 290]) {
          harness.dispatch(at(x, 50));
        }
        const axisScans = indexOf.mock.contexts.filter(
          context => Array.isArray(context) && context.length >= 2000,
        );
        expect(axisScans).toHaveLength(0);
        expect(card().textContent).toMatch(/^h1933Mon/);
      } finally {
        indexOf.mockRestore();
      }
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
    const highlight = container.querySelector('rect')!;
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

describe('ChartTooltip bar band paint', () => {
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
        <ChartBarShapeContext.Provider value={{innerRadius}}>
          <svg ref={harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={[makeSeries({type: 'bar'})]} />
            </g>
          </svg>
        </ChartBarShapeContext.Provider>
      </ChartHarness>,
    );
    harness.dispatch(hoverAt(index));
    const band = container.querySelector('rect')!;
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

  it('rounds a fractional theme radius down to a whole pixel', () => {
    expect(renderBand(6.75).box.slice(4)).toEqual([6, 6]);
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

describe('ChartTooltip touch input', () => {
  const svgElementProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => unknown;
  };
  const svgRootProto = SVGSVGElement.prototype as unknown as {
    createSVGPoint?: () => unknown;
  };
  let resizeCallbacks: ResizeObserverCallback[] = [];
  let openHosts: WeakSet<Element>;
  const restore: (() => void)[] = [];

  beforeEach(() => {
    resizeCallbacks = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          resizeCallbacks.push(cb);
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const ctm = svgElementProto.getScreenCTM;
    const point = svgRootProto.createSVGPoint;
    // Client coordinates are plot coordinates in these tests.
    svgElementProto.getScreenCTM = () => ({inverse: () => ({})});
    svgRootProto.createSVGPoint = () => ({
      x: 0,
      y: 0,
      matrixTransform(this: {x: number; y: number}) {
        return {x: this.x, y: this.y};
      },
    });
    openHosts = new WeakSet();
    const show = HTMLElement.prototype.showPopover;
    const hide = HTMLElement.prototype.hidePopover;
    HTMLElement.prototype.showPopover = function (this: HTMLElement) {
      openHosts.add(this);
      show?.call(this);
    };
    HTMLElement.prototype.hidePopover = function (this: HTMLElement) {
      openHosts.delete(this);
      hide?.call(this);
    };
    restore.push(() => {
      HTMLElement.prototype.showPopover = show;
      HTMLElement.prototype.hidePopover = hide;
      svgElementProto.getScreenCTM = ctm;
      svgRootProto.createSVGPoint = point;
    });
  });

  afterEach(() => {
    while (restore.length) {
      restore.pop()!();
    }
    vi.unstubAllGlobals();
  });

  const MONTHS = [
    {month: 'Jan', sales: 3, profit: 1},
    {month: 'Feb', sales: 7, profit: 2},
    {month: 'Mar', sales: 5, profit: 4},
  ];
  // A 600 px chart: a 528 px plot, three 132 px bands centered at 99, 264 and
  // 429.
  const X = {Jan: 99, Feb: 264, Mar: 429};

  function renderChart(
    props: Partial<React.ComponentProps<typeof Chart>> = {},
    target?: HTMLElement,
  ) {
    const view = render(
      <Chart
        data={MONTHS}
        xKey="month"
        series={[bar('sales', {label: 'Sales'})]}
        axes={<ChartAxisStub />}
        tooltip
        {...props}
      />,
      target ? {container: target} : undefined,
    );
    act(() => {
      for (const cb of resizeCallbacks) {
        cb(
          [{contentRect: {width: 600}} as unknown as ResizeObserverEntry],
          {} as ResizeObserver,
        );
      }
    });
    const svg = view.container.querySelector('svg')!;
    const plot = Array.from(
      svg.querySelectorAll<SVGRectElement>('rect[fill="transparent"]'),
    ).find(rect => !svg.querySelector('g[clip-path]')!.contains(rect))!;
    return {...view, svg, plot};
  }

  /** A text the axis stub draws outside the plot's pointer layer. */
  function ChartAxisStub() {
    return <text data-axis>axis</text>;
  }

  const TOUCH = {pointerType: 'touch', buttons: 1, pressure: 0.5};
  const press = (target: Element, x: number, extra = {}) =>
    fireEvent.pointerDown(target, {
      clientX: x,
      clientY: 50,
      ...TOUCH,
      ...extra,
    });
  const drag = (target: Element, x: number, extra = {}) =>
    fireEvent.pointerMove(target, {
      clientX: x,
      clientY: 50,
      ...TOUCH,
      ...extra,
    });
  const lift = (target: Element, x: number, extra = {}) => {
    fireEvent.pointerUp(target, {
      clientX: x,
      clientY: 50,
      ...TOUCH,
      buttons: 0,
      ...extra,
    });
    fireEvent.pointerLeave(target, {pointerType: 'touch'});
  };
  const tap = (target: Element, x: number) => {
    press(target, x);
    lift(target, x);
  };
  const cardFor = (root: ParentNode = document) =>
    root.querySelector('[role="tooltip"]') as HTMLElement | null;
  const shown = (root: ParentNode = document) => {
    const c = cardFor(root);
    const host = c?.parentElement;
    return host && openHosts.has(host) && host.style.display !== 'none'
      ? c!.textContent
      : null;
  };
  const band = (svg: SVGSVGElement) =>
    Array.from(svg.querySelectorAll('rect')).filter(
      r => r.getAttribute('fill') !== 'transparent' && !r.closest('defs'),
    ).length;

  describe('start', () => {
    it('selects the column under a press, with no move', () => {
      const {plot, svg} = renderChart();
      press(plot, X.Feb);
      expect(shown()).toBe('Feb7');
      expect(band(svg)).toBe(1);
    });

    it('selects from a pen tip press', () => {
      const {plot} = renderChart();
      press(plot, X.Mar, {pointerType: 'pen'});
      expect(shown()).toBe('Mar5');
    });

    it('draws no indicator with hoverIndicator off', () => {
      const {plot, svg} = renderChart({tooltip: {hoverIndicator: false}});
      press(plot, X.Feb);
      expect(shown()).toBe('Feb7');
      expect(band(svg)).toBe(0);
    });

    it('shows no card for a custom render that returns null, and keeps the band', () => {
      const {plot, svg} = renderChart({tooltip: {render: () => null}});
      press(plot, X.Feb);
      expect(shown()).toBeNull();
      expect(band(svg)).toBe(1);
    });

    it('shows nothing for a press on a plot with nothing to select', () => {
      const {plot} = renderChart({data: []});
      press(plot, X.Feb);
      expect(shown()).toBeNull();
    });

    it('uses the x-group card on a dot-only chart', () => {
      const {plot} = renderChart({
        series: [
          dot('sales', {label: 'Sales'}),
          dot('profit', {label: 'Profit'}),
        ],
      });
      press(plot, X.Feb);
      expect(shown()).toBe('FebSales7Profit2');
    });

    it('selects nothing for a contact move without a press', () => {
      const {plot} = renderChart();
      drag(plot, X.Feb);
      expect(shown()).toBeNull();
    });
  });

  describe('move, keep and end', () => {
    it('scrubs across columns while the contact is down', () => {
      const {plot} = renderChart();
      press(plot, X.Jan);
      drag(plot, X.Feb);
      drag(plot, X.Mar);
      expect(shown()).toBe('Mar5');
    });

    it('keeps the tapped column, its card and its band after the lift', () => {
      const {plot, svg} = renderChart();
      tap(plot, X.Feb);
      expect(shown()).toBe('Feb7');
      expect(band(svg)).toBe(1);
    });

    it('keeps the last column after a drag', () => {
      const {plot} = renderChart();
      press(plot, X.Jan);
      drag(plot, X.Mar);
      lift(plot, X.Mar);
      expect(shown()).toBe('Mar5');
    });

    it('ends on a cancel, and a later move does not resume it', () => {
      const {plot, svg} = renderChart();
      press(plot, X.Jan);
      drag(plot, X.Feb);
      fireEvent.pointerCancel(plot, {pointerType: 'touch'});
      expect(shown()).toBeNull();
      expect(band(svg)).toBe(0);
      drag(plot, X.Mar);
      expect(shown()).toBeNull();
    });

    it.each([
      ['the page outside the chart', () => document.body],
      ['an axis', (svg: SVGSVGElement) => svg.querySelector('[data-axis]')!],
      ['the card', () => cardFor()!],
    ])('ends a kept selection on a press on %s', (_name, target) => {
      const {plot, svg} = renderChart();
      tap(plot, X.Feb);
      const t = target(svg);
      fireEvent.pointerDown(t, {...TOUCH, clientX: 1, clientY: 1});
      fireEvent.pointerUp(t, {...TOUCH, buttons: 0, clientX: 1, clientY: 1});
      expect(shown()).toBeNull();
      expect(band(svg)).toBe(0);
    });

    it('ends a kept selection on Escape', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      fireEvent.keyDown(document, {key: 'Escape'});
      expect(shown()).toBeNull();
    });

    it('ends a kept selection on a page scroll', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      fireEvent.scroll(document);
      expect(shown()).toBeNull();
    });

    it('ends on a scroll of a scroller around the chart, not of an unrelated one', () => {
      const scroller = document.body.appendChild(document.createElement('div'));
      const other = document.body.appendChild(document.createElement('div'));
      const inner = scroller.appendChild(document.createElement('div'));
      try {
        const {plot} = renderChart({}, inner);
        tap(plot, X.Feb);
        fireEvent.scroll(other);
        expect(shown()).toBe('Feb7');
        fireEvent.scroll(scroller);
        expect(shown()).toBeNull();
      } finally {
        scroller.remove();
        other.remove();
      }
    });

    it.each(['open', 'closed'] as const)(
      'ends on a scroll of a scroller around a %s shadow host',
      mode => {
        const scroller = document.body.appendChild(
          document.createElement('div'),
        );
        const host = scroller.appendChild(document.createElement('div'));
        const shadow = host.attachShadow({mode});
        const mount = shadow.appendChild(document.createElement('div'));
        try {
          const {plot} = renderChart({}, mount);
          tap(plot, X.Feb);
          expect(shown(shadow)).toBe('Feb7');
          fireEvent.scroll(scroller);
          expect(shown(shadow)).toBeNull();
        } finally {
          scroller.remove();
        }
      },
    );

    it('ends on a scroll in an iframe whose document holds the chart', () => {
      // The chart's nodes belong to the iframe's window, where this window's
      // classes do not match them.
      const frame = document.body.appendChild(document.createElement('iframe'));
      const doc = frame.contentDocument!;
      // The iframe's window gets the same test stubs as this one.
      const view = frame.contentWindow as unknown as typeof window;
      Object.assign(view.SVGElement.prototype, {
        getScreenCTM: svgElementProto.getScreenCTM,
      });
      Object.assign(view.SVGSVGElement.prototype, {
        createSVGPoint: svgRootProto.createSVGPoint,
      });
      Object.assign(view.HTMLElement.prototype, {
        showPopover: HTMLElement.prototype.showPopover,
        hidePopover: HTMLElement.prototype.hidePopover,
      });
      const host = doc.body.appendChild(doc.createElement('div'));
      const shadow = host.attachShadow({mode: 'open'});
      const scroller = shadow.appendChild(doc.createElement('div'));
      const mount = scroller.appendChild(doc.createElement('div'));
      try {
        const {plot} = renderChart({}, mount);
        expect(plot instanceof Node).toBe(false);
        tap(plot, X.Feb);
        expect(shown(shadow)).toBe('Feb7');
        fireEvent.scroll(scroller);
        expect(shown(shadow)).toBeNull();
        tap(plot, X.Feb);
        expect(shown(shadow)).toBe('Feb7');
        fireEvent.scroll(doc);
        expect(shown(shadow)).toBeNull();
      } finally {
        frame.remove();
      }
    });

    it('ends on a scroll of a shadow scroller that a chart is slotted into', () => {
      const host = document.body.appendChild(document.createElement('div'));
      const root = host.attachShadow({mode: 'open'});
      const scroller = root.appendChild(document.createElement('div'));
      const slot = scroller.appendChild(document.createElement('slot'));
      const mount = host.appendChild(document.createElement('div'));
      try {
        expect(mount.assignedSlot).toBe(slot);
        const {plot} = renderChart({}, mount);
        tap(plot, X.Feb);
        expect(shown()).toBe('Feb7');
        fireEvent.scroll(scroller);
        expect(shown()).toBeNull();
      } finally {
        host.remove();
      }
    });

    it('ends on a second tap on the kept column', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      press(plot, X.Feb);
      expect(shown()).toBe('Feb7');
      lift(plot, X.Feb);
      expect(shown()).toBeNull();
    });

    it('scrubs instead when the second press drags away', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      press(plot, X.Feb);
      drag(plot, X.Mar);
      lift(plot, X.Mar);
      expect(shown()).toBe('Mar5');
    });

    it('moves the kept selection on a press on another column', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      tap(plot, X.Jan);
      expect(shown()).toBe('Jan3');
    });

    it('lets the card take presses only while a selection is kept', () => {
      const {plot} = renderChart();
      press(plot, X.Feb);
      const host = cardFor()!.parentElement!;
      expect(getComputedStyle(host).getPropertyValue('pointer-events')).toBe(
        'none',
      );
      lift(plot, X.Feb);
      expect(getComputedStyle(host).getPropertyValue('pointer-events')).toBe(
        'auto',
      );
    });
  });

  describe('one kept selection per page', () => {
    function twoCharts() {
      const a = document.body.appendChild(document.createElement('div'));
      const b = document.body.appendChild(document.createElement('div'));
      restore.push(() => {
        a.remove();
        b.remove();
      });
      return {a: renderChart({}, a), b: renderChart({}, b)};
    }

    it('ends the kept selection on one chart when a press starts on another', () => {
      const {a, b} = twoCharts();
      tap(a.plot, X.Feb);
      press(b.plot, X.Jan);
      expect(shown(a.container)).toBeNull();
      expect(shown(b.container)).toBe('Jan3');
    });

    it('keeps the selection lifted last when two contacts overlap', () => {
      const {a, b} = twoCharts();
      press(a.plot, X.Feb);
      press(b.plot, X.Jan, {pointerId: 2});
      lift(b.plot, X.Jan, {pointerId: 2});
      lift(a.plot, X.Feb);
      expect(shown(a.container)).toBe('Feb7');
      expect(shown(b.container)).toBeNull();
    });

    it('keeps a chart active, not kept, while its new contact is down', () => {
      const {a, b} = twoCharts();
      tap(a.plot, X.Feb);
      press(a.plot, X.Jan);
      expect(shown(a.container)).toBe('Jan3');
      // While active, the card is not the kept card that takes presses.
      const host = cardFor(a.container)!.parentElement!;
      expect(getComputedStyle(host).getPropertyValue('pointer-events')).toBe(
        'none',
      );
      press(b.plot, X.Mar, {pointerId: 2});
      expect(shown(a.container)).toBe('Jan3');
      expect(shown(b.container)).toBe('Mar5');
      lift(b.plot, X.Mar, {pointerId: 2});
      lift(a.plot, X.Jan);
      expect(shown(a.container)).toBe('Jan3');
      expect(shown(b.container)).toBeNull();
      expect(getComputedStyle(host).getPropertyValue('pointer-events')).toBe(
        'auto',
      );
    });

    it('releases its dismissal when a chart unmounts with a kept selection', async () => {
      const added = vi.spyOn(document, 'addEventListener');
      const removed = vi.spyOn(document, 'removeEventListener');
      try {
        const {plot, unmount} = renderChart();
        tap(plot, X.Feb);
        const watching = (spy: typeof added) =>
          spy.mock.calls.filter(
            ([type]) => type === 'scroll' || type.startsWith('pointer'),
          );
        // Each listener this chart's kept selection added, by type and
        // function, so a removal by another chart cannot stand in for it.
        const mine = watching(added);
        expect(mine.length).toBeGreaterThan(0);
        unmount();
        // The release runs in a microtask after the unmount commit.
        await act(async () => {});
        for (const [type, listener] of mine) {
          expect(
            watching(removed).some(
              ([removedType, removedListener]) =>
                removedType === type && removedListener === listener,
            ),
            `${type} listener released`,
          ).toBe(true);
        }
        // A press after unmount reaches no disposed chart.
        expect(() => fireEvent.pointerDown(document.body, TOUCH)).not.toThrow();
      } finally {
        added.mockRestore();
        removed.mockRestore();
      }
    });
  });

  it('selects and keeps a heatmap cell from a tap', () => {
    // Three hours by two days on the 528 by 244 plot: 176 by 122 px steps.
    const cells = [
      {hour: '9', day: 'Mon', v: 1},
      {hour: '10', day: 'Mon', v: 2},
      {hour: '11', day: 'Mon', v: 3},
      {hour: '9', day: 'Tue', v: 4},
      {hour: '10', day: 'Tue', v: 5},
      {hour: '11', day: 'Tue', v: 6},
    ];
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as unknown as typeof getContext;
    restore.push(() => {
      HTMLCanvasElement.prototype.getContext = getContext;
    });
    const {plot} = renderChart({
      data: cells,
      xKey: 'hour',
      series: [
        heatmapGL({
          xKey: 'hour',
          yKey: 'day',
          valueKey: 'v',
          colorRange: ['#ffffff', '#000000'],
        }),
      ],
    });
    fireEvent.pointerDown(plot, {clientX: 264, clientY: 183, ...TOUCH});
    expect(shown()).toBe('10Tue5');
    fireEvent.pointerUp(plot, {
      clientX: 264,
      clientY: 183,
      ...TOUCH,
      buttons: 0,
    });
    fireEvent.pointerLeave(plot, {pointerType: 'touch'});
    expect(shown()).toBe('10Tue5');
    expect(
      document.querySelectorAll('svg[aria-hidden="true"] rect'),
    ).toHaveLength(1);
    fireEvent.keyDown(document, {key: 'Escape'});
    expect(shown()).toBeNull();
    expect(
      document.querySelectorAll('svg[aria-hidden="true"] rect'),
    ).toHaveLength(0);
  });

  describe('pen buttons', () => {
    const HOVER = {pointerType: 'pen', buttons: 0, pressure: 0};

    it('lets a hovering pen replace a kept touch selection, and clears on leave', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      fireEvent.pointerMove(plot, {clientX: X.Jan, clientY: 50, ...HOVER});
      expect(shown()).toBe('Jan3');
      fireEvent.pointerLeave(plot, {pointerType: 'pen'});
      expect(shown()).toBeNull();
    });

    it('keeps a kept selection while a pen in contact moves', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      fireEvent.pointerMove(plot, {
        clientX: X.Jan,
        clientY: 50,
        pointerType: 'pen',
        buttons: 1,
        pressure: 0.4,
      });
      expect(shown()).toBe('Feb7');
    });

    it('starts no selection from a press of the barrel button alone', () => {
      const {plot} = renderChart();
      fireEvent.pointerMove(plot, {clientX: X.Feb, clientY: 50, ...HOVER});
      expect(shown()).toBe('Feb7');
      press(plot, X.Feb, {pointerType: 'pen', buttons: 2, pressure: 0.5});
      lift(plot, X.Feb, {pointerType: 'pen', buttons: 0, pressure: 0});
      expect(shown()).toBeNull();
    });

    it('keeps a pen tip selection after the lift, whose buttons read 0', () => {
      const {plot} = renderChart();
      press(plot, X.Mar, {pointerType: 'pen', buttons: 1, pressure: 0.6});
      lift(plot, X.Mar, {pointerType: 'pen', buttons: 0, pressure: 0});
      expect(shown()).toBe('Mar5');
    });

    it('ends on the cancel of the pen that started it, not of another pointer', () => {
      const {plot} = renderChart();
      press(plot, X.Feb, {pointerType: 'pen', buttons: 1, pressure: 0.6});
      fireEvent.pointerCancel(plot, {pointerType: 'pen', pointerId: 7});
      expect(shown()).toBe('Feb7');
      fireEvent.pointerCancel(plot, {pointerType: 'pen'});
      expect(shown()).toBeNull();
    });
  });

  describe('mouse and hovering pen', () => {
    it('still hovers and clears on leave', () => {
      const {plot} = renderChart();
      fireEvent.pointerMove(plot, {
        clientX: X.Feb,
        clientY: 50,
        pointerType: 'mouse',
      });
      expect(shown()).toBe('Feb7');
      fireEvent.pointerLeave(plot, {pointerType: 'mouse'});
      expect(shown()).toBeNull();
    });

    it('replaces a kept touch selection with the hovered column', () => {
      const {plot} = renderChart();
      tap(plot, X.Feb);
      fireEvent.pointerMove(plot, {
        clientX: X.Jan,
        clientY: 50,
        pointerType: 'mouse',
      });
      expect(shown()).toBe('Jan3');
      fireEvent.pointerLeave(plot, {pointerType: 'mouse'});
      expect(shown()).toBeNull();
    });
  });
});

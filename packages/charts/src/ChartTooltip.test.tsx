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
import {describe, it, expect, expectTypeOf, vi, type Mock} from 'vitest';
import {render, act, within} from '@testing-library/react';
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
import {useCalendarSystem} from '@astryxdesign/core/internal/calendar-system';
import {
  ChartPointModeContext,
  ChartProvider,
  ChartThemeCornerContext,
  ChartValueTextContext,
} from './ChartContext';
import {bar, cornerRadius} from './marks/bar';
import {heatmapGL} from './marks/heatmapGL';
import {line} from './marks/line';
import {referenceLine} from './marks/referenceLine';
import {streamGL} from './marks/streamGL';
import {groupedStacks, stackSections} from './stackSections';
import type * as StackSectionsModule from './stackSections';
import type {TooltipSeriesValue} from './tooltip';

// Wraps the real planner so a test can count how often the tooltip runs it.
vi.mock('./stackSections', async importOriginal => {
  const actual = await importOriginal<typeof StackSectionsModule>();
  return {
    ...actual,
    groupedStacks: vi.fn(actual.groupedStacks),
    stackSections: vi.fn(actual.stackSections),
  };
});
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

describe('ChartTooltip grouped-stack rows', () => {
  const CATS = ['Jan', 'Feb', 'Mar'];
  const point = (i: number): ResolvedPoint => ({
    px: 50 + 200 * i,
    py: 80,
    py0: 200,
    dataIndex: i,
  });

  /**
   * Lays the series out as computeLayout would and renders a custom card.
   * `chart` is the chart's own series list when it differs from the shown
   * series; Chart passes it to its tooltip as ChartPointModeContext does.
   */
  function renderRows(series: SeriesDef[], chart: SeriesDef[] = series) {
    const data = CATS.map((month, i) => {
      const datum: Record<string, unknown> = {month};
      chart.forEach((s, j) => {
        datum[s.dataKeys[0]] = 10 * j + i;
      });
      return datum;
    });
    const resolved = new Map<string, ResolvedPoint[]>();
    chart.forEach((s, j) => {
      s._uid = `${j}:${s.key}`;
      resolved.set(
        s._uid,
        CATS.map((_, i) => point(i)),
      );
    });
    const harness = makeHarness({data, resolved});
    const renderFn = vi.fn((_x: unknown, _rows: TooltipSeriesValue[]) => (
      <span>custom body</span>
    ));
    const {unmount} = render(
      <ChartHarness ctx={harness.ctx}>
        <ChartPointModeContext.Provider
          value={{series: chart, inputRef: {current: null}}}>
          <svg ref={harness.ctx.svgRef}>
            <g>
              <ChartTooltip series={series} render={renderFn} />
            </g>
          </svg>
        </ChartPointModeContext.Provider>
      </ChartHarness>,
    );
    harness.dispatch(hoverAt(1));
    const rows = renderFn.mock.calls.at(-1)?.[1] ?? [];
    return {harness, rows, unmount};
  }

  const fields = (rows: TooltipSeriesValue[]) =>
    rows.map(row => [row.key, Object.hasOwn(row, 'stack') ? row.stack : '-']);

  it('gives each bar of a grouped stack its stack name and keeps the series order', () => {
    const {rows} = renderRows([
      bar('a1', {group: 'years', stack: '2025'}),
      bar('b1', {group: 'years', stack: '2026'}),
      bar('a2', {group: 'years', stack: '2025'}),
      bar('b2', {group: 'years', stack: '2026'}),
    ]);
    expect(fields(rows)).toEqual([
      ['a1', '2025'],
      ['b1', '2026'],
      ['a2', '2025'],
      ['b2', '2026'],
    ]);
  });

  it('passes a stack name as written, code ids and spacing included', () => {
    const {rows} = renderRows([
      bar('a', {group: 'g', stack: 'lastYear'}),
      bar('b', {group: 'g', stack: ' This Year '}),
    ]);
    expect(fields(rows)).toEqual([
      ['a', 'lastYear'],
      ['b', ' This Year '],
    ]);
  });

  it('gives no stack to an unstacked bar in the group or to a line', () => {
    const {rows} = renderRows([
      line('target'),
      bar('a', {group: 'g', stack: 's1'}),
      bar('solo', {group: 'g'}),
      bar('b', {group: 'g', stack: 's2'}),
    ]);
    expect(fields(rows)).toEqual([
      ['target', '-'],
      ['a', 's1'],
      ['solo', '-'],
      ['b', 's2'],
    ]);
  });

  it.each([
    ['a single stack', [bar('a', {stack: 's'}), bar('b', {stack: 's'})]],
    [
      'stacks without a group',
      [bar('a', {stack: 's1'}), bar('b', {stack: 's2'})],
    ],
    [
      'grouped bars without stacks',
      [bar('a', {group: 'g'}), bar('b', {group: 'g'})],
    ],
    [
      'a group whose bars use one stack name',
      [bar('a', {group: 'g', stack: 's'}), bar('b', {group: 'g', stack: 's'})],
    ],
  ])('gives no row a stack on %s', (_name, series) => {
    const {rows} = renderRows(series);
    expect(rows).toHaveLength(2);
    expect(rows.some(row => Object.hasOwn(row, 'stack'))).toBe(false);
  });

  it('decides grouped stacks from the shown series only', () => {
    const a = bar('a', {group: 'g', stack: 's1'});
    const b = bar('b', {group: 'g', stack: 's1'});
    const c = bar('c', {group: 'g', stack: 's2'});
    // The chart draws a second stack, but the tooltip shows only the first.
    const {rows} = renderRows([a, b], [a, b, c]);
    expect(rows.map(row => row.key)).toEqual(['a', 'b']);
    expect(rows.some(row => Object.hasOwn(row, 'stack'))).toBe(false);
  });

  it('plans the stacks once, not on every pointer move', () => {
    const series = [
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
    ];
    const plan = vi.mocked(groupedStacks);
    plan.mockClear();
    const {harness} = renderRows(series);
    const calls = plan.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    harness.dispatch(hoverAt(2));
    harness.dispatch(hoverAt(0));
    harness.dispatch(hoverAt(0));
    expect(plan.mock.calls.length).toBe(calls);
  });

  /** A valid bar series built by hand, without bar(). */
  const handBar = (key: string, layout: SeriesDef['layout']) =>
    makeSeries({type: 'bar', key, dataKeys: [key], label: key, layout});

  it('gives hand-built bars of a grouped stack their stack name', () => {
    const {rows} = renderRows([
      handBar('a', {group: 'g', stack: 's1'}),
      handBar('b', {group: 'g', stack: 's2'}),
      handBar('solo', {group: 'g'}),
    ]);
    expect(fields(rows)).toEqual([
      ['a', 's1'],
      ['b', 's2'],
      ['solo', '-'],
    ]);
  });

  it('treats hand-built bars and bar() bars of one group alike', () => {
    const {rows} = renderRows([
      bar('a', {group: 'g', stack: 's1'}),
      handBar('b', {group: 'g', stack: 's2'}),
    ]);
    expect(fields(rows)).toEqual([
      ['a', 's1'],
      ['b', 's2'],
    ]);
  });

  it('types the row stack as an optional string', () => {
    expectTypeOf<TooltipSeriesValue['stack']>().toEqualTypeOf<
      string | undefined
    >();
  });

  /** Deterministic PRNG, so a failing seed reproduces. */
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

  it('matches generated charts whose stacks are known by construction', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rnd = seededRandom(seed);
      const pick = (n: number) => Math.floor(rnd() * n);
      // Each generated series records the stack its row must carry, decided
      // when the chart is built: a bar of a group with two or more stacks.
      const built: Array<{series: SeriesDef; stack: string | undefined}> = [];
      const groups = 1 + pick(2);
      for (let g = 0; g < groups; g++) {
        const stackCount = 1 + pick(4);
        for (let k = 0; k < stackCount; k++) {
          const segments = 1 + pick(3);
          for (let j = 0; j < segments; j++) {
            const name = `g${g}s${k}`;
            built.push({
              series: bar(`${name}x${j}`, {group: `g${g}`, stack: name}),
              stack: stackCount > 1 ? name : undefined,
            });
          }
        }
        for (let u = pick(2); u > 0; u--) {
          built.push({
            series: bar(`g${g}u${u}`, {group: `g${g}`}),
            stack: undefined,
          });
        }
      }
      for (let l = pick(3); l > 0; l--) {
        built.push({series: line(`line${l}`), stack: undefined});
      }
      // Shuffle into a random series order.
      for (let i = built.length - 1; i > 0; i--) {
        const j = pick(i + 1);
        [built[i], built[j]] = [built[j], built[i]];
      }
      const {rows, unmount} = renderRows(built.map(b => b.series));
      expect(fields(rows), `seed ${seed}`).toEqual(
        built.map(b => [b.series.key, b.stack ?? '-']),
      );
      unmount();
    }
  });
});

describe('ChartTooltip grouped-stack sections', () => {
  const englishCatalog = JSON.parse(
    readFileSync(join(__dirname, '../../core/locales/en.json'), 'utf8'),
  ) as Record<string, {defaultMessage: string}>;
  const NO_DATA = englishCatalog['@astryx.chart.noData'].defaultMessage;
  const CATS = ['Jan', 'Feb', 'Mar'];

  /**
   * Renders the default card for the series at Feb. Each series reads its own
   * key; `values` overrides a series' Feb value. `chart` is the chart's own
   * series list when it differs from the shown series.
   */
  function renderCard(
    series: SeriesDef[],
    {
      values = {},
      chart,
      props = {},
    }: {
      values?: Record<string, unknown>;
      chart?: SeriesDef[];
      props?: React.ComponentProps<typeof ChartTooltip>;
    } = {},
  ) {
    const all = chart ?? series;
    const data = CATS.map((month, i) => {
      const datum: Record<string, unknown> = {month};
      all.forEach((s, j) => {
        datum[s.dataKeys[0]] =
          i === 1 && s.key in values ? values[s.key] : 10 * j + i;
      });
      return datum;
    });
    const resolved = new Map<string, ResolvedPoint[]>();
    all.forEach((s, j) => {
      s._uid = `${j}:${s.key}`;
      resolved.set(
        s._uid,
        CATS.map((_, i) => ({
          px: 50 + 200 * i,
          py: 80,
          py0: 200,
          dataIndex: i,
        })),
      );
    });
    const harness = makeHarness({data, resolved});
    const tooltip = <ChartTooltip series={series} {...props} />;
    const view = render(
      <ChartHarness ctx={harness.ctx}>
        <ChartPointModeContext.Provider
          value={{series: all, inputRef: {current: null}}}>
          <svg ref={harness.ctx.svgRef}>
            <g>{tooltip}</g>
          </svg>
        </ChartPointModeContext.Provider>
      </ChartHarness>,
    );
    harness.dispatch(hoverAt(1));
    return {harness, ...view};
  }

  /** The card's rows list: the element after the x heading. */
  const rowList = () =>
    within(card()).getByText('Feb').parentElement!.children[1] as HTMLElement;
  const rowText = (row: Element) =>
    `${row.children[1].textContent} ${row.children[2].textContent}`;

  /**
   * The card as [heading, row texts] per section, or null for the flat card.
   * The sections list is the one at the wider section gap (cardStyle FR2).
   */
  function sections(): Array<[string | null, string[]]> | null {
    const list = rowList();
    if (getComputedStyle(list).rowGap !== 'var(--spacing-3)') {
      return null;
    }
    return Array.from(list.children).map(section => {
      const items = Array.from(section.children);
      const heading =
        items[0]?.children.length === 0 ? items.shift()!.textContent : null;
      return [heading, items.map(rowText)];
    });
  }

  /** A valid bar series built by hand, without bar(). */
  const handBar = (key: string, layout: SeriesDef['layout']) =>
    makeSeries({type: 'bar', key, dataKeys: [key], label: key, layout});

  it('shows one section per stack, headed by its name, in series order', () => {
    renderCard([
      bar('a1', {group: 'years', stack: '2025'}),
      bar('a2', {group: 'years', stack: '2025'}),
      bar('b1', {group: 'years', stack: '2026'}),
      bar('b2', {group: 'years', stack: '2026'}),
    ]);
    expect(sections()).toEqual([
      ['2025', ['a1 1', 'a2 11']],
      ['2026', ['b1 21', 'b2 31']],
    ]);
  });

  it('shows three stacks of one group in slot order', () => {
    renderCard([
      bar('c', {group: 'g', stack: 's3'}),
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
    ]);
    expect(sections()).toEqual([
      ['s3', ['c 1']],
      ['s1', ['a 11']],
      ['s2', ['b 21']],
    ]);
  });

  it('collects interleaved series by stack and keeps each stack in series order', () => {
    renderCard([
      bar('a1', {group: 'g', stack: 'A'}),
      bar('b1', {group: 'g', stack: 'B'}),
      bar('a2', {group: 'g', stack: 'A'}),
      bar('b2', {group: 'g', stack: 'B'}),
    ]);
    expect(sections()).toEqual([
      ['A', ['a1 1', 'a2 21']],
      ['B', ['b1 11', 'b2 31']],
    ]);
  });

  it('gives an unstacked bar of the group its own section, with no heading, in its slot', () => {
    renderCard([
      bar('a', {group: 'g', stack: 's1'}),
      bar('solo', {group: 'g'}),
      bar('b', {group: 'g', stack: 's2'}),
    ]);
    expect(sections()).toEqual([
      ['s1', ['a 1']],
      [null, ['solo 11']],
      ['s2', ['b 21']],
    ]);
  });

  it.each([
    ['a single stack', [bar('a', {stack: 's'}), bar('b', {stack: 's'})]],
    [
      'stacks without a group',
      [bar('a', {stack: 's1'}), bar('b', {stack: 's2'})],
    ],
    [
      'grouped bars without stacks',
      [bar('a', {group: 'g'}), bar('b', {group: 'g'})],
    ],
    [
      'a group whose bars use one stack name',
      [bar('a', {group: 'g', stack: 's'}), bar('b', {group: 'g', stack: 's'})],
    ],
    [
      'empty stack names',
      [bar('a', {group: 'g', stack: ''}), bar('b', {group: 'g', stack: 's'})],
    ],
  ])('keeps the flat card on %s', (_name, series) => {
    renderCard(series);
    expect(sections()).toBeNull();
    expect(Array.from(rowList().children).map(rowText)).toEqual([
      'a 1',
      'b 11',
    ]);
  });

  it.each([
    ['before', ['a', 'x']],
    ['after', ['x', 'a']],
  ])(
    'keeps an unstacked bar whose key is a stack name apart from that stack, declared %s it',
    (_name, order) => {
      const bars: Record<string, SeriesDef> = {
        a: handBar('a', {group: 'g', stack: 'x'}),
        x: handBar('x', {group: 'g'}),
      };
      renderCard([
        ...order.map(key => bars[key]),
        handBar('b', {group: 'g', stack: 'y'}),
      ]);
      const value = (key: string) => `${key} ${10 * order.indexOf(key) + 1}`;
      // Both stand in the slot named x; each keeps its own section, in series order.
      expect(sections()).toEqual([
        ...order.map((key): [string | null, string[]] =>
          key === 'a' ? ['x', [value('a')]] : [null, [value('x')]],
        ),
        ['y', ['b 21']],
      ]);
    },
  );

  it('gives each bar with an empty stack name its own section in a grouped stack', () => {
    renderCard([
      handBar('a', {group: 'g', stack: 'A'}),
      handBar('e1', {group: 'g', stack: ''}),
      handBar('e2', {group: 'g', stack: ''}),
      handBar('b', {group: 'g', stack: 'B'}),
    ]);
    expect(sections()).toEqual([
      ['A', ['a 1']],
      [null, ['e1 11']],
      [null, ['e2 21']],
      ['B', ['b 31']],
    ]);
  });

  it('numbers the sections among the shown stacks, not among every slot of the chart', () => {
    const chart = Array.from({length: 1000}, (_, i) =>
      bar(`k${i}`, {group: 'g', stack: `s${i}`}),
    );
    const places = groupedStacks([chart[999], chart[998]], chart);
    expect(places?.get(chart[998])).toEqual(['g', 0, 's998']);
    expect(places?.get(chart[999])).toEqual(['g', 1, 's999']);
    expect(places?.size).toBe(2);
  });

  it.each([
    ['a year', '2025'],
    ['a code identifier', 'lastYear'],
    ['leading spaces and mixed case', '  This YEAR'],
    ['a right-to-left name', 'السنة الماضية'],
  ])('shows %s as the heading, as written', (_name, stack) => {
    renderCard([
      bar('a', {group: 'g', stack}),
      bar('b', {group: 'g', stack: 'other'}),
    ]);
    expect(sections()?.[0][0]).toBe(stack);
  });

  it('keeps a line before the bars above the sections and one after them below', () => {
    renderCard([
      line('before'),
      bar('a', {group: 'g', stack: 's1'}),
      line('middle'),
      bar('b', {group: 'g', stack: 's2'}),
      line('after'),
    ]);
    expect(sections()).toEqual([
      [null, ['before 1']],
      ['s1', ['a 11']],
      ['s2', ['b 31']],
      [null, ['middle 21', 'after 41']],
    ]);
  });

  it('shows two grouped stacks each with their own sections', () => {
    renderCard([
      bar('a', {group: 'g1', stack: 'x'}),
      bar('c', {group: 'g2', stack: 'p'}),
      bar('b', {group: 'g1', stack: 'y'}),
      bar('d', {group: 'g2', stack: 'q'}),
    ]);
    expect(sections()).toEqual([
      ['x', ['a 1']],
      ['y', ['b 21']],
      ['p', ['c 11']],
      ['q', ['d 31']],
    ]);
  });

  it('shows missing, non-finite and formatted values as the flat card does, with no total', () => {
    renderCard(
      [
        bar('a', {group: 'g', stack: 's1'}),
        bar('b', {group: 'g', stack: 's1'}),
        bar('c', {group: 'g', stack: 's2', formatValue: v => `${String(v)} u`}),
      ],
      {values: {a: null, b: Number.NaN}},
    );
    expect(sections()).toEqual([
      ['s1', [`a ${NO_DATA}`, 'b NaN']],
      ['s2', ['c 21 u']],
    ]);
  });

  it('shows a section whose rows all have no value', () => {
    renderCard(
      [
        bar('a', {group: 'g', stack: 's1'}),
        bar('b', {group: 'g', stack: 's2'}),
      ],
      {values: {a: undefined}},
    );
    expect(sections()).toEqual([
      ['s1', [`a ${NO_DATA}`]],
      ['s2', ['b 11']],
    ]);
  });

  it('sections hand-built bars and bars from bar() alike', () => {
    renderCard([
      handBar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
      handBar('c', {group: 'g', stack: 's1'}),
    ]);
    expect(sections()).toEqual([
      ['s1', ['a 1', 'c 21']],
      ['s2', ['b 11']],
    ]);
  });

  it('sections a chart whose bars are all built by hand', () => {
    renderCard([
      handBar('a', {group: 'g', stack: 's1'}),
      handBar('b', {group: 'g', stack: 's2'}),
    ]);
    expect(sections()).toEqual([
      ['s1', ['a 1']],
      ['s2', ['b 11']],
    ]);
  });

  it('orders a composed tooltip by the chart band and sections only the shown stacks', () => {
    const chart = [
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
      bar('c', {group: 'g', stack: 's3'}),
    ];
    // The tooltip lists s3 before s1; the band order still decides.
    renderCard([chart[2], chart[0]], {chart});
    expect(sections()).toEqual([
      ['s1', ['a 1']],
      ['s3', ['c 21']],
    ]);
  });

  it('keeps the flat card when the shown series hold one stack of a grouped stack', () => {
    const chart = [
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
    ];
    renderCard([chart[0]], {chart});
    expect(sections()).toBeNull();
  });

  it('shows the same sections without a hover indicator', () => {
    renderCard(
      [
        bar('a', {group: 'g', stack: 's1'}),
        bar('b', {group: 'g', stack: 's2'}),
      ],
      {props: {hoverIndicator: false}},
    );
    expect(sections()).toEqual([
      ['s1', ['a 1']],
      ['s2', ['b 11']],
    ]);
  });

  it('builds the sections once per category, not on every pointer move', () => {
    const build = vi.mocked(stackSections);
    build.mockClear();
    const {harness} = renderCard([
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
    ]);
    const calls = build.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    harness.dispatch({...hoverAt(1), x: hoverAt(1).x + 3});
    harness.dispatch(hoverAt(1));
    expect(build.mock.calls.length).toBe(calls);
    harness.dispatch(hoverAt(2));
    expect(build.mock.calls.length).toBeGreaterThan(calls);
  });

  it('gives a custom render the flat rows, not the sections', () => {
    const renderFn = vi.fn((_x: unknown, rows: TooltipSeriesValue[]) => (
      <span>{rows.map(row => row.key).join(',')}</span>
    ));
    renderCard(
      [
        bar('a1', {group: 'g', stack: 'A'}),
        bar('b1', {group: 'g', stack: 'B'}),
        bar('a2', {group: 'g', stack: 'A'}),
      ],
      {props: {render: renderFn}},
    );
    expect(within(card()).getByText('a1,b1,a2')).toBeTruthy();
  });

  it('draws each section row as the flat card draws that series row', () => {
    const rowOf = (key: string) =>
      Array.from(card().querySelectorAll('*')).find(
        el => el.children.length === 3 && el.children[1].textContent === key,
      )?.outerHTML;
    const sectioned = renderCard([
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
    ]);
    expect(sections()).not.toBeNull();
    const inSection = rowOf('a');
    sectioned.unmount();
    renderCard([
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's1'}),
    ]);
    expect(sections()).toBeNull();
    expect(inSection).toBeDefined();
    expect(inSection).toBe(rowOf('a'));
  });

  it('adds no role or focus stop, and reads each heading before its rows', () => {
    renderCard([
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's2'}),
    ]);
    expect(sections()?.map(([heading]) => heading)).toEqual(['s1', 's2']);
    expect(card().querySelectorAll('[tabindex], [role]')).toHaveLength(0);
    const text = card().textContent ?? '';
    expect(text.indexOf('s1')).toBeLessThan(text.indexOf('a1'));
    expect(text.indexOf('s2')).toBeLessThan(text.indexOf('b11'));
    expect(text.indexOf('a1')).toBeLessThan(text.indexOf('s2'));
  });

  it('spaces sections and headings with the card-style gaps and type', () => {
    renderCard([
      bar('a', {group: 'g', stack: 's1'}),
      bar('b', {group: 'g', stack: 's1'}),
      bar('c', {group: 'g', stack: 's2'}),
      line('after'),
    ]);
    const list = rowList();
    const content = list.parentElement as HTMLElement;
    expect(getComputedStyle(content).rowGap).toBe('var(--spacing-2)');
    // Between sections, and between the sections and the row outside them.
    expect(getComputedStyle(list).rowGap).toBe('var(--spacing-3)');
    expect(list.children).toHaveLength(3);
    for (const section of Array.from(list.children)) {
      expect(getComputedStyle(section).rowGap).toBe('var(--spacing-2)');
    }
    const heading = getComputedStyle(within(card()).getByText('s1'));
    expect(heading.fontSize).toBe('var(--text-supporting-size)');
    expect(heading.lineHeight).toBe('var(--text-supporting-leading)');
    expect(heading.fontWeight).toBe('var(--font-weight-semibold)');
    expect(heading.color).toBe('var(--color-text-secondary)');
  });

  /** Deterministic PRNG, so a failing seed reproduces. */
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

  /**
   * The expected card, from the series list alone: for each row in series
   * order, a grouped-stack row stands at its group's first row, after the
   * group's lower slots; other rows stand where they are.
   */
  function expectedSections(series: SeriesDef[]) {
    const groupOf = (s: SeriesDef) => {
      const {group} = s.layout;
      if (s.type !== 'bar' || !group) {
        return undefined;
      }
      const names = new Set(
        series
          .filter(
            o => o.type === 'bar' && o.layout.group === group && o.layout.stack,
          )
          .map(o => o.layout.stack),
      );
      return names.size > 1 ? group : undefined;
    };
    const slotOf = (s: SeriesDef) => {
      const slots: string[] = [];
      for (const o of series) {
        const slot = o.layout.stack ?? o.key;
        if (
          o.type === 'bar' &&
          o.layout.group === s.layout.group &&
          !slots.includes(slot)
        ) {
          slots.push(slot);
        }
      }
      return slots.indexOf(s.layout.stack ?? s.key);
    };
    const firstOf = (group: string) =>
      series.findIndex(o => groupOf(o) === group);
    // A stack is one section; each unstacked bar is its own, in its slot.
    // Layout stacks a bar whose stack name is not empty; its slot is
    // `stack ?? key`. A stack is one section; every other bar is its own.
    const identity = (s: SeriesDef) =>
      s.layout.stack ? `stack:${s.layout.stack}` : `bar:${s.key}`;
    const firstOfIdentity = (s: SeriesDef) =>
      series.findIndex(
        o => groupOf(o) === groupOf(s) && identity(o) === identity(s),
      );
    const keyed = series.map((s, i) => {
      const group = groupOf(s);
      return {
        s,
        i,
        at: group ? firstOf(group) : i,
        slot: group ? slotOf(s) : -1,
        first: group ? firstOfIdentity(s) : i,
        group,
      };
    });
    keyed.sort(
      (x, y) =>
        x.at - y.at || x.slot - y.slot || x.first - y.first || x.i - y.i,
    );
    const out: Array<[string | null, string[], string]> = [];
    for (const {s, i, group, slot} of keyed) {
      const id = group ? `${group}/${slot}/${identity(s)}` : 'outside';
      const text = `${s.key} ${10 * i + 1}`;
      const last = out.at(-1);
      if (last && last[2] === id) {
        last[1].push(text);
      } else {
        out.push([group && s.layout.stack ? s.layout.stack : null, [text], id]);
      }
    }
    return keyed.some(k => k.group) ? out.map(([h, rows]) => [h, rows]) : null;
  }

  it('matches generated charts against an order computed from the series list', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const rnd = seededRandom(seed);
      const pick = (n: number) => Math.floor(rnd() * n);
      const series: SeriesDef[] = [];
      for (let g = 0, groups = 1 + pick(2); g < groups; g++) {
        const stacks = 1 + pick(4);
        // In the first group, stack names include a lone space and a
        // number-like name.
        const nameOf = (k: number) =>
          g === 0 && k === 1 ? ' ' : g === 0 && k === 2 ? '0' : `g${g}s${k}`;
        for (let k = 0; k < stacks; k++) {
          for (let j = 0, segments = 1 + pick(3); j < segments; j++) {
            series.push(
              bar(`g${g}s${k}x${j}`, {group: `g${g}`, stack: nameOf(k)}),
            );
          }
        }
        for (let u = pick(3); u > 0; u--) {
          // Sometimes the key is a stack name, so both stand in one slot.
          const key = pick(2) ? nameOf(pick(stacks)) : `g${g}u${u}`;
          // An unstacked bar has no stack name, a null one or an empty one.
          const stack = [undefined, null, ''][pick(3)] as string | undefined;
          if (!series.some(s => s.key === key)) {
            series.push(bar(key, {group: `g${g}`, stack}));
          }
        }
      }
      for (let l = pick(3); l > 0; l--) {
        series.push(line(`line${l}`));
      }
      for (let i = series.length - 1; i > 0; i--) {
        const j = pick(i + 1);
        [series[i], series[j]] = [series[j], series[i]];
      }
      const {unmount} = renderCard(series);
      expect(sections(), `seed ${seed}`).toEqual(expectedSections(series));
      unmount();
    }
  }, 120_000);
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/webglSeriesColor.test.tsx
 * @input dotGL, dotGLInteractive and streamGL with a range of color strings;
 *   Chart with a fake WebGL context
 * @output Tests that a WebGL series takes its color option as its static color
 *   only for #RGB or #RRGGBB, and that the legend, tooltip rows, hover ring,
 *   point highlight, palette slots and the color passed to WebGL follow
 * @position Colocated test for the static series color of the WebGL marks
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act, fireEvent} from '@testing-library/react';
import {Theme, defineTheme} from '@astryxdesign/core';
import {Chart} from '../Chart';
import {useChart} from '../ChartContext';
import type {ChartContext, SeriesDef} from '../types';
import type {TooltipSeriesValue} from '../tooltip';
import {deriveLegendItems} from '../legend';
import {dotGL} from './dotGL';
import {dotGLInteractive} from './dotGLInteractive';
import {streamGL, type StreamGLHandle} from './streamGL';
import {line} from './line';
import {dot} from './dot';
import {referenceLine} from './referenceLine';

type Factory = (color: string) => SeriesDef;

const FACTORIES: ReadonlyArray<[string, Factory]> = [
  ['dotGL', color => dotGL('v', {color})],
  ['dotGLInteractive', color => dotGLInteractive('v', {color})],
  ['streamGL', color => streamGL({color})],
];

const QUALIFYING = ['#3b82f6', '#3B82F6', '#abc', '#ABC', '#0f0'];

const NOT_QUALIFYING: ReadonlyArray<[string, string]> = [
  ['a hex color without #', '3b82f6'],
  ['#RGBA', '#abcd'],
  ['#RRGGBBAA', '#3b82f6ff'],
  ['5 hex digits after #', '#12345'],
  ['7 hex digits after #', '#1234567'],
  ['a non-hex digit', '#12345g'],
  ['a leading space', ' #abc'],
  ['a trailing space', '#abc '],
  ['a trailing newline', '#abc\n'],
  ['a CSS variable', 'var(--color-accent)'],
  ['an rgb() color', 'rgb(1, 2, 3)'],
  ['an empty string', ''],
];

// glStaticColor classifies the string; the factories only forward it. So every
// string runs on dotGL, and each other factory gets one accepted and one
// rejected string.
describe('dotGL static color', () => {
  it.each(QUALIFYING)('takes %s as its static color', color => {
    expect(dotGL('v', {color}).color).toBe(color);
  });

  it.each(NOT_QUALIFYING)('has no static color for %s', (_label, color) => {
    expect(dotGL('v', {color}).color).toBeUndefined();
  });
});

describe.each(FACTORIES.slice(1))('%s static color', (_, make) => {
  it.each(['#3b82f6', '#3B82F6', '#abc'])(
    'takes %s as its static color',
    color => {
      expect(make(color).color).toBe(color);
    },
  );

  it('has no static color for a hex color without #', () => {
    expect(make('3b82f6').color).toBeUndefined();
  });
});

// ─── Chart ───────────────────────────────────────────────────────────────

interface GLRecord {
  color: number[] | null;
  opacity: number | null;
}

const glRecords: GLRecord[] = [];

function fakeGL(canvas: HTMLCanvasElement) {
  const record: GLRecord = {color: null, opacity: null};
  glRecords.push(record);
  const locations = new Map<unknown, string>();
  const overrides: Record<string, unknown> = {
    isContextLost: () => false,
    getExtension: () => null,
    createShader: () => ({}),
    createProgram: () => ({}),
    createBuffer: () => ({}),
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getError: () => 0,
    getUniformLocation: (_program: unknown, name: string) => {
      const location = {name};
      locations.set(location, name);
      return location;
    },
    uniform3f: (location: unknown, r: number, g: number, b: number) => {
      if (locations.get(location) === 'u_color') {
        record.color = [r, g, b];
      }
    },
    uniform1f: (location: unknown, value: number) => {
      if (locations.get(location) === 'u_opacity') {
        record.opacity = value;
      }
    },
    canvas,
  };
  return new Proxy(overrides, {
    get(target, property) {
      if (typeof property !== 'string') {
        return undefined;
      }
      if (property in target) {
        return target[property];
      }
      // GL enums are upper-case constants; every other call is a no-op.
      return /^[A-Z0-9_]+$/.test(property) ? 1 : () => undefined;
    },
  });
}

let resizeCallbacks: ResizeObserverCallback[];
let chartContext: ChartContext | undefined;
const canvasProto = HTMLCanvasElement.prototype;
let originalGetContext: typeof canvasProto.getContext;
const svgSvgProto = SVGSVGElement.prototype as unknown as {
  createSVGPoint?: () => unknown;
};
const svgProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};
let originalCreateSVGPoint: typeof svgSvgProto.createSVGPoint;
let originalGetScreenCTM: typeof svgProto.getScreenCTM;

beforeEach(() => {
  glRecords.length = 0;
  resizeCallbacks = [];
  chartContext = undefined;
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
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    queueMicrotask(() => cb(0));
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  originalGetContext = canvasProto.getContext;
  const contexts = new Map<HTMLCanvasElement, unknown>();
  canvasProto.getContext = function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl') {
      return null;
    }
    if (!contexts.has(this)) {
      contexts.set(this, fakeGL(this));
    }
    return contexts.get(this);
  } as unknown as typeof canvasProto.getContext;
  // jsdom has no SVG geometry. An identity transform maps client coordinates
  // straight to plot coordinates.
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
  canvasProto.getContext = originalGetContext;
  svgSvgProto.createSVGPoint = originalCreateSVGPoint;
  svgProto.getScreenCTM = originalGetScreenCTM;
});

function CaptureContext() {
  chartContext = useChart();
  return null;
}

const DATA = [
  {x: 1, v: 20, w: 30, a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9},
  {x: 2, v: 60, w: 40, a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9},
  {x: 3, v: 40, w: 50, a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9},
];

function measure() {
  act(() => {
    for (const cb of resizeCallbacks) {
      cb(
        [{contentRect: {width: 600}} as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    }
  });
}

function renderChart(
  series: SeriesDef[],
  props: Partial<React.ComponentProps<typeof Chart>> = {},
) {
  const utils = render(
    <Chart
      data={DATA}
      xKey="x"
      xDomain={[0, 4]}
      yDomain={[0, 100]}
      series={series}
      legend
      {...props}>
      <CaptureContext />
    </Chart>,
  );
  measure();
  return utils;
}

/** The color each derived legend item shows, in series order. */
function legendColors(series: SeriesDef[]) {
  return deriveLegendItems(series).map(item => item.color);
}

/** The color in each rendered legend swatch's style, in list order. */
function swatchColors(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll('[role="list"] [role="listitem"]'),
  ).map(row => {
    const style = row
      .querySelector('[aria-hidden="true"]')
      ?.getAttribute('style');
    return style?.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|var\([^)]*\)/)?.[0];
  });
}

/**
 * The categorical palette in slot order, read from charts of auto-colored
 * lines: the oracle for palette slots, independent of the WebGL marks.
 */
function paletteSlots(count: number) {
  const series = Array.from({length: count}, (_, i) => line(`s${i}`));
  const {unmount} = renderChart(series);
  const colors = legendColors(series);
  unmount();
  return colors;
}

describe('the legend and palette slots', () => {
  it.each(FACTORIES)(
    '%s with a #RRGGBB color shows it and takes no slot before an auto-colored line',
    (_, make) => {
      const [slot1] = paletteSlots(1);
      expect(slot1).not.toBe('#3b82f6');
      const series = [make('#3b82f6'), line('w')];
      const {container} = renderChart(series);
      expect(legendColors(series)).toEqual(['#3b82f6', slot1]);
      expect(swatchColors(container)[0]).toBe('#3b82f6');
    },
  );

  it.each(FACTORIES)(
    '%s with a hex color without # keeps a palette slot',
    (_, make) => {
      const [slot1, slot2] = paletteSlots(2);
      const series = [make('3b82f6'), line('w')];
      renderChart(series);
      expect(legendColors(series)).toEqual([slot1, slot2]);
    },
  );

  it('moves a later non-qualifying WebGL series and a line back one slot', () => {
    const [slot1, slot2] = paletteSlots(2);
    const series = [
      dotGL('v', {color: '#3b82f6'}),
      dotGL('w', {color: '2563eb'}),
      line('a'),
    ];
    renderChart(series);
    expect(legendColors(series)).toEqual(['#3b82f6', slot1, slot2]);
  });

  it.each(FACTORIES.slice(0, 1))(
    '%s keeps every other kind of series in its place',
    (_, make) => {
      const [slot1, slot2] = paletteSlots(2);
      const series = [
        dot('a', {color: '#111111'}),
        make('#3b82f6'),
        line('b'),
        dot('c', {color: () => '#222222'}),
        referenceLine({y: 50}),
      ];
      renderChart(series);
      // The static dot and the WebGL series take no slot; the line takes the
      // first and the accessor-colored dot the second; the reference line has
      // no legend item.
      expect(legendColors(series)).toEqual([
        '#111111',
        '#3b82f6',
        slot1,
        slot2,
      ]);
    },
  );

  it.each(['light', 'dark'] as const)(
    'keeps the static color in %s mode while the palette follows the mode',
    mode => {
      const theme = defineTheme({
        name: 'webgl-series-color-test',
        tokens: {
          '--color-data-categorical-blue': 'light-dark(#111111, #222222)',
        },
      });
      const series = [dotGL('v', {color: '#3b82f6'}), line('w')];
      const {container} = render(
        <Theme theme={theme} mode={mode}>
          <Chart
            data={DATA}
            xKey="x"
            xDomain={[0, 4]}
            yDomain={[0, 100]}
            series={series}
            legend
          />
        </Theme>,
      );
      measure();
      const palette = mode === 'light' ? '#111111' : '#222222';
      expect(swatchColors(container)).toEqual(['#3b82f6', palette]);
    },
  );

  it('gives later lines their slots across the palette wrap', () => {
    const slots = paletteSlots(16);
    const wrap = slots.indexOf(slots[0], 1);
    expect(wrap).toBeGreaterThan(1);
    // One line past the wrap: it takes the first slot again.
    const lines = Array.from({length: wrap + 1}, (_, i) => line(`s${i}`));
    const series = [dotGL('v', {color: '#3b82f6'}), ...lines];
    renderChart(series);
    expect(legendColors(series)).toEqual([
      '#3b82f6',
      ...slots.slice(0, wrap + 1),
    ]);
  });

  it('updates the rendered swatch when a re-render changes the color', () => {
    const {container, rerender} = renderChart([
      dotGL('v', {color: '#3b82f6'}),
      line('w'),
    ]);
    expect(swatchColors(container)[0]).toBe('#3b82f6');
    rerender(
      <Chart
        data={DATA}
        xKey="x"
        xDomain={[0, 4]}
        yDomain={[0, 100]}
        series={[dotGL('v', {color: '#e11d48'}), line('w')]}
        legend>
        <CaptureContext />
      </Chart>,
    );
    expect(swatchColors(container)[0]).toBe('#e11d48');
  });

  it('keeps caller-supplied legend items', () => {
    const series = [dotGL('v', {color: '#3b82f6'})];
    const {container} = renderChart(series, {
      legend: {items: [{label: 'Caller', color: '#ff0000'}]},
    });
    expect(swatchColors(container)).toEqual(['#ff0000']);
  });
});

describe('the tooltip', () => {
  function pointerLayer() {
    const layer = document.querySelector('svg rect[fill="transparent"]');
    if (!layer) {
      throw new Error('No event-capture rect');
    }
    return layer;
  }

  it('shows the static color in the hover ring stroke and the card swatch', () => {
    const {container} = renderChart(
      [dotGL('v', {color: '#3b82f6'}), line('w')],
      {tooltip: true},
    );
    const xScale = chartContext!.xScale as (v: number) => number;
    fireEvent.pointerMove(pointerLayer(), {
      clientX: xScale(2),
      clientY: 10,
      pointerType: 'mouse',
    });
    const strokes = Array.from(container.querySelectorAll('circle[r="4"]')).map(
      c => c.getAttribute('stroke'),
    );
    expect(strokes).toContain('#3b82f6');
    const card = document.querySelector('[role="tooltip"]');
    expect(card?.innerHTML).toContain('#3b82f6');
  });

  it('shows the static color in the point highlight stroke', () => {
    const {container} = renderChart(
      [dotGLInteractive('v', {color: '#3b82f6', size: 10})],
      {tooltip: true, legend: false},
    );
    const {xScale, yScale} = chartContext!;
    fireEvent.pointerMove(pointerLayer(), {
      clientX: (xScale as (v: number) => number)(2),
      clientY: yScale(60),
      pointerType: 'mouse',
    });
    const highlight = Array.from(container.querySelectorAll('circle')).find(
      c =>
        c.getAttribute('r') === '4' && c.getAttribute('stroke-width') === '2',
    );
    expect(highlight?.getAttribute('stroke')).toBe('#3b82f6');
  });

  /** Hover x = 2 with a custom tooltip render that records its rows. */
  function hoverWithCustomRender(series: SeriesDef[]) {
    const calls: TooltipSeriesValue[][] = [];
    renderChart(series, {
      tooltip: {
        render: (_x: unknown, rows: TooltipSeriesValue[]) => {
          calls.push(rows);
          return <span data-testid="custom-card">custom card</span>;
        },
      },
    });
    const xScale = chartContext!.xScale as (v: number) => number;
    fireEvent.pointerMove(pointerLayer(), {
      clientX: xScale(2),
      clientY: 10,
      pointerType: 'mouse',
    });
    return calls;
  }

  it.each([
    ['dotGL', () => dotGL('v', {color: '#3b82f6'})],
    ['dotGLInteractive', () => dotGLInteractive('v', {color: '#3b82f6'})],
  ])(
    'keeps a custom tooltip render, whose %s row carries the static color',
    (_, make) => {
      const calls = hoverWithCustomRender([make(), line('w')]);
      const rows = calls.at(-1)!;
      expect(rows.map(r => [r.key, r.color])).toEqual([
        ['v', '#3b82f6'],
        ['w', expect.any(String)],
      ]);
      expect(rows[1].color).not.toBe('#3b82f6');
      const card = document.querySelector('[role="tooltip"]');
      expect(card?.querySelector('[data-testid="custom-card"]')).not.toBeNull();
      // The custom content replaces the default body: no swatch is added.
      expect(card?.innerHTML).not.toContain('#3b82f6');
    },
  );
});

describe('the color passed to WebGL', () => {
  /** 0x3b/255, 0x82/255, 0xf6/255: the channels of #3b82f6. */
  const RGB = [59 / 255, 130 / 255, 246 / 255];

  it.each([
    ['dotGL', () => dotGL('v', {color: '#3b82f6', opacity: 0.5})],
    [
      'dotGLInteractive',
      () => dotGLInteractive('v', {color: '#3b82f6', opacity: 0.5}),
    ],
  ])('%s draws the same RGB color and opacity', async (_, make) => {
    renderChart([make()], {legend: false});
    await act(async () => {});
    const drawn = glRecords.filter(r => r.color != null);
    expect(drawn.length).toBeGreaterThan(0);
    for (const record of drawn) {
      record.color!.forEach((c, i) => expect(c).toBeCloseTo(RGB[i], 6));
      expect(record.opacity).toBe(0.5);
    }
  });

  // Each channel of the color, hand-converted from hex to 0..1.
  it.each([
    ['#3b82f6', [0x3b, 0x82, 0xf6]],
    ['#3B82F6', [0x3b, 0x82, 0xf6]],
    ['#abc', [0xaa, 0xbb, 0xcc]],
    ['#ABC', [0xaa, 0xbb, 0xcc]],
  ] as const)(
    'streamGL draws its series color %s, and its opacity',
    async (color, channels) => {
      const handle: {current: StreamGLHandle | null} = {current: null};
      const series = streamGL({color, opacity: 0.5, handleRef: handle});
      expect(series.color).toBe(color);
      renderChart([series], {legend: false});
      await act(async () => {
        handle.current?.push(1, 20);
        handle.current?.push(2, 40);
      });
      await act(async () => {});
      const drawn = glRecords.filter(r => r.color != null);
      expect(drawn.length).toBeGreaterThan(0);
      for (const record of drawn) {
        record.color!.forEach((c, i) =>
          expect(c).toBeCloseTo(channels[i] / 255, 6),
        );
        expect(record.opacity).toBe(0.5);
      }
    },
  );
});

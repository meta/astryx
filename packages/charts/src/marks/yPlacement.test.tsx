// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/yPlacement.test.tsx
 * @input dot, dotGL and dotGLInteractive, literal d3 scales, Chart with a fake
 *   WebGL context
 * @output Tests that a dot-family mark gives a row no y position unless its raw
 *   y is a finite number: in the resolved points, in the WebGL vertex data, in
 *   the hover ring and in the hidden data table
 * @position Colocated test for the y placement shared by the dot-family marks
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act} from '@testing-library/react';
import {scaleLinear} from 'd3-scale';
import {Chart} from '../Chart';
import {useChart} from '../ChartContext';
import type {ChartContext, SeriesContext, SeriesDef} from '../types';
import {dot} from './dot';
import {dotGL} from './dotGL';
import {dotGLInteractive} from './dotGLInteractive';
import {line} from './line';

const ABSENT = Symbol('absent key');

/** Every raw y that is not a finite primitive number. */
const MISSING_Y: ReadonlyArray<[string, unknown]> = [
  ['null', null],
  ['undefined', undefined],
  ['an absent key', ABSENT],
  ['NaN', NaN],
  ['Infinity', Infinity],
  ['-Infinity', -Infinity],
  ["''", ''],
  ["'5'", '5'],
  ['true', true],
  ['false', false],
  ['a BigInt', BigInt(5)],
  ['a boxed number', new Number(5)],
  ['a Date', new Date(5)],
  ['an array', [5]],
];

const MARKS: ReadonlyArray<[string, () => SeriesDef]> = [
  ['dot', () => dot('v')],
  ['dotGL', () => dotGL('v', {color: '#4f46e5'})],
  ['dotGLInteractive', () => dotGLInteractive('v', {color: '#111111'})],
];

const row = (x: number, v: unknown): Record<string, unknown> =>
  v === ABSENT ? {x} : {x, v};

/** Literal scales: x 0..10 maps to 0..100 px, y 0..10 to 100..0 px. */
function contextFor(data: Record<string, unknown>[]): SeriesContext {
  return {
    data,
    xKey: 'x',
    xScale: scaleLinear().domain([0, 10]).range([0, 100]),
    yScale: scaleLinear().domain([0, 10]).range([100, 0]),
    width: 100,
    height: 100,
  };
}

const pyOf = (points: {py: number; dataIndex: number}[], index: number) =>
  points.find(p => p.dataIndex === index)?.py;

describe.each(MARKS)('%s y placement', (_, make) => {
  it.each(MISSING_Y)('gives a row whose y is %s no position', (_label, y) => {
    const points = make().resolve(
      contextFor([row(2, 4), row(5, y), row(8, 6)]),
    );
    const py = pyOf(points, 1);
    expect(py === undefined || !Number.isFinite(py)).toBe(true);
    // The neighbours keep their places: y 4 is 60 px and y 6 is 40 px.
    expect(pyOf(points, 0)).toBe(60);
    expect(pyOf(points, 2)).toBe(40);
  });

  it('places a finite number y, 0 included, at its value', () => {
    const points = make().resolve(
      contextFor([row(1, 0), row(2, 2.5), row(3, -1), row(4, 10)]),
    );
    const expected = [100, 75, 110, 0];
    expected.forEach((py, i) => expect(pyOf(points, i)).toBeCloseTo(py, 9));
  });
});

// ─── Chart with a fake WebGL context ─────────────────────────────────────

interface GLRecord {
  vertices: Float32Array | null;
  drawn: number | null;
}

const glRecords = new Map<HTMLCanvasElement, GLRecord>();

function fakeGL(canvas: HTMLCanvasElement) {
  const record: GLRecord = {vertices: null, drawn: null};
  glRecords.set(canvas, record);
  const overrides: Record<string, unknown> = {
    isContextLost: () => false,
    getExtension: () => null,
    createShader: () => ({}),
    createProgram: () => ({}),
    createBuffer: () => ({}),
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    getError: () => 0,
    bufferData: (_target: number, data: Float32Array) => {
      record.vertices = data;
    },
    drawArrays: (_mode: number, _first: number, count: number) => {
      record.drawn = count;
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

let resizeCallback: ResizeObserverCallback | undefined;
let observedElement: Element | undefined;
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
  glRecords.clear();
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
  // jsdom has no SVG geometry. An identity transform maps clientX straight to
  // the plot x.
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

/**
 * Five rows on a y domain that contains 0. Rows 1 to 3 have no numeric y; w is
 * a finite number on every row.
 */
const DATA = [
  {x: 1, v: 2, w: 3},
  {x: 2, v: null, w: 4},
  {x: 3, v: '5', w: 5},
  {x: 4, v: true, w: 6},
  {x: 5, v: 8, w: 7},
];

function renderChart(series: SeriesDef[], tooltip = false) {
  const utils = render(
    <Chart
      data={DATA}
      xKey="x"
      xDomain={[0, 6]}
      yDomain={[0, 10]}
      series={series}
      tooltip={tooltip}>
      <CaptureContext />
    </Chart>,
  );
  if (!observedElement) {
    throw new Error('Chart did not subscribe to ResizeObserver');
  }
  act(() => {
    resizeCallback?.(
      [
        {
          target: observedElement,
          contentRect: {width: 600},
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    );
  });
  return utils;
}

/** The [x, y] pairs a canvas uploaded whose coordinates are both finite. */
function finiteVertices(): number[][] {
  const records = [...glRecords.values()].filter(r => r.vertices != null);
  expect(records).toHaveLength(1);
  const vertices = Array.from(records[0].vertices!);
  const pairs: number[][] = [];
  for (let i = 0; i < vertices.length; i += 2) {
    if (Number.isFinite(vertices[i]) && Number.isFinite(vertices[i + 1])) {
      pairs.push([vertices[i], vertices[i + 1]]);
    }
  }
  return pairs;
}

/** Vertex data is 32-bit, so compare at float precision. */
function expectYs(pairs: number[][], expected: number[]) {
  expect(pairs.map(([, y]) => y)).toEqual(expected.map(y => Math.fround(y)));
}

describe('a WebGL dot chart whose y domain contains 0', () => {
  it('dotGL uploads and draws only the two rows with a finite number y', () => {
    renderChart([dotGL('v', {color: '#4f46e5'})]);
    const pairs = finiteVertices();
    expect(pairs).toHaveLength(2);
    const record = [...glRecords.values()].find(r => r.vertices != null)!;
    expect(record.drawn).toBe(2);
    const yScale = chartContext!.yScale;
    expectYs(pairs, [yScale(2), yScale(8)]);
    expect(pairs.some(([, y]) => y === Math.fround(yScale(0)))).toBe(false);
  });

  it('dotGLInteractive gives only the two rows with a finite number y a finite vertex', () => {
    renderChart([dotGLInteractive('v', {color: '#111111'})]);
    const pairs = finiteVertices();
    expect(pairs).toHaveLength(2);
    const yScale = chartContext!.yScale;
    expectYs(pairs, [yScale(2), yScale(8)]);
  });
});

describe('the x-group hover ring', () => {
  /** Hover rings are the r=4 circles ChartTooltip draws over the plot. */
  const ringCount = (container: HTMLElement) =>
    container.querySelectorAll('circle[r="4"]').length;

  function hoverAt(x: number) {
    const eventRect = document.querySelector('svg rect[fill="transparent"]');
    if (!eventRect) {
      throw new Error('No event-capture rect');
    }
    const xScale = chartContext!.xScale as (v: number) => number;
    act(() => {
      eventRect.dispatchEvent(
        new MouseEvent('pointermove', {
          bubbles: true,
          clientX: xScale(x),
          clientY: 0,
        }),
      );
    });
  }

  it('draws a ring for each series at a row where both have a finite y', () => {
    const {container} = renderChart(
      [dotGL('v', {color: '#4f46e5'}), line('w')],
      true,
    );
    hoverAt(1);
    expect(ringCount(container)).toBe(2);
  });

  it.each([
    [2, 'null'],
    [3, "'5'"],
    [4, 'true'],
  ])('draws no ring for the WebGL dot at x = %s, whose y is %s', x => {
    const {container} = renderChart(
      [dotGL('v', {color: '#4f46e5'}), line('w')],
      true,
    );
    hoverAt(x);
    expect(ringCount(container)).toBe(1);
  });
});

describe('the hidden data table', () => {
  it('lists every row, including the rows with no y position', () => {
    const {container} = renderChart([dotGL('v', {color: '#4f46e5'})]);
    const bodyRows = container.querySelectorAll('table tbody tr');
    expect(bodyRows).toHaveLength(DATA.length);
  });
});

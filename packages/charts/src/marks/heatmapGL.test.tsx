// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file heatmapGL.test.tsx
 * @input heatmapGL inside a Chart over a fake WebGL context that records the
 *   vertex buffers and the vertex count of each draw
 * @output Proof that a missing or non-finite value draws no cell and erases
 *   no other cell, that every finite value, 0 included, keeps its place and
 *   ramp color, and that the automatic color domain reads finite values only
 * @position Charts unit tests; context loss and replay are in
 *   glEffectReplay.test.tsx
 */

import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act} from '@testing-library/react';
import {Chart} from '../Chart';
import {heatmapGL} from './heatmapGL';

interface Draw {
  positions: number[];
  colors: number[];
  vertexCount: number;
}

let draws: Draw[] = [];
let resizeCallback: ResizeObserverCallback | undefined;
const canvasProto = HTMLCanvasElement.prototype;
let originalGetContext: typeof canvasProto.getContext;
const svgProto = SVGElement.prototype as unknown as {
  getScreenCTM?: () => unknown;
};
let hadGetScreenCTM: boolean;

/**
 * A WebGL context that keeps the data of each bufferData call. The mark
 * uploads positions, then colors, then draws.
 */
function recordingContext(canvas: HTMLCanvasElement) {
  let uploads: number[][] = [];
  const overrides: Record<string, unknown> = {
    isContextLost: () => false,
    getExtension: () => null,
    createShader: () => ({}),
    createProgram: () => ({}),
    createBuffer: () => ({}),
    getShaderParameter: () => true,
    getProgramParameter: () => true,
    bufferData: (_target: number, data: Float32Array) => {
      uploads.push(Array.from(data));
    },
    drawArrays: (_mode: number, _first: number, count: number) => {
      const [positions = [], colors = []] = uploads.slice(-2);
      draws.push({positions, colors, vertexCount: count});
      uploads = [];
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
      return /^[A-Z0-9_]+$/.test(property) ? 1 : () => undefined;
    },
  });
}

beforeEach(() => {
  draws = [];
  resizeCallback = undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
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
      contexts.set(this, recordingContext(this));
    }
    return contexts.get(this);
  } as unknown as typeof canvasProto.getContext;
  hadGetScreenCTM = 'getScreenCTM' in svgProto;
  if (!hadGetScreenCTM) {
    svgProto.getScreenCTM = () => null;
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  canvasProto.getContext = originalGetContext;
  if (!hadGetScreenCTM) {
    delete svgProto.getScreenCTM;
  }
});

function reportWidth(width: number) {
  act(() => {
    resizeCallback?.(
      [{contentRect: {width}} as unknown as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  });
}

// Black to white: a value's gray level is its position in the domain.
const BLACK_TO_WHITE = ['#000000', '#ffffff'];

// Chart's default inset (top 24, right 24, bottom 32, left 48) on a 600 x 200
// chart leaves a 528 x 144 plot. Heatmap bands have no padding and the mark's
// default cell gap is 1 px, so a cell is its step less half a pixel per side.
const PLOT_WIDTH = 528;
const PLOT_HEIGHT = 144;

function renderHeatmap(
  data: Record<string, unknown>[],
  domain?: [number, number],
) {
  const view = render(
    <Chart
      data={data}
      xKey="col"
      height={200}
      series={[
        heatmapGL({
          xKey: 'col',
          yKey: 'row',
          valueKey: 'v',
          colorRange: BLACK_TO_WHITE,
          domain,
        }),
      ]}
    />,
  );
  reportWidth(600);
  const last = draws.at(-1);
  view.unmount();
  if (!last) {
    throw new Error('the heatmap did not draw');
  }
  return last;
}

/** One RGB triple per cell; every cell has 6 vertices of one color. */
function cellColors(draw: Draw): number[][] {
  const cells: number[][] = [];
  for (let i = 0; i < draw.colors.length; i += 18) {
    cells.push(draw.colors.slice(i, i + 3));
  }
  return cells;
}

/** One [x0, y0, x1, y1] box per cell, from its 12 position floats. */
function cellBoxes(draw: Draw): number[][] {
  const boxes: number[][] = [];
  for (let i = 0; i < draw.positions.length; i += 12) {
    const p = draw.positions.slice(i, i + 12);
    boxes.push([p[0], p[1], p[2], p[5]]);
  }
  return boxes;
}

/** The box of column `col` of `cols` and row `row` of `rows`, by hand. */
function expectedBox(col: number, cols: number, row: number, rows: number) {
  const xStep = PLOT_WIDTH / cols;
  const yStep = PLOT_HEIGHT / rows;
  return [
    col * xStep + 0.5,
    row * yStep + 0.5,
    (col + 1) * xStep - 0.5,
    (row + 1) * yStep - 0.5,
  ];
}

function expectGray(cell: number[] | undefined, level: number) {
  expect(cell).toHaveLength(3);
  for (const channel of cell ?? []) {
    expect(channel).toBeCloseTo(level, 5);
  }
}

// Columns A–L in one row; only A (-10), B (0) and D (10) hold finite values.
const MISSING = [
  {col: 'A', row: 'R', v: -10},
  {col: 'B', row: 'R', v: 0},
  {col: 'C', row: 'R', v: null},
  {col: 'D', row: 'R', v: 10},
  {col: 'E', row: 'R', v: Number.NaN},
  {col: 'F', row: 'R'},
  {col: 'G', row: 'R', v: Number.POSITIVE_INFINITY},
  {col: 'H', row: 'R', v: '4'},
  {col: 'I', row: 'R', v: undefined},
  {col: 'J', row: 'R', v: Number.NEGATIVE_INFINITY},
  {col: 'K', row: 'R', v: true},
  {col: 'L', row: 'R', v: [5]},
];
const COLS = MISSING.length;

describe('heatmapGL missing values', () => {
  it('draws no cell for a missing or non-finite value', () => {
    const draw = renderHeatmap(MISSING, [-10, 10]);

    expect(draw.vertexCount).toBe(3 * 6);
    expect(draw.positions).toHaveLength(3 * 12);
    expect(draw.colors).toHaveLength(3 * 18);
  });

  it('keeps each finite cell, 0 included, at its own place and color', () => {
    const draw = renderHeatmap(MISSING, [-10, 10]);

    expect(cellBoxes(draw)).toEqual([
      expectedBox(0, COLS, 0, 1),
      expectedBox(1, COLS, 0, 1),
      expectedBox(3, COLS, 0, 1),
    ]);
    const [low, zero, high] = cellColors(draw);
    expectGray(low, 0);
    expectGray(zero, 0.5);
    expectGray(high, 1);
  });

  it('keeps a finite cell when a missing row names the same pair', () => {
    const finite = {col: 'A', row: 'R', v: 5};
    const missing = {col: 'A', row: 'R', v: null};
    const other = {col: 'B', row: 'S', v: -5};

    for (const data of [
      [finite, missing, other],
      [missing, finite, other],
    ]) {
      const draw = renderHeatmap(data, [-10, 10]);
      expect(cellBoxes(draw)).toEqual([
        expectedBox(0, 2, 0, 2),
        expectedBox(1, 2, 1, 2),
      ]);
      const [first, second] = cellColors(draw);
      expectGray(first, 0.75);
      expectGray(second, 0.25);
    }
  });

  it('leaves a pair with no finite row empty in a full grid', () => {
    const draw = renderHeatmap(
      [
        {col: 'A', row: 'R', v: 1},
        {col: 'B', row: 'R', v: Number.NaN},
        {col: 'A', row: 'S', v: null},
        {col: 'B', row: 'S', v: 3},
      ],
      [0, 4],
    );

    expect(cellBoxes(draw)).toEqual([
      expectedBox(0, 2, 0, 2),
      expectedBox(1, 2, 1, 2),
    ]);
  });
});

describe('heatmapGL finite values and color domain', () => {
  it('colors a negative value and both domain ends from the ramp', () => {
    const draw = renderHeatmap(
      [
        {col: 'A', row: 'R', v: -4},
        {col: 'B', row: 'R', v: 0},
        {col: 'C', row: 'R', v: 6},
      ],
      undefined,
    );

    const [low, zero, high] = cellColors(draw);
    // The automatic domain is [-4, 6]: 0 sits at 0.4 of it.
    expectGray(low, 0);
    expectGray(zero, 0.4);
    expectGray(high, 1);
  });

  it('builds the automatic domain from the finite values only', () => {
    const draw = renderHeatmap(
      [
        {col: 'A', row: 'R', v: 2},
        {col: 'B', row: 'R', v: Number.POSITIVE_INFINITY},
        {col: 'C', row: 'R', v: Number.NEGATIVE_INFINITY},
        {col: 'D', row: 'R', v: '100'},
        {col: 'E', row: 'R', v: 4},
        {col: 'F', row: 'R', v: 6},
      ],
      undefined,
    );

    // [2, 6]: an infinity or the text '100' in the domain would move every
    // finite cell to one end of the ramp.
    const [two, four, six] = cellColors(draw);
    expectGray(two, 0);
    expectGray(four, 0.5);
    expectGray(six, 1);
  });

  it('draws nothing, and no NaN, when no value is finite', () => {
    const draw = renderHeatmap(
      [
        {col: 'A', row: 'R', v: null},
        {col: 'B', row: 'R', v: Number.NaN},
      ],
      undefined,
    );

    expect(draw.vertexCount).toBe(0);
    expect(draw.positions.some(Number.isNaN)).toBe(false);
    expect(draw.colors.some(Number.isNaN)).toBe(false);
  });
});

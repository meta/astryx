// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartHeatmapGL.test.tsx
 * @input Renders ChartHeatmapGL inside Chart with stubbed ResizeObserver and a
 *   getScreenCTM polyfill returning null (the spec value for unrendered
 *   elements — jsdom lacks the method entirely). The smoke tests use a
 *   WebGL-less canvas (getContext → null); the missing-value tests use a fake
 *   WebGL context that records each draw's vertex buffers.
 * @output Smoke coverage: the marker group and overlay canvas mount without a
 *   WebGL context. Missing-value coverage: a missing or non-finite value draws
 *   no cell, 0 keeps its own color, and finite cells keep their place.
 * @position Colocated test for ChartHeatmapGL.tsx
 */

import {describe, it, expect, beforeEach, afterEach, vi} from 'vitest';
import {render, act} from '@testing-library/react';
import {Chart} from './Chart';
import {ChartHeatmapGL} from './ChartHeatmapGL';

const data = [
  {month: 'Jan', row: 'A', value: 1},
  {month: 'Jan', row: 'B', value: 2},
  {month: 'Feb', row: 'A', value: 3},
  {month: 'Feb', row: 'B', value: 4},
];

// Capture the ResizeObserver callback so tests can drive the reported width.
let resizeCallback: ResizeObserverCallback | undefined;

let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;
let hadGetScreenCTM = false;

beforeEach(() => {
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

  // Behave like a browser without WebGL — the GL marks null-guard this.
  originalGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = (() =>
    null) as typeof HTMLCanvasElement.prototype.getContext;

  // jsdom has no getScreenCTM at all; a real browser returns null for
  // undisplayed elements and mountCanvasOverSVG handles that branch.
  const svgProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => unknown;
  };
  hadGetScreenCTM = typeof svgProto.getScreenCTM === 'function';
  if (!hadGetScreenCTM) {
    svgProto.getScreenCTM = () => null;
  }
});

afterEach(() => {
  HTMLCanvasElement.prototype.getContext = originalGetContext;
  if (!hadGetScreenCTM) {
    delete (SVGElement.prototype as unknown as {getScreenCTM?: unknown})
      .getScreenCTM;
  }
  vi.unstubAllGlobals();
});

function reportWidth(width: number) {
  act(() => {
    resizeCallback?.(
      [{contentRect: {width}} as unknown as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  });
}

describe('ChartHeatmapGL', () => {
  it('mounts a positioning marker group without a WebGL context', () => {
    const {container} = render(
      <Chart data={data} xKey="month" yKeys={['value']}>
        <ChartHeatmapGL
          xKey="month"
          yKey="row"
          valueKey="value"
          colorRange={['#000000', '#ffffff']}
        />
      </Chart>,
    );

    reportWidth(464);

    expect(container.querySelector('svg > g > g')).not.toBeNull();
  });

  it('mounts the overlay canvas as a sibling of the svg', () => {
    const {container} = render(
      <Chart data={data} xKey="month" yKeys={['value']}>
        <ChartHeatmapGL
          xKey="month"
          yKey="row"
          valueKey="value"
          colorRange={['#000000', '#ffffff']}
        />
      </Chart>,
    );

    reportWidth(464);

    const canvas = container.querySelector('canvas');
    const svg = container.querySelector('svg');
    expect(canvas).not.toBeNull();
    expect(canvas?.parentElement).toBe(svg?.parentElement);
    expect(canvas?.style.pointerEvents).toBe('none');
  });
});

describe('ChartHeatmapGL missing values', () => {
  interface Draw {
    positions: number[];
    colors: number[];
    vertexCount: number;
  }
  let draws: Draw[] = [];

  // Replaces the outer no-WebGL stub with a context that keeps the data of
  // each bufferData call. The mark uploads positions, then colors, then draws.
  beforeEach(() => {
    draws = [];
    const contexts = new Map<HTMLCanvasElement, unknown>();
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
    ) {
      if (kind !== 'webgl') {
        return null;
      }
      if (!contexts.has(this)) {
        let uploads: number[][] = [];
        const overrides: Record<string, unknown> = {
          isContextLost: () => false,
          getExtension: () => null,
          createShader: () => ({}),
          createProgram: () => ({}),
          createBuffer: () => ({}),
          getShaderParameter: () => true,
          getProgramParameter: () => true,
          bufferData: (_target: number, buffer: Float32Array) => {
            uploads.push(Array.from(buffer));
          },
          drawArrays: (_mode: number, _first: number, count: number) => {
            const [positions = [], colors = []] = uploads.slice(-2);
            draws.push({positions, colors, vertexCount: count});
            uploads = [];
          },
          canvas: this,
        };
        contexts.set(
          this,
          new Proxy(overrides, {
            get(target, property) {
              if (typeof property !== 'string') {
                return undefined;
              }
              if (property in target) {
                return target[property];
              }
              return /^[A-Z0-9_]+$/.test(property) ? 1 : () => undefined;
            },
          }),
        );
      }
      return contexts.get(this);
    } as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  // Black at -10, white at 10: a value of 0 is mid gray (0.5), so 0 never
  // shares a color with the lowest stop.
  const MISSING = [
    {col: 'A', row: 'R', v: -10},
    {col: 'B', row: 'R', v: 0},
    {col: 'C', row: 'R', v: null},
    {col: 'D', row: 'R', v: 10},
    {col: 'E', row: 'R', v: Number.NaN},
    {col: 'F', row: 'R'},
    {col: 'G', row: 'R', v: Number.POSITIVE_INFINITY},
    {col: 'H', row: 'R', v: '4'},
  ];

  function renderHeatmap(rows: Record<string, unknown>[]) {
    render(
      <Chart data={rows} xKey="col" yKeys={['v']}>
        <ChartHeatmapGL
          xKey="col"
          yKey="row"
          valueKey="v"
          colorRange={['#000000', '#ffffff']}
          domain={[-10, 10]}
        />
      </Chart>,
    );
    reportWidth(600);
    const last = draws.at(-1);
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

  it('draws no cell for a NaN or infinite value', () => {
    const draw = renderHeatmap([
      {col: 'A', row: 'R', v: 0},
      {col: 'B', row: 'R', v: Number.NaN},
      {col: 'C', row: 'R', v: Number.POSITIVE_INFINITY},
      {col: 'D', row: 'R', v: Number.NEGATIVE_INFINITY},
    ]);

    expect(draw.vertexCount).toBe(6);
    expect(cellColors(draw)).toEqual([[0.5, 0.5, 0.5]]);
  });

  it('draws no cell for a null, absent or string value', () => {
    // No NaN or infinity here, so the old ramp lookup cannot throw first.
    const draw = renderHeatmap([
      {col: 'A', row: 'R', v: 0},
      {col: 'B', row: 'R', v: null},
      {col: 'C', row: 'R'},
      {col: 'D', row: 'R', v: '4'},
    ]);

    expect(cellColors(draw)).toEqual([[0.5, 0.5, 0.5]]);
  });

  it('keeps 0 at its own color, not the color of the lowest value', () => {
    const draw = renderHeatmap(MISSING);

    expect(cellColors(draw)).toEqual([
      [0, 0, 0],
      [0.5, 0.5, 0.5],
      [1, 1, 1],
    ]);
  });

  it('leaves a non-finite value out of the automatic color domain', () => {
    render(
      <Chart
        data={[
          {col: 'A', row: 'R', v: 0},
          {col: 'B', row: 'R', v: 10},
          {col: 'C', row: 'R', v: Number.POSITIVE_INFINITY},
        ]}
        xKey="col"
        yKeys={['v']}>
        <ChartHeatmapGL
          xKey="col"
          yKey="row"
          valueKey="v"
          colorRange={['#000000', '#ffffff']}
        />
      </Chart>,
    );
    reportWidth(600);

    const draw = draws.at(-1);
    expect(draw && cellColors(draw)).toEqual([
      [0, 0, 0],
      [1, 1, 1],
    ]);
  });

  it('keeps each finite cell in place when its neighbors are missing', () => {
    const complete = renderHeatmap(MISSING.map(d => ({...d, v: 1})));
    const sparse = renderHeatmap(MISSING);

    const completeBoxes = cellBoxes(complete);
    expect(completeBoxes).toHaveLength(MISSING.length);
    // Columns A, B and D are the 1st, 2nd and 4th cells of the full grid.
    expect(cellBoxes(sparse)).toEqual([
      completeBoxes[0],
      completeBoxes[1],
      completeBoxes[3],
    ]);
  });
});

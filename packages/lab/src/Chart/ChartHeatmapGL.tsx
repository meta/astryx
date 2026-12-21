// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartHeatmapGL.tsx
 * @output WebGL heatmap — 2D grid, canvas mounted outside SVG; a row whose
 *   value is missing or non-finite draws no cell. The hovered cell, missing
 *   or not, gets a tint above the canvas.
 * @position Child of Chart; manages its own y band scale for rows
 */

import {useRef, useEffect, useMemo, useCallback, useState} from 'react';
import {createPortal} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';
import {scaleBand, type ScaleBand} from 'd3-scale';
import {useChart} from './ChartContext';
import type {ChartCell, ChartCellLookup} from './types';
import {isBandScale} from './utils';
import {
  hexToGL,
  getWebGLContext,
  setupGLState,
  sizeCanvas,
  mountCanvasOverSVG,
  createProgram,
} from './webgl';

export interface ChartHeatmapGLProps {
  xKey: string;
  yKey: string;
  valueKey: string;
  colorRange: string[];
  domain?: [number, number];
  cellGap?: number;
}

const VERT = `
  attribute vec2 a_position;
  attribute vec3 a_color;
  uniform vec2 u_resolution;
  varying vec3 v_color;
  void main() {
    vec2 clip = (a_position / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    v_color = a_color;
  }
`;

const FRAG = `
  precision mediump float;
  varying vec3 v_color;
  void main() {
    gl_FragColor = vec4(v_color, 1.0);
  }
`;

const styles = stylex.create({
  hoverTint: {
    position: 'absolute',
    pointerEvents: 'none',
    backgroundColor: colorVars['--color-overlay-hover'],
  },
  hoverBox: (left: number, top: number, width: number, height: number) => ({
    left,
    top,
    width,
    height,
  }),
});

interface CellBox {
  x0: number;
  y0: number;
  width: number;
  height: number;
}

/**
 * The box a cell fills: its full band step, centered on the band, less the
 * gap. The canvas draws each cell in the same box.
 */
function cellBox(
  xScale: ScaleBand<string>,
  yBandScale: ScaleBand<string>,
  column: string,
  row: string,
  gap: number,
): CellBox | null {
  const xVal = xScale(column);
  const yVal = yBandScale(row);
  if (xVal == null || yVal == null) {
    return null;
  }
  const xStep = xScale.step();
  const yStep = yBandScale.step();
  return {
    x0: xVal + xScale.bandwidth() / 2 - xStep / 2 + gap / 2,
    y0: yVal + yBandScale.bandwidth() / 2 - yStep / 2 + gap / 2,
    width: xStep - gap,
    height: yStep - gap,
  };
}

/** The index of the band step that contains the position, or -1. */
function stepIndex(scale: ScaleBand<string>, position: number): number {
  const first = scale.domain()[0];
  const firstVal = first == null ? undefined : scale(first);
  if (firstVal == null) {
    return -1;
  }
  const step = scale.step();
  const start = firstVal + scale.bandwidth() / 2 - step / 2;
  const index = Math.floor((position - start) / step);
  return index >= 0 && index < scale.domain().length ? index : -1;
}

function sampleRamp(
  ramp: [number, number, number][],
  t: number,
): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (ramp.length === 1) {
    return ramp[0];
  }
  const s = c * (ramp.length - 1);
  const lo = Math.floor(s);
  const hi = Math.min(lo + 1, ramp.length - 1);
  const f = s - lo;
  return [
    ramp[lo][0] + f * (ramp[hi][0] - ramp[lo][0]),
    ramp[lo][1] + f * (ramp[hi][1] - ramp[lo][1]),
    ramp[lo][2] + f * (ramp[hi][2] - ramp[lo][2]),
  ];
}

export function ChartHeatmapGL({
  xKey,
  yKey,
  valueKey,
  colorRange,
  domain: domainProp,
  cellGap = 1,
}: ChartHeatmapGLProps) {
  const {data, xScale, width, height, margin, cellLookupRef} = useChart();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glRef = useRef<WebGLRenderingContext | null>(null);
  const programRef = useRef<WebGLProgram | null>(null);
  const markerRef = useRef<SVGGElement>(null);

  const ramp = useMemo(() => colorRange.map(hexToGL), [colorRange]);

  const yBandScale = useMemo(() => {
    const cats = [...new Set(data.map(d => String(d[yKey])))];
    return scaleBand<string>().domain(cats).range([0, height]).padding(0.05);
  }, [data, yKey, height]);

  const domain = useMemo((): [number, number] => {
    if (domainProp) {
      return domainProp;
    }
    let min = Infinity,
      max = -Infinity;
    for (const d of data) {
      const v = d[valueKey];
      if (typeof v === 'number' && Number.isFinite(v)) {
        if (v < min) {
          min = v;
        }
        if (v > max) {
          max = v;
        }
      }
    }
    return [min, max];
  }, [data, valueKey, domainProp]);

  const cellLookup = useMemo((): ChartCellLookup | null => {
    if (!isBandScale(xScale)) {
      return null;
    }
    const filled = new Map<string, number>();
    data.forEach((d, index) => {
      const v = d[valueKey];
      if (typeof v === 'number' && Number.isFinite(v)) {
        filled.set(`${String(d[xKey])}\u0000${String(d[yKey])}`, index);
      }
    });
    return (px, py) => {
      const columnIndex = stepIndex(xScale, px);
      const rowIndex = stepIndex(yBandScale, py);
      if (columnIndex < 0 || rowIndex < 0) {
        return null;
      }
      const column = xScale.domain()[columnIndex];
      const row = yBandScale.domain()[rowIndex];
      const index = filled.get(`${column}\u0000${row}`) ?? -1;
      return {
        column,
        row,
        columnKey: xKey,
        rowKey: yKey,
        valueKey,
        datum: index >= 0 ? data[index] : null,
        index,
      };
    };
  }, [data, xKey, yKey, valueKey, xScale, yBandScale]);

  const [hovered, setHovered] = useState<{
    cell: ChartCell;
    host: HTMLElement;
  } | null>(null);

  // Hover tracking listens on the whole SVG, so it works under a
  // ChartTooltip's capture rect as well as without one.
  const attachMarker = useCallback(
    (marker: SVGGElement | null) => {
      markerRef.current = marker;
      const svg = marker?.ownerSVGElement;
      const host = svg?.parentElement;
      if (!marker || !svg || !host || !cellLookup) {
        return;
      }
      cellLookupRef.current = cellLookup;
      const onMove = (e: PointerEvent) => {
        // The chart applies only translate and scale, so e/f/a/d map
        // client space to plot space.
        const ctm = marker.getScreenCTM();
        if (!ctm || ctm.a === 0 || ctm.d === 0) {
          return;
        }
        const px = (e.clientX - ctm.e) / ctm.a;
        const py = (e.clientY - ctm.f) / ctm.d;
        const cell = cellLookup(px, py);
        setHovered(prev =>
          prev?.cell.column === cell?.column && prev?.cell.row === cell?.row
            ? prev
            : cell && {cell, host},
        );
      };
      const onLeave = () => setHovered(null);
      svg.addEventListener('pointermove', onMove);
      svg.addEventListener('pointerleave', onLeave);
      return () => {
        svg.removeEventListener('pointermove', onMove);
        svg.removeEventListener('pointerleave', onLeave);
        if (cellLookupRef.current === cellLookup) {
          cellLookupRef.current = null;
        }
        markerRef.current = null;
      };
    },
    [cellLookup, cellLookupRef],
  );

  // Mount canvas
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) {
      return;
    }
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    return mountCanvasOverSVG(marker, canvasRef.current, width, height);
  }, [width, height]);

  // Draw
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0 || !isBandScale(xScale)) {
      return;
    }

    sizeCanvas(canvas, width, height);

    if (!glRef.current) {
      glRef.current = getWebGLContext(canvas);
    }
    const gl = glRef.current;
    if (!gl) {
      return;
    }

    if (!programRef.current) {
      programRef.current = createProgram(gl, VERT, FRAG);
    }
    const program = programRef.current;
    if (!program) {
      return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    setupGLState(gl);
    gl.useProgram(program);

    const positions: number[] = [];
    const colors: number[] = [];
    const [dMin, dMax] = domain;
    const range = dMax - dMin || 1;
    const gap = cellGap;
    const xBW = xScale.bandwidth();
    const yBW = yBandScale.bandwidth();
    // Heatmap cells fill their full slot (step), not just the band width. The
    // shared x-scale carries bar-style padding (~0.2), so sizing cells to the
    // bandwidth leaves gaps between columns while the local y-scale stays tight —
    // an asymmetric, sparse grid. Sizing to the step and centering on the band
    // keeps cells contiguous (a real heatmap); cellGap alone controls spacing.
    const xStep = typeof xScale.step === 'function' ? xScale.step() : xBW;
    const yStep = yBandScale.step();

    for (const d of data) {
      const xVal = xScale(String(d[xKey]));
      const yVal = yBandScale(String(d[yKey]));
      if (xVal == null || yVal == null) {
        continue;
      }

      // A missing value gets no cell, so it never reads as the color of 0.
      const v = d[valueKey];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        continue;
      }
      const t = (v - dMin) / range;
      const [r, g, b] = sampleRamp(ramp, t);

      const xc = xVal + xBW / 2;
      const yc = yVal + yBW / 2;
      const x0 = xc - xStep / 2 + gap / 2;
      const x1 = xc + xStep / 2 - gap / 2;
      const y0 = yc - yStep / 2 + gap / 2;
      const y1 = yc + yStep / 2 - gap / 2;

      positions.push(x0, y0, x1, y0, x0, y1, x1, y0, x1, y1, x0, y1);
      for (let i = 0; i < 6; i++) {
        colors.push(r, g, b);
      }
    }

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);
    const aCol = gl.getAttribLocation(program, 'a_color');
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);

    gl.uniform2f(gl.getUniformLocation(program, 'u_resolution'), width, height);
    gl.drawArrays(gl.TRIANGLES, 0, positions.length / 2);

    gl.deleteBuffer(posBuf);
    gl.deleteBuffer(colBuf);
  }, [
    data,
    xKey,
    yKey,
    valueKey,
    xScale,
    yBandScale,
    width,
    height,
    domain,
    ramp,
    cellGap,
  ]);

  if (width <= 0 || height <= 0) {
    return null;
  }
  const box =
    hovered && isBandScale(xScale)
      ? cellBox(
          xScale,
          yBandScale,
          hovered.cell.column,
          hovered.cell.row,
          cellGap,
        )
      : null;
  return (
    <g ref={attachMarker}>
      {hovered &&
        box &&
        // The tint is HTML above the canvas: SVG inside the chart paints
        // under the canvas.
        createPortal(
          <div
            {...stylex.props(
              styles.hoverTint,
              styles.hoverBox(
                margin.left + box.x0,
                margin.top + box.y0,
                box.width,
                box.height,
              ),
            )}
          />,
          hovered.host,
        )}
    </g>
  );
}

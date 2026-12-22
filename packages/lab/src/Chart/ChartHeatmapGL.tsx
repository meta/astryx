// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartHeatmapGL.tsx
 * @output WebGL heatmap — 2D grid, canvas mounted outside SVG; a row whose
 *   value is missing or non-finite draws no cell. Shares its cells with Chart
 *   (hover tint) and ChartTooltip (cell content).
 * @position Child of Chart; manages its own y band scale for rows
 */

import {useRef, useEffect, useMemo, useCallback, useState} from 'react';
import {useLayerDismissal} from '@astryxdesign/core/Layer';
import {scaleBand, type ScaleBand} from 'd3-scale';
import {useChart} from './ChartContext';
import {
  isSamePair,
  useChartCells,
  type ChartCellPair,
  type ChartCellSource,
} from './ChartCellContext';
import {
  createPointerGestureState,
  pointerGestureHandlers,
  type PointerGestureState,
} from './pointerGesture';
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

interface AxisSteps {
  categories: string[];
  indexOf: Map<string, number>;
  /** Start of the first category's step, centered on its band */
  start: number;
  step: number;
  bandwidth: number;
}

/** A band scale's steps, read once so a pointer lookup copies nothing. */
function axisSteps(scale: ScaleBand<string>): AxisSteps {
  const categories = scale.domain();
  const step = scale.step();
  const bandwidth = scale.bandwidth();
  const first = categories.length > 0 ? scale(categories[0]) : undefined;
  return {
    categories,
    indexOf: new Map(categories.map((c, i) => [c, i])),
    start: (first ?? 0) + bandwidth / 2 - step / 2,
    step,
    bandwidth,
  };
}

/** The index of the step that contains the position, or -1. */
function stepAt(axis: AxisSteps, position: number): number {
  const index = Math.floor((position - axis.start) / axis.step);
  return index >= 0 && index < axis.categories.length ? index : -1;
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
  const {data, xScale, width, height} = useChart();
  const cells = useChartCells();
  const setCellSource = cells?.setSource;
  const setHoveredCell = cells?.setHoveredCell;
  const tooltipCountRef = cells?.tooltipCountRef;
  const claimScrub = cells?.claimSidewaysScrub;
  const keptCellDismissRef = cells?.keptCellDismissRef;
  // A touch or pen gesture outlives a data or layout change, which attaches
  // the marker again; ChartTooltip keeps its gesture the same way.
  const gestureRef = useRef<PointerGestureState>(createPointerGestureState());
  const selectedRef = useRef<ChartCellPair | null>(null);
  const [touchKept, setTouchKept] = useState(false);
  const dismissRef = useRef<() => void>(() => {});
  const markerHostRef = useRef<HTMLElement | null>(null);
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

  const cellSource = useMemo((): ChartCellSource | null => {
    if (!isBandScale(xScale)) {
      return null;
    }
    const columns = axisSteps(xScale);
    const rows = axisSteps(yBandScale);
    const filled = new Map<string, number>();
    data.forEach((d, index) => {
      const v = d[valueKey];
      if (typeof v === 'number' && Number.isFinite(v)) {
        filled.set(`${String(d[xKey])}\u0000${String(d[yKey])}`, index);
      }
    });
    const cellFor = (column: string, row: string) => {
      if (!columns.indexOf.has(column) || !rows.indexOf.has(row)) {
        return null;
      }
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
    return {
      cellFor,
      cellAt(px, py) {
        const c = stepAt(columns, px);
        const r = stepAt(rows, py);
        return c < 0 || r < 0
          ? null
          : cellFor(columns.categories[c], rows.categories[r]);
      },
      boxFor(column, row) {
        const c = columns.indexOf.get(column);
        const r = rows.indexOf.get(row);
        if (c == null || r == null) {
          return null;
        }
        return {
          x0: columns.start + c * columns.step + cellGap / 2,
          y0: rows.start + r * rows.step + cellGap / 2,
          width: columns.step - cellGap,
          height: rows.step - cellGap,
        };
      },
    };
  }, [data, xKey, yKey, valueKey, xScale, yBandScale, cellGap]);

  // Without a ChartTooltip, the marker tracks the hovered pair with the
  // shared pointer rules. With one mounted, the tooltip sets it.
  const attachMarker = useCallback(
    (marker: SVGGElement | null) => {
      markerRef.current = marker;
      const svg = marker?.ownerSVGElement;
      if (
        !marker ||
        !svg ||
        !setCellSource ||
        !setHoveredCell ||
        !tooltipCountRef ||
        !cellSource
      ) {
        return;
      }
      setCellSource(() => cellSource);
      // The chart applies only translate and scale, so e/f/a/d map client
      // space to plot space.
      const toPlot = (e: PointerEvent) => {
        const ctm = marker.getScreenCTM();
        return ctm && ctm.a !== 0 && ctm.d !== 0
          ? {px: (e.clientX - ctm.e) / ctm.a, py: (e.clientY - ctm.f) / ctm.d}
          : null;
      };
      const tooltipOwnsHover = () => tooltipCountRef.current > 0;
      const hover = (e: PointerEvent) => {
        const p = toPlot(e);
        if (!p) {
          return;
        }
        const cell = cellSource.cellAt(p.px, p.py);
        const pair: ChartCellPair | null = cell && {
          column: cell.column,
          row: cell.row,
        };
        selectedRef.current = pair;
        setHoveredCell(prev => (isSamePair(prev, pair) ? prev : pair));
      };
      const clear = () => {
        selectedRef.current = null;
        setHoveredCell(() => null);
      };
      const cellUnder = (e: PointerEvent) => {
        const p = toPlot(e);
        return p ? cellSource.cellAt(p.px, p.py) : null;
      };
      const gesture = pointerGestureHandlers<PointerEvent>(gestureRef.current, {
        select: hover,
        clear,
        host: () => svg,
        onKeptChange: setTouchKept,
        isSelected: e => {
          const cell = cellUnder(e);
          return (
            cell != null &&
            isSamePair(selectedRef.current, {
              column: cell.column,
              row: cell.row,
            })
          );
        },
        canStart: e => {
          const p = toPlot(e);
          return (
            p != null &&
            p.px >= 0 &&
            p.px <= width &&
            p.py >= 0 &&
            p.py <= height
          );
        },
      });
      const onDown = (e: PointerEvent) => {
        if (!tooltipOwnsHover()) {
          gesture.down(e);
        }
      };
      const onMove = (e: PointerEvent) => {
        if (!tooltipOwnsHover()) {
          gesture.move(e);
        }
      };
      const onUp = gesture.up;
      const onCancel = gesture.cancel;
      const onLeave = () => {
        if (!tooltipOwnsHover()) {
          gesture.leave();
        }
      };
      svg.addEventListener('pointerdown', onDown);
      svg.addEventListener('pointermove', onMove);
      svg.addEventListener('pointerup', onUp);
      svg.addEventListener('pointercancel', onCancel);
      svg.addEventListener('pointerleave', onLeave);
      gesture.resume();
      // A data change can replace the marker callback without ending the
      // selection.
      if (gestureRef.current.kept && selectedRef.current) {
        const kept = selectedRef.current;
        setHoveredCell(() => kept);
      }
      dismissRef.current = gesture.dismiss;
      markerHostRef.current = svg.parentElement;
      const releaseScrub = claimScrub?.() ?? (() => {});
      return () => {
        releaseScrub();
        gesture.suspend();
        if (gestureRef.current.kept) {
          setHoveredCell(() => null);
        }
        // A re-attach in the same commit sets markerRef again. Otherwise the
        // heatmap is gone, and a tooltip's kept cell goes with it.
        queueMicrotask(() => {
          if (!markerRef.current) {
            keptCellDismissRef?.current?.();
          }
        });
        svg.removeEventListener('pointerdown', onDown);
        svg.removeEventListener('pointermove', onMove);
        svg.removeEventListener('pointerup', onUp);
        svg.removeEventListener('pointercancel', onCancel);
        svg.removeEventListener('pointerleave', onLeave);
        setCellSource(prev => (prev === cellSource ? null : prev));
        markerRef.current = null;
      };
    },
    [
      setCellSource,
      setHoveredCell,
      tooltipCountRef,
      claimScrub,
      keptCellDismissRef,
      cellSource,
      width,
      height,
    ],
  );

  // A kept touch tint without a tooltip joins the shared Escape stack.
  useLayerDismissal({
    isActive: touchKept,
    onDismiss: () => dismissRef.current(),
    getContainer: () => markerHostRef.current,
  });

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
  return <g ref={attachMarker} />;
}

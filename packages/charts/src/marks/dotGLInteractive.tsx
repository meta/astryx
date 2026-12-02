// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/dotGLInteractive.tsx
 * @output WebGL scatter drawn inside the chart's SVG, whose dots the chart
 *   tooltip can pick
 *
 * The canvas sits in a foreignObject, so its dots stack with the other SVG
 * marks in series order. The mark draws no hover state of its own: with
 * Chart's `tooltip`, ChartTooltip picks the nearest dot from the geometry this
 * factory registers. The GL context, program and buffer are created once and
 * reused, released on unmount, and rebuilt after a context loss.
 */

import {useRef, useEffect, useState, useMemo} from 'react';
import type {SeriesDef, ResolvedPoint} from '../types';
import type {ScaleBand} from 'd3-scale';
import {
  hexToGL,
  createProgram,
  registerContextLossHandlers,
  loseContext,
} from '../webgl';
import {registerDotGeometry} from '../pointPick';

export interface DotGLInteractiveOptions {
  color: string;
  size?: number;
  opacity?: number;
}

// Visible pass
const VERT_VIS = `
  attribute vec2 a_position;
  uniform vec2 u_resolution;
  uniform float u_size;
  void main() {
    vec2 clip = (a_position / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    gl_PointSize = u_size;
  }
`;

const FRAG_VIS = `
  precision mediump float;
  uniform vec3 u_color;
  uniform float u_opacity;
  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    if (dot(coord, coord) > 0.25) discard;
    gl_FragColor = vec4(u_color, u_opacity);
  }
`;

/**
 * Inline component — owns the visible canvas and its GL resources.
 */
function DotGLInteractiveCanvas({
  resolved,
  color,
  size,
  opacity,
  width,
  height,
}: {
  resolved: ResolvedPoint[];
  color: string;
  size: number;
  opacity: number;
  width: number;
  height: number;
}) {
  const visHostRef = useRef<HTMLDivElement>(null);
  const visCanvasRef = useRef<HTMLCanvasElement | null>(null);
  // Bumped on context restore to force the render effect to rebuild + repaint.
  const [contextEpoch, setContextEpoch] = useState(0);

  const visGLRef = useRef<{
    gl: WebGLRenderingContext;
    prog: WebGLProgram;
  } | null>(null);
  const visBufRef = useRef<WebGLBuffer | null>(null);

  // Non-finite points get NaN clip positions and simply don't rasterize.
  const positions = useMemo(() => {
    const pos = new Float32Array(resolved.length * 2);
    for (let i = 0; i < resolved.length; i++) {
      pos[i * 2] = resolved[i].px;
      pos[i * 2 + 1] = resolved[i].py;
    }
    return pos;
  }, [resolved]);

  // Create the canvas in its host and wire context-loss recovery. The canvas
  // belongs to this effect, not to React's tree. A context lost on purpose
  // stays lost, so when React runs the effects again on this instance
  // (StrictMode, a hidden and shown Activity), they start on a fresh canvas.
  useEffect(() => {
    const visHost = visHostRef.current;
    if (!visHost) {
      return;
    }
    const visCanvas = document.createElement('canvas');
    visCanvas.style.display = 'block';
    visCanvas.style.width = '100%';
    visCanvas.style.height = '100%';
    visCanvas.style.pointerEvents = 'none';
    visHost.append(visCanvas);
    visCanvasRef.current = visCanvas;
    const unregisterVis = registerContextLossHandlers(
      visCanvas,
      () => {
        visGLRef.current = null;
        visBufRef.current = null;
      },
      () => setContextEpoch(e => e + 1),
    );
    return () => {
      unregisterVis();
      visCanvas.remove();
      visCanvasRef.current = null;
    };
  }, []);

  // Draw. The context, program and buffer are created once and reused; only
  // vertex data and uniforms upload per run.
  useEffect(() => {
    if (width <= 0 || height <= 0) {
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    const bufW = Math.max(1, Math.round(width * dpr));
    const bufH = Math.max(1, Math.round(height * dpr));
    const visCanvas = visCanvasRef.current;
    if (!visCanvas) {
      return;
    }
    if (visCanvas.width !== bufW) {
      visCanvas.width = bufW;
    }
    if (visCanvas.height !== bufH) {
      visCanvas.height = bufH;
    }

    if (!visGLRef.current) {
      const gl = visCanvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: false,
        antialias: true,
      });
      const prog = gl ? createProgram(gl, VERT_VIS, FRAG_VIS) : null;
      if (gl && prog) {
        visGLRef.current = {gl, prog};
        visBufRef.current = null;
      }
    }

    const vis = visGLRef.current;
    if (!vis || vis.gl.isContextLost()) {
      return;
    }
    const {gl, prog} = vis;
    if (!visBufRef.current) {
      visBufRef.current = gl.createBuffer();
    }
    const buf = visBufRef.current;
    if (!buf) {
      return;
    }
    gl.viewport(0, 0, visCanvas.width, visCanvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const [r, g, b] = hexToGL(color);
    gl.uniform2f(gl.getUniformLocation(prog, 'u_resolution'), width, height);
    gl.uniform3f(gl.getUniformLocation(prog, 'u_color'), r, g, b);
    gl.uniform1f(gl.getUniformLocation(prog, 'u_size'), size * dpr);
    gl.uniform1f(gl.getUniformLocation(prog, 'u_opacity'), opacity);

    gl.drawArrays(gl.POINTS, 0, positions.length / 2);
  }, [width, height, positions, color, size, opacity, contextEpoch]);

  // Release the GL context and its resources on unmount.
  useEffect(() => {
    return () => {
      const vis = visGLRef.current;
      if (vis) {
        const {gl, prog} = vis;
        if (visBufRef.current) {
          gl.deleteBuffer(visBufRef.current);
        }
        gl.deleteProgram(prog);
        loseContext(gl);
      }
      visGLRef.current = null;
      visBufRef.current = null;
    };
  }, []);

  return (
    <foreignObject
      x={0}
      y={0}
      width={width}
      height={height}
      style={{overflow: 'hidden'}}>
      <div ref={visHostRef} style={{width, height}} />
    </foreignObject>
  );
}

/**
 * WebGL scatter drawn inside the chart's SVG. On a chart drawn only with dot
 * marks and with an active tooltip, hovering near a dot with a mouse or a
 * hovering pen shows the nearest eligible dot in the chart tooltip, within its
 * radius plus 8 px; a dot drawn for a missing or non-numeric y is never
 * picked. A chart that mixes it with non-dot primary marks keeps the grouped
 * card. For custom content, pass `tooltip={{render: (x, rows) => …}}`.
 *
 * @example
 * ```
 * <Chart
 *   data={points}
 *   xKey="x"
 *   tooltip
 *   series={[dotGLInteractive('value', {color: '#4f46e5'})]}
 * />
 * ```
 */
export function dotGLInteractive(
  dataKey: string,
  options: DotGLInteractiveOptions,
): SeriesDef {
  const {color} = options;
  const size = options.size ?? 6;
  const opacity = options.opacity ?? 0.8;

  const seriesDef: SeriesDef = {
    type: 'dotGLInteractive',
    key: dataKey,
    dataKeys: [dataKey],
    layout: {},

    resolve(ctx) {
      const {data, xKey, xScale, yScale} = ctx;
      const points: ResolvedPoint[] = [];
      for (let i = 0; i < data.length; i++) {
        const d = data[i];
        let px: number;
        if ('bandwidth' in xScale) {
          px =
            ((xScale as ScaleBand<string>)(String(d[xKey])) ?? 0) +
            (xScale as ScaleBand<string>).bandwidth() / 2;
        } else {
          px = xScale(d[xKey] as number);
        }
        const v = typeof d[dataKey] === 'number' ? (d[dataKey] as number) : 0;
        points.push({px, py: yScale(v), py0: yScale(0), dataIndex: i});
      }
      return points;
    },

    render(resolved, ctx) {
      return (
        <DotGLInteractiveCanvas
          resolved={resolved}
          color={color}
          size={size}
          opacity={opacity}
          width={ctx.width}
          height={ctx.height}
        />
      );
    },
  };
  registerDotGeometry(seriesDef, {radius: size / 2, surface: 'svg'});
  return seriesDef;
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The shapes a `Vector` draws (the public types). The library turns them into the platform vector view's scene
 * (`VectorScene`, owned by the platform's src/vector/types.ts) in internal/encode.ts: path data parsed once into absolute commands, colors normalised, defaults left out.
 */

export type VectorColor = string;

export type VectorGradientStop = {offset: number; color: VectorColor};

export type VectorPaint =
  | VectorColor
  | {
      type: 'linear';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stops: readonly VectorGradientStop[];
      units?: 'box' | 'user';
    }
  | {
      type: 'radial';
      cx: number;
      cy: number;
      r: number;
      stops: readonly VectorGradientStop[];
      units?: 'box' | 'user';
    };

export type VectorShape = {
  /** SVG path data (all commands; arcs are converted), or a builder's output (path.ts). */
  d: string;
  fill?: VectorPaint | null;
  fillRule?: 'nonzero' | 'evenodd';
  stroke?: VectorPaint | null;
  /** Stroke width in user units (scaled with the box), or in points with `nonScalingStroke`. Default 1. */
  strokeWidth?: number;
  strokeCap?: 'butt' | 'round' | 'square';
  strokeJoin?: 'miter' | 'round' | 'bevel';
  strokeMiterLimit?: number;
  /** Dash and gap lengths, in the same units as `strokeWidth`. */
  dash?: readonly number[];
  dashOffset?: number;
  /** 0–1; default 1. */
  opacity?: number;
  /** An affine transform `[a, b, c, d, e, f]` in user space; it moves the geometry but never scales the stroke. */
  transform?: readonly [number, number, number, number, number, number];
  /** Stroke width and dashes in points whatever the box scale (SVG vector-effect: non-scaling-stroke). */
  nonScalingStroke?: boolean;
};

/**
 * Shapes drawn as one: clipped to a path (`clip`), masked by other shapes (`mask`: their alpha, or their luminance with
 * `mode: 'luminance'`), faded together (`opacity`) or moved (`transform`, which also moves the clip and the mask).
 * Groups nest. A platform that reads only scene version 1 draws the children without the clip or mask.
 */
export type VectorGroup = {
  kind: 'group';
  children: readonly VectorNode[];
  clip?: {d: string; fillRule?: 'nonzero' | 'evenodd'};
  mask?: {children: readonly VectorNode[]; mode?: 'alpha' | 'luminance'};
  opacity?: number;
  transform?: readonly [number, number, number, number, number, number];
};

/** A shape, or a group of nodes. */
export type VectorNode = VectorShape | VectorGroup;

export type VectorFit = 'meet' | 'slice' | 'none';
export type VectorAlign = 'start' | 'center' | 'end';

export type VectorSceneInput = {
  /** The user coordinate space `[x, y, width, height]`; absent: the view's own points. */
  viewBox?: readonly [number, number, number, number] | undefined;
  /** How the box sits in the view; default `meet`. */
  fit?: VectorFit | undefined;
  alignX?: VectorAlign | undefined;
  alignY?: VectorAlign | undefined;
  shapes: readonly VectorNode[];
};

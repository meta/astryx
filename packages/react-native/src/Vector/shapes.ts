// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `VectorPath`: builders for a Vector's shapes, each returning SVG path data (so they mix with hand-written `d`):
 * `rect`, `roundedRect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `arc`, `sector` (a ring or pie slice),
 * `smoothLine` (monotone cubic: never overshoots between points), `naturalLine` (natural cubic spline), `stepLine`
 * (steps halfway between points), plus `bounds(d)` (the tight box around a path's curves).
 * Angles are radians, clockwise from 3 o'clock (screen coordinates).
 */
import {
  arc,
  circle,
  ellipse,
  line,
  naturalLine,
  parsePath,
  polygon,
  polyline,
  rect,
  roundedRect,
  sector,
  smoothLine,
  stepLine,
  tightBounds,
} from './internal/path';

export type VectorPoint = {x: number; y: number};

export const VectorPath = Object.freeze({
  rect,
  roundedRect,
  circle,
  ellipse,
  line,
  polyline,
  polygon,
  arc,
  sector,
  smoothLine,
  naturalLine,
  stepLine,
  /** The tight box around a path's curves. */
  bounds: (
    d: string,
  ): {x: number; y: number; width: number; height: number} => {
    const [x, y, width, height] = tightBounds(parsePath(d));
    return {x, y, width, height};
  },
});

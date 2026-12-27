// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file topology.ts
 * @input Exact paths
 * @output Exports `countParts`: the number of parts and holes of a drawing
 * @position Internal to Lab, build time only; the guard of roundness.ts
 *
 * Cuts the drawing into horizontal rows. Each row holds runs of ink and of
 * background, and runs that touch in two rows are one area.
 */

import {flattenSegment} from './strokeGraph';
import {parse} from './modulate';
import type {ExactPath, Point} from '../format/types';

/** Rows per SVG unit. */
const ROWS = 10;
/** A smaller area is the needle tip of another one, cut off by the rows. SVG units squared. */
const MIN_AREA = 0.05;
/** Background areas join where they overlap by more than this. */
const MIN_TOUCH = 1e-6;
/** Ink joins across a gap up to this: a pinch without width holds two areas together. */
const HAIRLINE = 0.05;

interface Run {
  x0: number;
  x1: number;
  ink: boolean;
  area: number;
  parent: Run | null;
}

function rootOf(run: Run): Run {
  let r = run;
  while (r.parent) {
    r = r.parent;
  }
  return r;
}

function join(a: Run, b: Run): void {
  const [p, q] = [rootOf(a), rootOf(b)];
  if (p !== q) {
    q.parent = p;
    p.area += q.area;
  }
}

function polygonsOf(path: ExactPath): Point[][] {
  const out: Point[][] = [];
  parse(path.d).forEach(s => {
    if (s.kind === 'M') {
      out.push([s.end]);
    } else if (s.kind !== 'Z') {
      out[out.length - 1].push(...flattenSegment(s));
    }
  });
  return out;
}

/** The ink of one path on the line `y`, as intervals. */
function inkAt(
  polygons: readonly Point[][],
  rule: ExactPath['rule'],
  y: number,
): Array<[number, number]> {
  const hits: Array<{x: number; way: number}> = [];
  polygons.forEach(points => {
    points.forEach((b, i) => {
      const a = points[(i || points.length) - 1];
      if (a[1] > y !== b[1] > y) {
        hits.push({
          x: a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]),
          way: b[1] > a[1] ? 1 : -1,
        });
      }
    });
  });
  hits.sort((a, b) => a.x - b.x);
  const out: Array<[number, number]> = [];
  let winding = 0;
  hits.forEach(({x, way}, i) => {
    winding += rule === 'evenodd' ? 1 : way;
    const inside = rule === 'evenodd' ? winding % 2 === 1 : winding !== 0;
    if (inside && i + 1 < hits.length) {
      out.push([x, hits[i + 1].x]);
    }
  });
  return out;
}

/** Counts the connected areas of ink, and the areas of background that ink surrounds. */
export function countParts(paths: readonly ExactPath[]): {
  parts: number;
  holes: number;
} {
  const drawings = paths.map(p => ({rule: p.rule, polygons: polygonsOf(p)}));
  const ys = drawings.flatMap(d => d.polygons.flat().map(p => p[1]));
  if (!ys.length) {
    return {parts: 0, holes: 0};
  }
  const first = Math.floor(Math.min(...ys) * ROWS) - 1;
  const last = Math.ceil(Math.max(...ys) * ROWS) + 1;
  const runs: Run[] = [];
  let above: Run[] = [];
  for (let row = first; row <= last; row++) {
    const y = (row + 0.5) / ROWS;
    const ink = drawings
      .flatMap(d => inkAt(d.polygons, d.rule, y))
      .sort((a, b) => a[0] - b[0]);
    const here: Run[] = [];
    let x = -Infinity;
    const add = (x0: number, x1: number, isInk: boolean) =>
      here.push({
        x0,
        x1,
        ink: isInk,
        area: (x1 - x0) / ROWS,
        parent: null,
      });
    ink.forEach(([from, to]) => {
      const previous = here[here.length - 1];
      if (previous && from <= x + MIN_TOUCH) {
        // Two paths overlap.
        const end = Math.max(previous.x1, to);
        previous.area += (end - previous.x1) / ROWS;
        previous.x1 = x = end;
        return;
      }
      add(x, from, false);
      add(from, to, true);
      x = to;
    });
    add(x, Infinity, false);
    here.forEach(run => {
      above.forEach(other => {
        const touch = Math.min(run.x1, other.x1) - Math.max(run.x0, other.x0);
        if (
          run.ink === other.ink &&
          touch > (run.ink ? -HAIRLINE : MIN_TOUCH)
        ) {
          join(other, run);
        }
      });
    });
    runs.push(...here);
    above = here;
  }
  const areas = runs.filter(r => !r.parent && r.area >= MIN_AREA);
  const parts = areas.filter(r => r.ink).length;
  // The background around the drawing is not a hole.
  return {parts, holes: areas.length - parts - 1};
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file colorAreas.ts
 * @input The outline of an icon as polygons, one entry per part
 * @output Exports `colorAreas`: which enclosed areas take the second colour
 * @position TopoIcon playground; the Body and Detail choices of the duotone style
 *
 * An enclosed area is a hole of the outline. Areas that share a stroke belong
 * to one object. Each object shades its largest area (body) or its smallest
 * area (detail), and areas that match in size and shape are chosen together.
 */

import type {
  Loop,
  Point,
} from '../../../../../../../packages/lab/src/topoicon/format/types';

/** One part of an outline and the areas it encloses. */
export interface PolygonPart {
  outer: Loop;
  holes: Loop[];
}

/** One flag per enclosed area, part by part. */
export interface ColorAreas {
  body: boolean[];
  detail: boolean[];
}

/** Distance between the points that measure how much border two areas share. */
const BORDER_STEP = 0.4;
/** Areas this many stroke widths apart, or less, are on two sides of one stroke. */
const STROKE_REACH = 1.35;
/** Share of an area's border that must be next to another area to join them. */
const SHARED_BORDER = 0.12;
/** Largest difference in area and in side length between matching areas. */
const MATCH_AREA = 0.06;
const MATCH_SIDE = 0.4;

/** Left, top, right and bottom of a polygon. */
export function boundsOf(loop: Loop): [number, number, number, number] {
  const xs = loop.map(p => p[0]);
  const ys = loop.map(p => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Whether a point is inside a polygon. */
export function isInside([x, y]: Point, loop: Loop): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [ax, ay] = loop[i];
    const [bx, by] = loop[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
      inside = !inside;
    }
  }
  return inside;
}

function areaOf(loop: Loop): number {
  let twice = 0;
  loop.forEach(([x, y], i) => {
    const [nextX, nextY] = loop[(i + 1) % loop.length];
    twice += x * nextY - nextX * y;
  });
  return Math.abs(twice / 2);
}

/** Points along the border, at most BORDER_STEP apart. */
function borderPoints(loop: Loop): Point[] {
  return loop.flatMap(([x, y], i) => {
    const [nextX, nextY] = loop[(i + 1) % loop.length];
    const length = Math.hypot(nextX - x, nextY - y);
    const count = Math.max(1, Math.ceil(length / BORDER_STEP));
    return Array.from({length: count}, (_, k): Point => [
      x + ((nextX - x) * k) / count,
      y + ((nextY - y) * k) / count,
    ]);
  });
}

function distanceTo([x, y]: Point, loop: Loop): number {
  let best = Infinity;
  loop.forEach(([ax, ay], i) => {
    const [bx, by] = loop[(i + 1) % loop.length];
    const dx = bx - ax;
    const dy = by - ay;
    const squared = dx * dx + dy * dy || 1e-9;
    const t = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (y - ay) * dy) / squared),
    );
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  });
  return best;
}

/** Chooses the body and the detail of every object, or null without an enclosed area. */
export function colorAreas(
  parts: readonly PolygonPart[],
  strokeWidth: number,
): ColorAreas | null {
  const areas = parts.flatMap((part, index) =>
    part.holes.map(hole => {
      const [left, top, right, bottom] = boundsOf(hole);
      return {
        part: index,
        outer: part.outer,
        hole,
        size: areaOf(hole),
        sides: [right - left, bottom - top].sort((a, b) => a - b),
        border: borderPoints(hole),
      };
    }),
  );
  if (areas.length === 0) {
    return null;
  }
  type Area = (typeof areas)[number];

  // A mark drawn on another part stays plain.
  const isMark = (area: Area): boolean =>
    areas.some(
      other =>
        other !== area &&
        other.part !== area.part &&
        isInside(area.outer[0], other.hole),
    );
  const followsBorderOf = (area: Area, other: Area): boolean =>
    area.border.filter(
      p => distanceTo(p, other.hole) < strokeWidth * STROKE_REACH,
    ).length /
      area.border.length >
    SHARED_BORDER;
  const isNextTo = (area: Area, other: Area): boolean =>
    area !== other &&
    area.part === other.part &&
    (followsBorderOf(area, other) || followsBorderOf(other, area));
  const matches = (area: Area, other: Area): boolean =>
    Math.abs(area.size - other.size) <
      MATCH_AREA * Math.max(area.size, other.size) &&
    area.sides.every((side, k) => Math.abs(side - other.sides[k]) < MATCH_SIDE);

  const body = new Set<Area>();
  const detail = new Set<Area>();
  const seen = new Set<Area>();
  for (const first of areas) {
    if (seen.has(first)) {
      continue;
    }
    const object: Area[] = [];
    const queue = [first];
    for (let area = queue.pop(); area; area = queue.pop()) {
      if (seen.has(area)) {
        continue;
      }
      const current = area;
      seen.add(current);
      object.push(current);
      queue.push(...areas.filter(other => isNextTo(current, other)));
    }
    if (isMark(object[0])) {
      continue;
    }
    const groups: Area[][] = [];
    for (const area of object) {
      const group = groups.find(g => matches(g[0], area));
      if (group) {
        group.push(area);
      } else {
        groups.push([area]);
      }
    }
    const total = (group: Area[]): number =>
      group.reduce((sum, area) => sum + area.size, 0);
    groups.sort((a, b) => total(b) - total(a));
    groups[0].forEach(area => body.add(area));
    groups[groups.length - 1].forEach(area => detail.add(area));
  }
  return {
    body: areas.map(area => body.has(area)),
    detail: areas.map(area => detail.has(area)),
  };
}

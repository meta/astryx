// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file encodeModel.ts
 * @input Even-odd path data of icons in the 24 unit frame
 * @output Exports `packDrawing`, the slow step for one drawing, and
 *   `encodeModel`, which writes a TopoIcon model file (version 4)
 * @position TopoIcon playground upload; the inverse of Lab's
 *   topoicon/format/core.ts. It uses Lab code only and nothing of this page,
 *   so it can move there.
 */

import {decodeLoopRecord} from '../../../../../../../../packages/lab/src/topoicon/format/decoder';
import type {
  LoopRecord,
  Point,
  SegmentVerb,
} from '../../../../../../../../packages/lab/src/topoicon/format/types';
import {pointInLoop} from '../../../../../../../../packages/lab/src/topoicon/generate/geometry';
import {
  parse,
  resolveParams,
} from '../../../../../../../../packages/lab/src/topoicon/generate/modulate';

/** Coordinates are whole numbers in the file: this many per unit. */
export const QUANT = 100;
/** How far the points that Lab decodes may be from the drawing, in units. */
export const MOST_ERROR = 0.05;

/** A drawing in the numbers of the file. */
export interface PackedDrawing {
  surfaces: Array<{outer: LoopRecord; holes: LoopRecord[]; depth: number}>;
}

export interface ModelVariant {
  drawing: PackedDrawing;
  /** Stroke width in units, or null for a shape that has no stroke. */
  strokeWidth: number | null;
}

export interface ModelEntry {
  name: string;
  /** By variant name: `outline`, `filled`. */
  variants: Readonly<Record<string, ModelVariant>>;
}

const GRID = 24;
const VERSION = 4;
/** Points that Lab may resample a loop to, fewest first. */
const COUNTS = [16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024];
/** Rounding to whole numbers moves a point by up to this much. */
const ROUNDING = Math.SQRT1_2 / QUANT;
/** The longest step between two samples of a curve, in units. */
const STEP = 0.25;
/** The stroke width that Lab draws at its anchor weight. */
const ANCHOR_STROKE = 2;

// ------------------------------------------------------------------ drawing

const samePoint = (a: Point, b: Point): boolean =>
  a[0] === b[0] && a[1] === b[1];

/** The closed loops of path data. Loops without a segment are left out. */
function loopsOf(d: string): LoopRecord[] {
  const loops: LoopRecord[] = [];
  let loop: LoopRecord | null = null;
  let at: Point = [0, 0];
  const whole = (p: Point): Point => {
    const point: Point = [
      Math.round(p[0] * QUANT) || 0,
      Math.round(p[1] * QUANT) || 0,
    ];
    if (!point.every(Number.isSafeInteger)) {
      throw new RangeError('a coordinate is out of range');
    }
    return point;
  };
  const add = (...points: Point[]): void => {
    if (loop && points.some(p => !samePoint(p, at))) {
      loop.segments.push([(points.length - 1) as SegmentVerb, points]);
      at = points[points.length - 1];
    }
  };
  const close = (): void => {
    if (loop) {
      add(loop.start);
      if (loop.segments.length) {
        loops.push(loop);
      }
    }
    loop = null;
  };
  for (const s of parse(d)) {
    if (s.kind === 'M') {
      close();
      at = whole(s.end);
      loop = {n: 0, start: at, segments: []};
    } else if (s.kind === 'A') {
      throw new TypeError('an arc must be curves before it is packed');
    } else if (s.kind !== 'Z') {
      add(
        ...(s.kind === 'C'
          ? [s.c1, s.c2, s.end]
          : s.kind === 'Q'
            ? [s.c1, s.end]
            : [s.end]
        ).map(whole),
      );
    }
  }
  close();
  return loops;
}

/** Points along a loop, in units. */
function sample({start, segments}: LoopRecord): Point[] {
  const points: Point[] = [];
  let from = start;
  for (const [verb, to] of segments) {
    const hull = [from, ...to];
    let length = 0;
    for (let i = 1; i < hull.length; i++) {
      length += Math.hypot(
        hull[i][0] - hull[i - 1][0],
        hull[i][1] - hull[i - 1][1],
      );
    }
    // The ends are enough for a line.
    const steps = verb ? Math.ceil(length / QUANT / STEP) + 3 : 1;
    for (let step = 1; step <= steps; step++) {
      let row: Point[] = hull;
      const t = step / steps;
      while (row.length > 1) {
        row = row
          .slice(1)
          .map((p, i): Point => [
            row[i][0] + (p[0] - row[i][0]) * t,
            row[i][1] + (p[1] - row[i][1]) * t,
          ]);
      }
      points.push([row[0][0] / QUANT, row[0][1] / QUANT]);
    }
    from = to[to.length - 1];
  }
  return points;
}

/** Whether every point is within `most` of a closed polygon. */
function isNear(
  points: readonly Point[],
  polygon: readonly Point[],
  most: number,
): boolean {
  const {length} = polygon;
  // The next point is mostly near the same edge, so the search starts there.
  let edge = 0;
  return points.every(([x, y]) => {
    for (let tried = 0; tried < length; tried++) {
      const i = (edge + tried) % length;
      const [ax, ay] = polygon[i];
      const [bx, by] = polygon[(i + 1) % length];
      const [dx, dy] = [bx - ax, by - ay];
      const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
      const k = Math.min(1, Math.max(0, t));
      if (Math.hypot(ax + k * dx - x, ay + k * dy - y) <= most) {
        edge = i;
        return true;
      }
    }
    return false;
  });
}

/** The fewest points that keep the decoded loop near the drawing. */
function countFor(loop: LoopRecord, points: readonly Point[]): number {
  const most = MOST_ERROR - ROUNDING;
  const n = COUNTS.find(count => {
    const decoded = decodeLoopRecord({...loop, n: count}, QUANT);
    return isNear(points, decoded, most) && isNear(decoded, points, most);
  });
  if (n === undefined) {
    throw new RangeError('a contour has too much detail');
  }
  return n;
}

/** Twice the area; positive when the loop turns clockwise with y down. */
function turn(points: readonly Point[]): number {
  return points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
}

function reversed({n, start, segments}: LoopRecord): LoopRecord {
  const back: LoopRecord['segments'] = segments.map(([verb, points], i) => {
    const from = i ? segments[i - 1][1].slice(-1)[0] : start;
    return [verb, [...points.slice(0, -1).reverse(), from]];
  });
  return {n, start, segments: back.reverse()};
}

/**
 * Packs one drawing: the contours become surfaces with holes, and turn the way
 * that Lab expects. Returns null for a drawing without ink.
 */
export function packDrawing(d: string): PackedDrawing | null {
  const items = loopsOf(d).flatMap(loop => {
    const points = sample(loop);
    const area = turn(points);
    return area ? [{loop, points, area}] : [];
  });
  const nested = items.map(item => {
    const around = items
      .filter(
        other =>
          Math.abs(other.area) > Math.abs(item.area) &&
          // Contours can touch, so one point does not decide.
          item.points.filter(p => pointInLoop(p, other.points)).length * 2 >
            item.points.length,
      )
      .sort((a, b) => Math.abs(a.area) - Math.abs(b.area));
    const isHole = around.length % 2 === 1;
    const record =
      item.area > 0 === isHole ? reversed(item.loop) : {...item.loop};
    record.n = countFor(record, item.points);
    return {item, record, isHole, depth: around.length, parent: around[0]};
  });
  const surfaces = nested
    .filter(({isHole}) => !isHole)
    .map(({item, record, depth}) => ({
      outer: record,
      holes: nested
        .filter(({isHole, parent}) => isHole && parent === item)
        .map(hole => hole.record),
      depth: depth / 2,
    }));
  return surfaces.length ? {surfaces} : null;
}

// --------------------------------------------------------------------- file

/** The Lab weight that a stroke width stands for: 500 is 2 units. */
export function weightOfStroke(width: number): number {
  const {anchorWeight, strokePer100} = resolveParams();
  const weight = anchorWeight + ((width - ANCHOR_STROKE) / strokePer100) * 100;
  // The file has no weight below 1. Its 0 means that there is no weight.
  return Math.max(1, Math.round(weight));
}

/** The stroke width that a weight of a file stands for. */
export function strokeOfWeight(weight: number): number {
  const {anchorWeight, strokePer100} = resolveParams();
  return ANCHOR_STROKE + ((weight - anchorWeight) / 100) * strokePer100;
}

class Writer {
  private bytes = new Uint8Array(1024);
  private length = 0;

  u8(...values: number[]): void {
    this.raw(values);
  }

  raw(values: ArrayLike<number>): void {
    const end = this.length + values.length;
    if (end > this.bytes.length) {
      const grown = new Uint8Array(Math.max(end, this.bytes.length * 2));
      grown.set(this.bytes);
      this.bytes = grown;
    }
    this.bytes.set(values, this.length);
    this.length = end;
  }

  /** Divides instead of shifting: bit operators cut numbers to 32 bits. */
  uvarint(value: number): void {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`${value} is not a whole number from 0`);
    }
    let rest = value;
    while (rest >= 0x80) {
      this.u8((rest % 0x80) + 0x80);
      rest = Math.floor(rest / 0x80);
    }
    this.u8(rest);
  }

  svarint(value: number): void {
    this.uvarint(value < 0 ? -2 * value - 1 : 2 * value);
  }

  string(text: string): void {
    const bytes = new TextEncoder().encode(text);
    this.uvarint(bytes.length);
    this.raw(bytes);
  }

  done(): Uint8Array<ArrayBuffer> {
    return this.bytes.slice(0, this.length);
  }
}

function writeLoop(out: Writer, {n, start, segments}: LoopRecord): void {
  out.uvarint(n);
  out.uvarint(segments.length);
  for (let i = 0; i < segments.length; i += 4) {
    out.u8(
      segments
        .slice(i, i + 4)
        .reduce((byte, [verb], k) => byte + verb * 4 ** k, 0),
    );
  }
  out.svarint(start[0]);
  out.svarint(start[1]);
  let [x, y] = start;
  for (const point of segments.flatMap(([, points]) => points)) {
    out.svarint(point[0] - x);
    out.svarint(point[1] - y);
    [x, y] = point;
  }
}

const COMMANDS = 'MmLlHhVvCcSsQqTtAaZz';
const DECIMALS = Math.log10(QUANT);

/**
 * Writes the loops as path data, which Lab draws as it is at the weight of the
 * drawing. Steps from point to point are shorter than places.
 */
function writePath(out: Writer, loops: readonly LoopRecord[]): void {
  const tokens: Array<[string, number[]]> = [];
  for (const {start, segments} of loops) {
    tokens.push(['M', [...start]]);
    let from = start;
    for (const [verb, points] of segments) {
      const steps = points.flatMap(p => [p[0] - from[0], p[1] - from[1]]);
      const [letter, numbers]: [string, number[]] =
        verb > 0
          ? [verb === 1 ? 'q' : 'c', steps]
          : steps[1] === 0
            ? ['h', [steps[0]]]
            : steps[0] === 0
              ? ['v', [steps[1]]]
              : ['l', steps];
      const last = tokens[tokens.length - 1];
      if (last[0] === letter) {
        last[1].push(...numbers);
      } else {
        tokens.push([letter, numbers]);
      }
      from = points[points.length - 1];
    }
    tokens.push(['z', []]);
  }
  out.uvarint(tokens.length + 1);
  for (const [letter, numbers] of tokens) {
    out.uvarint(COMMANDS.indexOf(letter));
    out.uvarint(numbers.length);
    for (const number of numbers) {
      let mantissa = number;
      let decimals = DECIMALS;
      while (decimals && mantissa % 10 === 0) {
        mantissa /= 10;
        decimals--;
      }
      out.svarint(mantissa * 8 + decimals);
    }
  }
}

/** Names that Lab's reader cannot keep, because it uses a plain object. */
const isUsable = (name: string): boolean =>
  name !== '' && name !== '__proto__' && !/\p{Surrogate}/u.test(name);

/** Writes a model file. Throws for a name that is empty, used twice or not text. */
export function encodeModel(
  icons: readonly ModelEntry[],
): Uint8Array<ArrayBuffer> {
  const loops = new Map<string, number>();
  const loopTable: LoopRecord[] = [];
  const indexOf = (loop: LoopRecord): number => {
    const key = JSON.stringify([loop.n, loop.start, loop.segments]);
    const index = loops.get(key) ?? loopTable.push(loop) - 1;
    loops.set(key, index);
    return index;
  };
  const styles = new Map<string, number>();
  const styleOf = (style: string): number => {
    const index = styles.get(style) ?? styles.size;
    styles.set(style, index);
    return index;
  };

  const body = new Writer();
  body.uvarint(icons.length);
  const names = new Set<string>();
  for (const {name, variants} of icons) {
    if (!isUsable(name) || names.has(name)) {
      throw new TypeError('every icon needs a name of its own');
    }
    names.add(name);
    body.string(name);
    const drawn = Object.entries(variants);
    body.uvarint(drawn.length);
    for (const [style, {drawing, strokeWidth}] of drawn) {
      if (!isUsable(style)) {
        throw new TypeError('a variant needs a name');
      }
      body.uvarint(styleOf(style));
      body.u8(0);
      body.uvarint(drawing.surfaces.length);
      for (const {outer, holes, depth} of drawing.surfaces) {
        body.uvarint(indexOf(outer));
        body.uvarint(holes.length);
        holes.forEach(hole => body.uvarint(indexOf(hole)));
        body.uvarint(depth);
      }
      // Weight limits: there are some, no limit is known, bound by `none`, and
      // no part disappears when small. Without them Lab ignores the weight.
      body.u8(1, 0, 2, 0);
      // What follows: the exact path (1) and the axes (2).
      body.u8(3, 1, 1);
      writePath(
        body,
        drawing.surfaces.flatMap(({outer, holes}) => [outer, ...holes]),
      );
      body.uvarint(strokeWidth === null ? 0 : weightOfStroke(strokeWidth));
      body.uvarint(GRID);
    }
  }

  const out = new Writer();
  out.raw(new TextEncoder().encode('TPO3'));
  // No flags.
  [VERSION, GRID, QUANT, 0].forEach(value => out.uvarint(value));
  out.uvarint(styles.size);
  [...styles.keys()].forEach(style => out.string(style));
  // No sources: the files that a person adds do not name one.
  out.uvarint(0);
  out.uvarint(loopTable.length);
  loopTable.forEach(loop => writeLoop(out, loop));
  out.raw(body.done());
  return out.done();
}

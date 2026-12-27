// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Vector paths for the `Vector` drawing primitive (LIBRARY ADDITION, gap P1 "vector drawing"): SVG path data parsed and
 * normalised to absolute moveTo / lineTo / cubicTo / quadTo / close, so every renderer (iOS CoreGraphics, Android
 * Canvas) reads one tiny command set. Arcs become cubic Béziers here.
 *
 * The compact form (`PathCommands`) is a flat number array: `0 x y` move, `1 x y` line, `2 x1 y1 x2 y2 x y` cubic,
 * `3 x1 y1 x y` quadratic, `4` close. Builders (`rect`, `roundedRect`, `circle`, `ellipse`, `line`, `polyline`,
 * `polygon`, `sector`, `arc`, `smoothLine`) return SVG path data strings, so a caller can mix them with its own `d`.
 */

export type PathCommands = number[];

export const MOVE = 0;
export const LINE = 1;
export const CUBIC = 2;
export const QUAD = 3;
export const CLOSE = 4;

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
const COMMAND = /[MmLlHhVvCcSsQqTtAaZz]/y;
const SPACE = /[\s,]*/y;

/** Thrown for path data that does not parse; the message names the position. */
export function pathSyntaxError(message: string): Error {
  const e = new Error(message);
  e.name = 'PathSyntaxError';
  return e;
}

function tokenize(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  let i = 0;
  const skip = () => {
    SPACE.lastIndex = i;
    SPACE.exec(d);
    i = SPACE.lastIndex;
  };
  skip();
  while (i < d.length) {
    COMMAND.lastIndex = i;
    const c = COMMAND.exec(d);
    if (c) {
      out.push(c[0]);
      i = COMMAND.lastIndex;
    } else {
      NUMBER.lastIndex = i;
      const n = NUMBER.exec(d);
      if (!n) {
        throw pathSyntaxError(`Unexpected "${d[i]}" at ${i} in path data`);
      }
      out.push(Number(n[0]));
      i = NUMBER.lastIndex;
    }
    skip();
  }
  return out;
}

/** Arc flags may be written without separators ("a1 1 0 011 1"); they are single digits 0 or 1. */
function splitFlags(
  tokens: (string | number)[],
  d: string,
): (string | number)[] {
  if (!/[Aa]/.test(d)) {
    return tokens;
  }
  // Re-tokenise arcs with flag-aware scanning when compact flags are present.
  const out: (string | number)[] = [];
  let i = 0;
  let cmd = '';
  let argIndex = 0;
  const skip = () => {
    while (i < d.length && /[\s,]/.test(d[i]!)) {
      i++;
    }
  };
  skip();
  while (i < d.length) {
    const ch = d[i]!;
    if (/[MmLlHhVvCcSsQqTtAaZz]/.test(ch)) {
      out.push(ch);
      cmd = ch;
      argIndex = 0;
      i++;
    } else if (
      (cmd === 'A' || cmd === 'a') &&
      (argIndex % 7 === 3 || argIndex % 7 === 4) &&
      (ch === '0' || ch === '1')
    ) {
      out.push(Number(ch));
      argIndex++;
      i++;
    } else {
      NUMBER.lastIndex = i;
      const n = NUMBER.exec(d);
      if (!n) {
        throw pathSyntaxError(`Unexpected "${ch}" at ${i} in path data`);
      }
      out.push(Number(n[0]));
      argIndex++;
      i = NUMBER.lastIndex;
    }
    skip();
  }
  return out;
}

const ARGS: Record<string, number> = {
  M: 2,
  L: 2,
  H: 1,
  V: 1,
  C: 6,
  S: 4,
  Q: 4,
  T: 2,
  A: 7,
  Z: 0,
};

/** Arc (SVG endpoint parameterisation) to cubic Béziers, appended to `out`. */
function arcToCubics(
  out: number[],
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  angle: number,
  large: number,
  sweep: number,
  x2: number,
  y2: number,
) {
  if (x1 === x2 && y1 === y2) {
    return;
  }
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (rx === 0 || ry === 0) {
    out.push(LINE, x2, y2);
    return;
  }
  const phi = (angle * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  let coef = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) {
    coef = -coef;
  }
  const cxp = (coef * rx * yp) / ry;
  const cyp = (-coef * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const vAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    return a;
  };
  const theta1 = vAngle(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let delta = vAngle(
    (xp - cxp) / rx,
    (yp - cyp) / ry,
    (-xp - cxp) / rx,
    (-yp - cyp) / ry,
  );
  if (!sweep && delta > 0) {
    delta -= 2 * Math.PI;
  }
  if (sweep && delta < 0) {
    delta += 2 * Math.PI;
  }
  const segments = Math.max(
    1,
    Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9),
  );
  const step = delta / segments;
  const k = (4 / 3) * Math.tan(step / 4);
  let t = theta1;
  for (let s = 0; s < segments; s++) {
    const c1 = Math.cos(t);
    const s1 = Math.sin(t);
    const t2 = t + step;
    const c2 = Math.cos(t2);
    const s2 = Math.sin(t2);
    const p = (ex: number, ey: number) =>
      [
        cos * rx * ex - sin * ry * ey + cx,
        sin * rx * ex + cos * ry * ey + cy,
      ] as const;
    const [ax, ay] = p(c1 - k * s1, s1 + k * c1);
    const [bx, by] = p(c2 + k * s2, s2 - k * c2);
    const [ex, ey] = s === segments - 1 ? [x2, y2] : p(c2, s2);
    out.push(CUBIC, ax, ay, bx, by, ex, ey);
    t = t2;
  }
}

/** SVG path data → the compact absolute form. Throws an error named PathSyntaxError for data that does not parse. */
export function parsePath(d: string): PathCommands {
  const tokens = splitFlags(tokenize(d), d);
  const out: number[] = [];
  let i = 0;
  let cmd = '';
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  // The last control point, for S/T reflection.
  let lastC: [number, number] | null = null;
  let lastQ: [number, number] | null = null;
  const num = (): number => {
    const v = tokens[i];
    if (typeof v !== 'number') {
      throw pathSyntaxError(`Expected a number for "${cmd}" in path data`);
    }
    i++;
    return v;
  };
  while (i < tokens.length) {
    const t = tokens[i];
    if (typeof t === 'string') {
      cmd = t;
      i++;
    } else if (cmd === '') {
      throw pathSyntaxError('Path data must start with a command');
    }
    if (cmd.toUpperCase() === 'Z') {
      out.push(CLOSE);
      x = sx;
      y = sy;
      lastC = lastQ = null;
      // Z takes no numbers; a number after it is an error unless a command follows.
      if (typeof tokens[i] === 'number') {
        throw pathSyntaxError('Numbers after "Z" in path data');
      }
      continue;
    }
    if (ARGS[cmd.toUpperCase()] === undefined) {
      throw pathSyntaxError(`Unknown command "${cmd}"`);
    }
    do {
      // Recomputed per pair: the pairs after M are implicit L.
      const upper = cmd.toUpperCase();
      const rel = cmd !== upper;
      const ox = rel ? x : 0;
      const oy = rel ? y : 0;
      switch (upper) {
        case 'M': {
          x = ox + num();
          y = oy + num();
          sx = x;
          sy = y;
          out.push(MOVE, x, y);
          lastC = lastQ = null;
          // Further pairs after M are implicit L.
          cmd = rel ? 'l' : 'L';
          break;
        }
        case 'L':
          x = ox + num();
          y = oy + num();
          out.push(LINE, x, y);
          lastC = lastQ = null;
          break;
        case 'H':
          x = ox + num();
          out.push(LINE, x, y);
          lastC = lastQ = null;
          break;
        case 'V':
          y = oy + num();
          out.push(LINE, x, y);
          lastC = lastQ = null;
          break;
        case 'C': {
          const x1 = ox + num();
          const y1 = oy + num();
          const x2 = ox + num();
          const y2 = oy + num();
          x = ox + num();
          y = oy + num();
          out.push(CUBIC, x1, y1, x2, y2, x, y);
          lastC = [x2, y2];
          lastQ = null;
          break;
        }
        case 'S': {
          const x1: number = lastC ? 2 * x - lastC[0] : x;
          const y1: number = lastC ? 2 * y - lastC[1] : y;
          const x2 = ox + num();
          const y2 = oy + num();
          x = ox + num();
          y = oy + num();
          out.push(CUBIC, x1, y1, x2, y2, x, y);
          lastC = [x2, y2];
          lastQ = null;
          break;
        }
        case 'Q': {
          const x1 = ox + num();
          const y1 = oy + num();
          x = ox + num();
          y = oy + num();
          out.push(QUAD, x1, y1, x, y);
          lastQ = [x1, y1];
          lastC = null;
          break;
        }
        case 'T': {
          const x1: number = lastQ ? 2 * x - lastQ[0] : x;
          const y1: number = lastQ ? 2 * y - lastQ[1] : y;
          x = ox + num();
          y = oy + num();
          out.push(QUAD, x1, y1, x, y);
          lastQ = [x1, y1];
          lastC = null;
          break;
        }
        case 'A': {
          const rx = num();
          const ry = num();
          const rot = num();
          const large = num() ? 1 : 0;
          const sweep = num() ? 1 : 0;
          const nx = ox + num();
          const ny = oy + num();
          arcToCubics(out, x, y, rx, ry, rot, large, sweep, nx, ny);
          x = nx;
          y = ny;
          lastC = lastQ = null;
          break;
        }
      }
    } while (typeof tokens[i] === 'number');
  }
  return out;
}

/** The compact form back to SVG path data (tests and debugging). */
export function formatPath(p: PathCommands): string {
  const parts: string[] = [];
  const n = (v: number) => String(Math.round(v * 1000) / 1000);
  for (let i = 0; i < p.length;) {
    const c = p[i]!;
    if (c === MOVE) {
      parts.push(`M${n(p[i + 1]!)} ${n(p[i + 2]!)}`);
      i += 3;
    } else if (c === LINE) {
      parts.push(`L${n(p[i + 1]!)} ${n(p[i + 2]!)}`);
      i += 3;
    } else if (c === CUBIC) {
      parts.push(`C${[1, 2, 3, 4, 5, 6].map(k => n(p[i + k]!)).join(' ')}`);
      i += 7;
    } else if (c === QUAD) {
      parts.push(`Q${[1, 2, 3, 4].map(k => n(p[i + k]!)).join(' ')}`);
      i += 5;
    } else {
      parts.push('Z');
      i += 1;
    }
  }
  return parts.join('');
}

/** The bounding box of the path's points (control points included: a cheap superset of the curve's own box). */
export function pathBounds(p: PathCommands): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < p.length;) {
    const c = p[i]!;
    const count =
      c === MOVE || c === LINE ? 2 : c === CUBIC ? 6 : c === QUAD ? 4 : 0;
    for (let k = 1; k <= count; k += 2) {
      const px = p[i + k]!;
      const py = p[i + k + 1]!;
      if (px < minX) {
        minX = px;
      }
      if (px > maxX) {
        maxX = px;
      }
      if (py < minY) {
        minY = py;
      }
      if (py > maxY) {
        maxY = py;
      }
    }
    i += 1 + count;
  }
  if (minX === Infinity) {
    return {x: 0, y: 0, width: 0, height: 0};
  }
  return {x: minX, y: minY, width: maxX - minX, height: maxY - minY};
}

// ---------------------------------------------------------------------------------------------------------------
// Builders (SVG path data)
// ---------------------------------------------------------------------------------------------------------------

const f = (v: number) => String(Math.round(v * 1000) / 1000);

export type Point = {x: number; y: number};

export function rect(
  x: number,
  y: number,
  width: number,
  height: number,
): string {
  return `M${f(x)} ${f(y)}H${f(x + width)}V${f(y + height)}H${f(x)}Z`;
}

/** A rectangle with corner radii: one number, or `[topLeft, topRight, bottomRight, bottomLeft]` (clamped to fit). */
export function roundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number | readonly [number, number, number, number],
): string {
  const max = Math.min(Math.abs(width), Math.abs(height)) / 2;
  const [tl, tr, br, bl] = (
    typeof radius === 'number' ? [radius, radius, radius, radius] : radius
  ).map(r => Math.max(0, Math.min(r, max)));
  if (!tl && !tr && !br && !bl) {
    return rect(x, y, width, height);
  }
  return [
    `M${f(x + tl!)} ${f(y)}`,
    `H${f(x + width - tr!)}`,
    tr ? `A${f(tr)} ${f(tr)} 0 0 1 ${f(x + width)} ${f(y + tr)}` : '',
    `V${f(y + height - br!)}`,
    br ? `A${f(br)} ${f(br)} 0 0 1 ${f(x + width - br)} ${f(y + height)}` : '',
    `H${f(x + bl!)}`,
    bl ? `A${f(bl)} ${f(bl)} 0 0 1 ${f(x)} ${f(y + height - bl)}` : '',
    `V${f(y + tl!)}`,
    tl ? `A${f(tl)} ${f(tl)} 0 0 1 ${f(x + tl)} ${f(y)}` : '',
    'Z',
  ].join('');
}

export function ellipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): string {
  return `M${f(cx - rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx + rx)} ${f(cy)}A${f(rx)} ${f(ry)} 0 1 0 ${f(cx - rx)} ${f(cy)}Z`;
}

export function circle(cx: number, cy: number, r: number): string {
  return ellipse(cx, cy, r, r);
}

export function line(x1: number, y1: number, x2: number, y2: number): string {
  return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
}

export function polyline(points: readonly Point[]): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${f(p.x)} ${f(p.y)}`)
    .join('');
}

export function polygon(points: readonly Point[]): string {
  return points.length === 0 ? '' : `${polyline(points)}Z`;
}

/** An arc of a circle from `start` to `end` (radians, clockwise from 3 o'clock in screen coordinates), unclosed. */
export function arc(
  cx: number,
  cy: number,
  r: number,
  start: number,
  end: number,
): string {
  const sweep = end - start;
  if (Math.abs(sweep) >= Math.PI * 2 - 1e-9) {
    return circle(cx, cy, r);
  }
  const x0 = cx + r * Math.cos(start);
  const y0 = cy + r * Math.sin(start);
  const x1 = cx + r * Math.cos(end);
  const y1 = cy + r * Math.sin(end);
  return `M${f(x0)} ${f(y0)}A${f(r)} ${f(r)} 0 ${Math.abs(sweep) > Math.PI ? 1 : 0} ${sweep >= 0 ? 1 : 0} ${f(x1)} ${f(y1)}`;
}

/** A ring sector (donut slice) between radii `inner` (0 for a pie slice) and `outer`, angles as `arc`. */
export function sector(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  start: number,
  end: number,
): string {
  const sweep = end - start;
  if (Math.abs(sweep) >= Math.PI * 2 - 1e-9) {
    return inner > 0
      ? `${circle(cx, cy, outer)}${circle(cx, cy, inner)}`
      : circle(cx, cy, outer);
  }
  const large = Math.abs(sweep) > Math.PI ? 1 : 0;
  const dir = sweep >= 0 ? 1 : 0;
  const p = (r: number, a: number) =>
    `${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`;
  if (inner <= 0) {
    return `M${f(cx)} ${f(cy)}L${p(outer, start)}A${f(outer)} ${f(outer)} 0 ${large} ${dir} ${p(outer, end)}Z`;
  }
  return `M${p(outer, start)}A${f(outer)} ${f(outer)} 0 ${large} ${dir} ${p(outer, end)}L${p(inner, end)}A${f(inner)} ${f(inner)} 0 ${large} ${1 - dir} ${p(inner, start)}Z`;
}

/**
 * A smooth line through `points` (sorted by x): monotone cubic interpolation (Fritsch–Carlson), which never overshoots
 * between points, as charts need (a curve never dips below a zero baseline the data does not cross).
 */
export function smoothLine(points: readonly Point[]): string {
  const n = points.length;
  if (n < 3) {
    return polyline(points);
  }
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = points[i + 1]!.x - points[i]!.x;
    dx.push(h);
    m.push(h === 0 ? 0 : (points[i + 1]!.y - points[i]!.y) / h);
  }
  const t: number[] = [m[0]!];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1]! * m[i]! <= 0) {
      t.push(0);
    } else {
      const w1 = 2 * dx[i]! + dx[i - 1]!;
      const w2 = dx[i]! + 2 * dx[i - 1]!;
      t.push((w1 + w2) / (w1 / m[i - 1]! + w2 / m[i]!));
    }
  }
  t.push(m[n - 2]!);
  let d = `M${f(points[0]!.x)} ${f(points[0]!.y)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const h = dx[i]! / 3;
    d += `C${f(p0.x + h)} ${f(p0.y + h * t[i]!)} ${f(p1.x - h)} ${f(p1.y - h * t[i + 1]!)} ${f(p1.x)} ${f(p1.y)}`;
  }
  return d;
}

type Affine = readonly [number, number, number, number, number, number];

/** The path transformed by `t` (`[a, b, c, d, e, f]`: x' = a·x + c·y + e, y' = b·x + d·y + f). */
export function transformPath(p: PathCommands, t: Affine): PathCommands {
  const out = p.slice();
  for (let i = 0; i < out.length;) {
    const c = out[i]!;
    const count =
      c === MOVE || c === LINE ? 2 : c === CUBIC ? 6 : c === QUAD ? 4 : 0;
    for (let k = 1; k <= count; k += 2) {
      const x = out[i + k]!;
      const y = out[i + k + 1]!;
      out[i + k] = t[0] * x + t[2] * y + t[4];
      out[i + k + 1] = t[1] * x + t[3] * y + t[5];
    }
    i += 1 + count;
  }
  return out;
}

/** The roots in (0, 1) of a·t² + b·t + c (a cubic's or a quadratic's derivative). */
function unitRoots(a: number, b: number, c: number): number[] {
  const out: number[] = [];
  const keep = (t: number) => {
    if (t > 0 && t < 1) {
      out.push(t);
    }
  };
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) {
      keep(-c / b);
    }
    return out;
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) {
    return out;
  }
  const s = Math.sqrt(disc);
  keep((-b + s) / (2 * a));
  keep((-b - s) / (2 * a));
  return out;
}

/**
 * The tight bounding box of the path's curves (curve extrema, not control points), `[x, y, width, height]`: the box
 * a gradient in box units maps to (the platform renderers use it as written, so every one maps the same box).
 */
export function tightBounds(p: PathCommands): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const add = (x: number, y: number) => {
    if (x < minX) {
      minX = x;
    }
    if (x > maxX) {
      maxX = x;
    }
    if (y < minY) {
      minY = y;
    }
    if (y > maxY) {
      maxY = y;
    }
  };
  let x0 = 0;
  let y0 = 0;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < p.length;) {
    const c = p[i]!;
    if (c === MOVE || c === LINE) {
      x0 = p[i + 1]!;
      y0 = p[i + 2]!;
      if (c === MOVE) {
        sx = x0;
        sy = y0;
      }
      add(x0, y0);
      i += 3;
    } else if (c === CUBIC) {
      const [x1, y1, x2, y2, x3, y3] = [
        p[i + 1]!,
        p[i + 2]!,
        p[i + 3]!,
        p[i + 4]!,
        p[i + 5]!,
        p[i + 6]!,
      ];
      add(x0, y0);
      add(x3, y3);
      const at = (t: number, a: number, b: number, cc: number, d: number) => {
        const u = 1 - t;
        return (
          u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * cc + t * t * t * d
        );
      };
      for (const t of unitRoots(
        3 * (-x0 + 3 * x1 - 3 * x2 + x3),
        6 * (x0 - 2 * x1 + x2),
        3 * (x1 - x0),
      )) {
        add(at(t, x0, x1, x2, x3), at(t, y0, y1, y2, y3));
      }
      for (const t of unitRoots(
        3 * (-y0 + 3 * y1 - 3 * y2 + y3),
        6 * (y0 - 2 * y1 + y2),
        3 * (y1 - y0),
      )) {
        add(at(t, x0, x1, x2, x3), at(t, y0, y1, y2, y3));
      }
      x0 = x3;
      y0 = y3;
      i += 7;
    } else if (c === QUAD) {
      const [x1, y1, x2, y2] = [p[i + 1]!, p[i + 2]!, p[i + 3]!, p[i + 4]!];
      add(x0, y0);
      add(x2, y2);
      const at = (t: number, a: number, b: number, cc: number) =>
        (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * cc;
      for (const t of unitRoots(0, 2 * (x0 - 2 * x1 + x2), 2 * (x1 - x0))) {
        add(at(t, x0, x1, x2), at(t, y0, y1, y2));
      }
      for (const t of unitRoots(0, 2 * (y0 - 2 * y1 + y2), 2 * (y1 - y0))) {
        add(at(t, x0, x1, x2), at(t, y0, y1, y2));
      }
      x0 = x2;
      y0 = y2;
      i += 5;
    } else {
      x0 = sx;
      y0 = sy;
      i += 1;
    }
  }
  if (minX === Infinity) {
    return [0, 0, 0, 0];
  }
  return [minX, minY, maxX - minX, maxY - minY];
}

/**
 * A natural cubic spline through `points` (sorted by x; core charts' `natural` curve, d3's curveNatural): second
 * derivative zero at both ends, solved per axis (Thomas algorithm, linear time).
 */
export function naturalLine(points: readonly Point[]): string {
  const n = points.length - 1;
  if (n < 2) {
    return polyline(points);
  }
  const controls = (v: number[]): [number[], number[]] => {
    const a = Array.from({length: n}, () => 0);
    const b = Array.from({length: n}, () => 0);
    const r = Array.from({length: n}, () => 0);
    a[0] = 0;
    b[0] = 2;
    r[0] = v[0]! + 2 * v[1]!;
    for (let i = 1; i < n - 1; i++) {
      a[i] = 1;
      b[i] = 4;
      r[i] = 4 * v[i]! + 2 * v[i + 1]!;
    }
    a[n - 1] = 2;
    b[n - 1] = 7;
    r[n - 1] = 8 * v[n - 1]! + v[n]!;
    for (let i = 1; i < n; i++) {
      const m = a[i]! / b[i - 1]!;
      b[i] = b[i]! - m;
      r[i] = r[i]! - m * r[i - 1]!;
    }
    const p1 = Array.from({length: n}, () => 0);
    p1[n - 1] = r[n - 1]! / b[n - 1]!;
    for (let i = n - 2; i >= 0; i--) {
      p1[i] = (r[i]! - p1[i + 1]!) / b[i]!;
    }
    const p2 = Array.from({length: n}, () => 0);
    p2[n - 1] = (v[n]! + p1[n - 1]!) / 2;
    for (let i = 0; i < n - 1; i++) {
      p2[i] = 2 * v[i + 1]! - p1[i + 1]!;
    }
    return [p1, p2];
  };
  const [x1, x2] = controls(points.map(p => p.x));
  const [y1, y2] = controls(points.map(p => p.y));
  let d = `M${f(points[0]!.x)} ${f(points[0]!.y)}`;
  for (let i = 0; i < n; i++) {
    d += `C${f(x1[i]!)} ${f(y1[i]!)} ${f(x2[i]!)} ${f(y2[i]!)} ${f(points[i + 1]!.x)} ${f(points[i + 1]!.y)}`;
  }
  return d;
}

/** A step line through `points` (core charts' `step` curve, d3's curveStep): the value changes halfway between points. */
export function stepLine(points: readonly Point[]): string {
  if (points.length < 2) {
    return polyline(points);
  }
  let d = `M${f(points[0]!.x)} ${f(points[0]!.y)}`;
  for (let i = 1; i < points.length; i++) {
    const mid = (points[i - 1]!.x + points[i]!.x) / 2;
    d += `H${f(mid)}V${f(points[i]!.y)}`;
  }
  return `${d}H${f(points[points.length - 1]!.x)}`;
}

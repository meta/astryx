// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file colorRoles.ts
 * @input A decoded master, a stroke width and optional authored roles
 * @output Exports assign and MASS_RATIO
 * @position Internal to Lab; picks duotone colour roles for topoicon glyphs
 *
 * The main body carries the primary colour. Interior detail, modifiers in
 * the right-hand modifier zone and small marks carry the secondary colour.
 * Parts of comparable mass with no smaller part stay one colour and are
 * flagged as ambiguous. Authored roles always win.
 */

import type {ColorRole, Loop, Point, Surface} from '../format/types';

/** A part with less than this share of the main body's ink is a small mark. */
export const MASS_RATIO = 0.5;

/** Options for {@link assign}. */
export interface AssignOptions {
  /** Stroke width in units. Default 2. */
  stroke?: number;
  /** Authored role per surface. A valid role overrides the classifier. */
  authored?: ReadonlyArray<string | null | undefined>;
  /** The glyph is filled: thin knockouts are marks. */
  filled?: boolean;
}

/** A hole of a filled glyph that paints in the secondary colour. */
export interface Knockout {
  surface: number;
  hole: number;
}

/** The result of {@link assign}. */
export interface ColorRolesResult {
  roles: ColorRole[];
  knockouts: Knockout[];
  ambiguous: boolean;
  reasons: string[];
}

type RoleSurface = Pick<Surface, 'outer' | 'holes'>;

function area(l: Loop): number {
  let a = 0;
  for (let i = 0; i < l.length; i++) {
    const p = l[i],
      q = l[(i + 1) % l.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a / 2);
}

function inside(pt: Point, poly: Loop): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (
      a[1] > pt[1] !== b[1] > pt[1] &&
      pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]
    ) {
      c = !c;
    }
  }
  return c;
}

function centroid(l: Loop): Point {
  let x = 0,
    y = 0;
  for (const p of l) {
    x += p[0];
    y += p[1];
  }
  return [x / l.length, y / l.length];
}

function ink(s: RoleSurface): number {
  let a = area(s.outer);
  for (const h of s.holes) {
    a -= area(h);
  }
  return a;
}

/** Mean width of a hole: twice its area over its perimeter. */
function width(h: Loop): number {
  let per = 0;
  for (let i = 0; i < h.length; i++) {
    const p = h[i],
      q = h[(i + 1) % h.length];
    per += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  return (2 * area(h)) / Math.max(per, 1e-9);
}

function gap(a: Loop, b: Loop): number {
  let best = Infinity;
  for (const p of a) {
    for (const q of b) {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < best) {
        best = d;
      }
    }
  }
  return best;
}

function bbox(l: Loop): [number, number, number, number] {
  const b: [number, number, number, number] = [
    Infinity,
    Infinity,
    -Infinity,
    -Infinity,
  ];
  for (const p of l) {
    b[0] = Math.min(b[0], p[0]);
    b[1] = Math.min(b[1], p[1]);
    b[2] = Math.max(b[2], p[0]);
    b[3] = Math.max(b[3], p[1]);
  }
  return b;
}

/** The modifier zone is the right side of the frame, where badges sit. */
function inModifierZone(l: Loop): boolean {
  return bbox(l)[0] >= 13;
}

/**
 * Assigns a primary or secondary colour role to each surface of a master.
 */
export function assign(
  master: {surfaces?: readonly RoleSurface[]},
  options?: AssignOptions,
): ColorRolesResult {
  const o = options ?? {};
  const stroke = o.stroke || 2;
  const surfaces = master.surfaces ?? [];
  const n = surfaces.length;
  const roles = new Array<ColorRole>(n).fill('primary');
  const reasons: string[] = [];
  const knockouts: Knockout[] = [];
  if (!n) {
    return {roles, knockouts, ambiguous: false, reasons};
  }
  const masses = surfaces.map(ink);
  let main = 0;
  masses.forEach((m, i) => {
    if (m > masses[main]) {
      main = i;
    }
  });
  const big = masses[main];
  const mainBody = surfaces[main];
  const inHoleOfMain = (s: RoleSurface): boolean => {
    const c = centroid(s.outer);
    return mainBody.holes.some(h => inside(c, h));
  };
  // A single small part next to the body and on its centre line is part of
  // the body (a clapper, a battery terminal). Repeated similar marks (rain
  // drops, level bars) are not.
  const mb = bbox(mainBody.outer),
    mcx = (mb[0] + mb[2]) / 2,
    mcy = (mb[1] + mb[3]) / 2;
  const attached = (i: number): boolean => {
    const s = surfaces[i],
      c = centroid(s.outer);
    if (gap(s.outer, mainBody.outer) > 1.25 * stroke) {
      return false;
    }
    if (Math.abs(c[0] - mcx) > 1.2 && Math.abs(c[1] - mcy) > 1.2) {
      return false;
    }
    const similar = masses.filter(
      (m, j) =>
        j !== i &&
        j !== main &&
        !inHoleOfMain(surfaces[j]) &&
        Math.abs(m - masses[i]) <= 0.3 * masses[i],
    );
    return similar.length === 0;
  };
  let smaller = 0,
    comparable = 0;
  surfaces.forEach((s, i) => {
    if (i === main) {
      return;
    }
    if (inHoleOfMain(s)) {
      roles[i] = 'secondary';
      reasons.push(i + ': interior detail inside the main body');
      return;
    }
    if (masses[i] < MASS_RATIO * big && attached(i)) {
      reasons.push(i + ': attached part of the main body');
      return;
    }
    const modifier =
      inModifierZone(s.outer) &&
      !inModifierZone(mainBody.outer) &&
      masses[i] < 0.8 * big;
    if (modifier) {
      roles[i] = 'secondary';
      smaller++;
      reasons.push(i + ': modifier in the modifier zone');
      return;
    }
    if (masses[i] < MASS_RATIO * big) {
      roles[i] = 'secondary';
      smaller++;
      reasons.push(i + ': small mark');
      return;
    }
    comparable++;
  });
  let ambiguous = false;
  if (comparable && !smaller && roles.every(r => r === 'primary')) {
    ambiguous = true;
    reasons.push(
      'two or more parts of comparable mass: one colour; author a role',
    );
  }
  // In a filled glyph, a thin knockout that is not the outline's counter is
  // a mark and paints in the secondary colour.
  if (o.filled && n === 1) {
    mainBody.holes.forEach((h, hi) => {
      if (width(h) <= 1.6 * stroke && area(h) < 0.4 * area(mainBody.outer)) {
        knockouts.push({surface: main, hole: hi});
      }
    });
    if (knockouts.length) {
      reasons.push(
        'filled: ' + knockouts.length + ' knockout mark(s) paint secondary',
      );
    }
  }
  (o.authored ?? []).forEach((r, i) => {
    if (r === 'primary' || r === 'secondary') {
      roles[i] = r;
    }
  });
  return {roles, knockouts, ambiguous, reasons};
}

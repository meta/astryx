// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sharpDraft.ts
 * @input A decoded master and a squareness amount k (0..1)
 * @output Exports draft, which returns a copy with corner arcs squared
 * @position Internal to Lab; proposes the sharp end of the roundness axis
 *
 * Squares only the arcs that roles.ts calls `corner` and keeps intrinsic
 * arcs. Each corner arc moves onto its own end tangents: the first half
 * onto the incoming tangent, the second half onto the outgoing one. At
 * k = 1 they meet in a square corner. Dots and protected parts stay.
 */

import {classify} from './roles';
import type {Arc, RolesResult} from './roles';
import type {Critical, Loop, Point, Surface} from './types';

/** The result of {@link draft}: a copy of the master plus the roles it used. */
export interface SharpDraft {
  surfaces: Surface[];
  critical: Critical | null;
  roles: RolesResult;
}

/** Projects p onto the line through a with unit direction d. */
function project(p: Point, a: Point, d: Point): Point {
  const t = (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1];
  return [a[0] + d[0] * t, a[1] + d[1] * t];
}

function unit(a: Point, b: Point): Point {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}

function squareArc(loop: Loop, arc: Arc, k: number): void {
  const n = loop.length;
  const idx: number[] = [];
  for (let i = arc.from; ; i = (i + 1) % n) {
    idx.push(i);
    if (i === arc.to) {
      break;
    }
    if (idx.length > n) {
      return;
    }
  }
  if (idx.length < 3) {
    return;
  }
  const a0 = loop[(arc.from - 1 + n) % n],
    a1 = loop[arc.from];
  const b0 = loop[arc.to],
    b1 = loop[(arc.to + 1) % n];
  const da = unit(a0, a1),
    db = unit(b0, b1);
  const den = da[0] * db[1] - da[1] * db[0];
  if (Math.abs(den) < 1e-6) {
    return;
  }
  const t = ((b0[0] - a1[0]) * db[1] - (b0[1] - a1[1]) * db[0]) / den;
  const corner: Point = [a1[0] + da[0] * t, a1[1] + da[1] * t];
  if (
    t < 0 ||
    Math.hypot(corner[0] - a1[0], corner[1] - a1[1]) > 3 * arc.radius + 1
  ) {
    return;
  }
  const half = idx.length / 2;
  const orig = idx.map((j): Point => [loop[j][0], loop[j][1]]);
  idx.forEach((j, m) => {
    let target = m < half ? project(orig[m], a1, da) : project(orig[m], b0, db);
    // Points beyond the corner along a tangent collapse onto the corner.
    const along =
      m < half
        ? (target[0] - a1[0]) * da[0] + (target[1] - a1[1]) * da[1]
        : (b0[0] - target[0]) * db[0] + (b0[1] - target[1]) * db[1];
    if (along > t || along < 0) {
      target = corner;
    }
    if (Math.abs(m - (idx.length - 1) / 2) < 0.6) {
      target = corner;
    }
    loop[j] = [
      orig[m][0] + (target[0] - orig[m][0]) * k,
      orig[m][1] + (target[1] - orig[m][1]) * k,
    ];
  });
}

const COPIED_KEYS = ['depth', 'opacity', 'role', 'round'] as const;

/**
 * Drafts a sharp master: squares the corner arcs by k (default 1).
 * The input master does not change.
 */
export function draft(
  master: {surfaces: readonly Surface[]; critical?: Critical | null},
  k = 1,
): SharpDraft {
  const roles = classify(master, {stroke: 2});
  const surfaces = master.surfaces.map((s, i): Surface => {
    const r = roles.surfaces[i];
    const copy: Surface = {
      outer: s.outer.map((p): Point => [p[0], p[1]]),
      holes: s.holes.map(h => h.map((p): Point => [p[0], p[1]])),
    };
    for (const key of COPIED_KEYS) {
      if (s[key] !== undefined) {
        Object.assign(copy, {[key]: s[key]});
      }
    }
    if (r.role === 'dot' || s.role === 'protected' || s.round === false) {
      return copy;
    }
    const loops = [copy.outer, ...copy.holes];
    r.arcs.forEach((arcs, li) => {
      for (const arc of arcs) {
        if (arc.kind === 'corner') {
          squareArc(loops[li], arc, k);
        }
      }
    });
    return copy;
  });
  return {surfaces, critical: master.critical || null, roles};
}

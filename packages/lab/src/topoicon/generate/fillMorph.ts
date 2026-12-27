// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file fillMorph.ts
 * @input The outline drawing's exact paths and a fill strategy
 * @output Exports `holes`, `fill`, `defaultFill` and the fill parameters
 * @position Internal to Lab; the `fill` morph of the variant build
 *
 * Builds a filled variant from the outline drawing by filling chosen holes.
 * The kept contours keep their commands and numbers, so a drawn filled
 * master can be coded as a point delta against the result.
 */

import {
  pointAt,
  prepare,
  resolveParams,
  type ParamLevel,
  type ParamSpec,
} from './modulate';
import type {ExactPath, Point} from '../format/types';

export const PARAMS = {
  fillMinWidth: {
    type: 'number',
    default: 1.6,
    min: 0,
    max: 24,
    doc: 'Default rule: a hole whose average width (2 x area / perimeter) is below this is a knockout (a cut line) and stays open; wider holes are filled.',
  },
  fillMinArea: {
    type: 'number',
    default: 0,
    min: 0,
    max: 576,
    doc: 'Default rule: holes smaller than this area (u2) stay open.',
  },
} as const satisfies Record<string, ParamSpec>;

export type FillParamName = keyof typeof PARAMS;

/** Fill parameters, plus weight-modulation parameters for the ink-side test. */
export type FillParams = Partial<Record<FillParamName, number>> & {
  modulate?: ParamLevel;
};

/** One hole contour: ink on its outer side. */
export interface Hole {
  /** The contour's index over all paths in paint order. */
  id: number;
  path: number;
  contour: number;
  area: number;
  /** Average width: 2 x area / perimeter. */
  width: number;
  /** Ids of the contours inside this hole. */
  inner: number[];
}

/**
 * Which holes to fill. `mask` bit i set = fill the hole with contour id i.
 * It is a number so that it fits the format's morph parameters.
 */
export interface FillStrategy {
  mask?: number | null;
}

const FILL_PARAM_NAMES = Object.keys(PARAMS) as FillParamName[];

function resolve(
  params: FillParams | null | undefined,
): Record<FillParamName, number> {
  return Object.fromEntries(
    FILL_PARAM_NAMES.map(k => {
      const v = params ? params[k] : undefined;
      return [k, v !== undefined ? v : PARAMS[k].default];
    }),
  ) as Record<FillParamName, number>;
}

function contoursOf(d: string): string[] {
  return d.match(/[Mm][^Mm]*/g) ?? [];
}

function inside(pt: Point, poly: Point[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (
      a[1] > pt[1] !== b[1] > pt[1] &&
      pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1] + 1e-12) + a[0]
    ) {
      c = !c;
    }
  }
  return c;
}

/** Lists every hole contour with a stable id, its area, average width and what sits inside it. */
export function holes(
  paths: readonly ExactPath[],
  params?: FillParams | null,
): Hole[] {
  const prep = prepare(paths, resolveParams(params?.modulate));
  const all: Array<{
    id: number;
    path: number;
    contour: number;
    hole: boolean;
    area: number;
    width: number;
    pts: Point[];
  }> = [];
  let id = 0;
  prep.paths.forEach((p, pi) => {
    p.contours.forEach((c, ci) => {
      const pts: Point[] = [];
      c.segs.forEach(s => {
        if (s.kind === 'M') {
          pts.push(s.end);
          return;
        }
        const n = s.kind === 'L' || s.kind === 'Z' ? 1 : 12;
        for (let i = 1; i <= n; i++) {
          pts.push(pointAt(s, i / n));
        }
      });
      let a = 0;
      let per = 0;
      for (let i = 0; i < pts.length; i++) {
        const q = pts[i];
        const r = pts[(i + 1) % pts.length];
        a += q[0] * r[1] - r[0] * q[1];
        per += Math.hypot(r[0] - q[0], r[1] - q[1]);
      }
      all.push({
        id: id++,
        path: pi,
        contour: ci,
        hole: c.hole,
        area: Math.abs(a / 2),
        width: per ? Math.abs(a) / per : 0,
        pts,
      });
    });
  });
  const list: Hole[] = [];
  all.forEach(h => {
    if (!h.hole) {
      return;
    }
    const inner = all
      .filter(o => o !== h && o.area < h.area && inside(o.pts[0], h.pts))
      .map(o => o.id);
    list.push({
      id: h.id,
      path: h.path,
      contour: h.contour,
      area: Math.round(h.area * 100) / 100,
      width: Math.round(h.width * 1000) / 1000,
      inner,
    });
  });
  return list;
}

/** The set's default rule: wide holes fill; thin slots (knockout lines) and small holes stay open. */
export function defaultFill(
  hs: readonly Hole[],
  params?: FillParams | null,
): number[] {
  const P = resolve(params);
  return hs
    .filter(h => h.width >= P.fillMinWidth && h.area >= P.fillMinArea)
    .map(h => h.id);
}

/**
 * Fills the chosen holes. A filled hole's contour is removed except for its
 * move, so relative moves after it still hold. A part inside a filled hole
 * becomes a knockout of the new solid (the path uses the even-odd rule).
 * Without `strategy.mask`, the default rule decides.
 */
export function fill(
  paths: readonly ExactPath[],
  strategy?: FillStrategy | null,
  params?: FillParams | null,
): ExactPath[] {
  const hs = holes(paths, params);
  const mask =
    strategy && strategy.mask !== undefined && strategy.mask !== null
      ? strategy.mask
      : null;
  const ids =
    mask === null
      ? defaultFill(hs, params)
      : hs
          .filter(h => Math.floor(mask / Math.pow(2, h.id)) % 2 === 1)
          .map(h => h.id);
  const drop = new Set<string>();
  hs.forEach(h => {
    if (ids.indexOf(h.id) >= 0) {
      drop.add(h.path + ':' + h.contour);
    }
  });
  const touched = new Set<number>();
  drop.forEach(k => {
    touched.add(Number(k.split(':')[0]));
  });
  return paths.map((p, pi) => {
    if (!touched.has(pi)) {
      return p;
    }
    let out = '';
    contoursOf(p.d).forEach((chunk, ci) => {
      if (!drop.has(pi + ':' + ci)) {
        out += chunk;
        return;
      }
      const m =
        /^([Mm])[\s,]*([+-]?(?:\d+\.?\d*|\.\d+))[\s,]*([+-]?(?:\d+\.?\d*|\.\d+))/.exec(
          chunk,
        );
      if (!m) {
        throw new Error('a filled hole does not start with a move: ' + chunk);
      }
      out += m[1] + m[2] + ' ' + m[3];
    });
    const r: ExactPath = {rule: 'evenodd', d: out};
    if (p.role) {
      r.role = p.role;
    }
    return r;
  });
}

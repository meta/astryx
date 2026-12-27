// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pathBlend.ts
 * @input Two open runs of path segments and a share from 0 to 1
 * @output Exports `blendPaths`: the run between them, as cubic curves
 * @position Internal to Lab; the roundness morph blends a drawn corner into
 *   its redrawn arc with it
 */

import {arcCenter, pointAt, type CubicSegment, type Segment} from './modulate';
import {along, distance, sub} from './strokeGraph';
import type {Point} from '../format/types';

const LENGTH_STEPS = 16;
/** Joints this close, as a share of the run, are one joint. */
const SAME_JOINT = 0.02;

const mix = (a: Point, b: Point, t: number): Point => along(a, sub(b, a), t);

function cubic(p0: Point, c1: Point, c2: Point, end: Point): CubicSegment {
  return {letter: 'C', kind: 'C', p0, c1, c2, end};
}

/** The same curve as cubics. An arc gets one for each quarter turn. */
function cubicsOf(s: Segment): CubicSegment[] {
  if (s.kind === 'C') {
    return [s];
  }
  if (s.kind === 'Q') {
    return [
      cubic(s.p0, mix(s.p0, s.c1, 2 / 3), mix(s.end, s.c1, 2 / 3), s.end),
    ];
  }
  const centre = s.kind === 'A' ? arcCenter(s.p0, s) : null;
  if (!centre) {
    return [
      cubic(s.p0, mix(s.p0, s.end, 1 / 3), mix(s.p0, s.end, 2 / 3), s.end),
    ];
  }
  const angle = (p: Point) => Math.atan2(p[1] - centre[1], p[0] - centre[0]);
  const direction = s.arc?.sweep ? 1 : -1;
  const full = 2 * Math.PI;
  const turn =
    (((angle(s.end) - angle(s.p0)) * direction + full) % full) * direction;
  const count = Math.max(1, Math.ceil(Math.abs(turn) / (Math.PI / 2) - 1e-6));
  const handle = (4 / 3) * Math.tan(turn / count / 4);
  const tangent = (p: Point): Point => {
    const [x, y] = sub(p, centre);
    return [-y, x];
  };
  return Array.from({length: count}, (_, i) => {
    const a = pointAt(s, i / count);
    const b = pointAt(s, (i + 1) / count);
    return cubic(
      a,
      along(a, tangent(a), handle),
      along(b, tangent(b), -handle),
      b,
    );
  });
}

function split(s: CubicSegment, t: number): [CubicSegment, CubicSegment] {
  const a = mix(s.p0, s.c1, t);
  const m = mix(s.c1, s.c2, t);
  const b = mix(s.c2, s.end, t);
  const am = mix(a, m, t);
  const mb = mix(m, b, t);
  const p = mix(am, mb, t);
  return [cubic(s.p0, a, am, p), cubic(p, mb, b, s.end)];
}

interface Run {
  segs: CubicSegment[];
  /** Length from the start of the run to each step of each segment. */
  lengths: number[][];
  total: number;
}

function measure(path: readonly Segment[]): Run {
  const segs = path.flatMap(cubicsOf);
  let total = 0;
  const lengths = segs.map(s => {
    let before = s.p0;
    const steps = [total];
    for (let i = 1; i <= LENGTH_STEPS; i++) {
      const p = pointAt(s, i / LENGTH_STEPS);
      total += distance(before, p);
      steps.push(total);
      before = p;
    }
    return steps;
  });
  return {segs, lengths, total};
}

/** The joints between the segments, as shares of the length. */
function jointsOf({lengths, total}: Run): number[] {
  return lengths.slice(1).map(steps => steps[0] / (total || 1));
}

/** Cuts a run at shares of its length, in order. */
function cutAt(run: Run, cuts: readonly number[]): CubicSegment[] {
  if (!run.total) {
    return [...cuts, 1].map(() => run.segs[0]);
  }
  return run.segs.flatMap((s, i) => {
    const steps = run.lengths[i];
    const pieces: CubicSegment[] = [];
    let rest = s;
    let from = 0;
    cuts.forEach(share => {
      const at = share * run.total;
      const k = steps.findIndex(length => length > at);
      if (k < 1) {
        return;
      }
      const t =
        (k - 1 + (at - steps[k - 1]) / (steps[k] - steps[k - 1])) /
        LENGTH_STEPS;
      const [piece, after] = split(rest, (t - from) / (1 - from));
      pieces.push(piece);
      rest = after;
      from = t;
    });
    return [...pieces, rest];
  });
}

/**
 * The run that is `share` of the way from one run to the other. Points at the
 * same share of the length belong together.
 */
export function blendPaths(
  from: readonly Segment[],
  to: readonly Segment[],
  share: number,
): Segment[] {
  const [a, b] = [measure(from), measure(to)];
  // Joints that nearly match are one joint: no piece is too short to have a direction.
  const missingInA = jointsOf(b);
  const missingInB = jointsOf(a).filter(t => {
    const match = missingInA.findIndex(u => Math.abs(t - u) < SAME_JOINT);
    if (match >= 0) {
      missingInA.splice(match, 1);
    }
    return match < 0;
  });
  const ends = cutAt(b, missingInB);
  return cutAt(a, missingInA).map((s, i) =>
    cubic(
      mix(s.p0, ends[i].p0, share),
      mix(s.c1, ends[i].c1, share),
      mix(s.c2, ends[i].c2, share),
      mix(s.end, ends[i].end, share),
    ),
  );
}

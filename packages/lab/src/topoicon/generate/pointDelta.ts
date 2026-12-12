// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointDelta.ts
 * @input Point-delta bytes and the predicted paths they were coded against
 * @output Exports `decode`, the exact path tokenizer and spelling helpers,
 *   and the prediction internals that the encoder shares
 * @position Internal to Lab; the runtime half of point deltas, used by the
 *   variant build. The encoder (pointDeltaEncode.ts) builds on it
 *
 * A drawn master stores as integer residuals against a predicted path (the
 * anchor after its morphs). Decoding gives the drawn master's commands,
 * letters and values. The comment after the imports gives the stream format.
 */

import {endTangent, parse, startTangent, type Segment} from './modulate';
import type {ExactPath, Point} from '../format/types';

// Stream, per variant (integers are LEB128 varints, signed = zigzag):
//   pathCount, then per path:
//   head = candidate x 2 + copy. The candidate is 0 (no prediction) or
//     1 + an index into the candidates (the predicted paths, then the extra
//     candidates). copy = 1: the path equals that candidate; nothing follows.
//   rule (0 nonzero, 1 evenodd), decimals (0..3: the master's grid), steps.
//   A letter edit script against the predicted letters: opCount, then per
//     op 0 n = copy n letters, 1 n letters = insert, 2 n = skip n letters.
//   Per segment except Z: header = match | mask << 2. match is 0 (next
//     predicted point), 1 (no match) or 2 (jump: a signed skip follows);
//     mask has one bit per number whose residual is not 0. Then those
//     residuals (signed, on the master's grid; arc flags 0/1).

export const COMMANDS = 'MmLlHhVvCcSsQqTtAaZz';
const ARITY: Readonly<Record<string, number>> = {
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

/** Path tokens with numbers as integers in 1/1000 SVG units. */
export type ExactToken = [string, number[]];

/** One segment of an exact path: the letter, its upper case, and absolute integer numbers. */
export interface ExactSegment {
  letter: string;
  U: string;
  abs: number[];
  /** The decoded numbers, written by the encoder for its outline check. */
  dec?: number[];
}

class Reader {
  private i = 0;
  constructor(private readonly b: Uint8Array) {}
  u(): number {
    let n = 0;
    let mul = 1;
    let x: number;
    do {
      x = this.b[this.i++];
      n += (x & 127) * mul;
      mul *= 128;
    } while (x & 128);
    return n;
  }
  s(): number {
    const z = this.u();
    return z % 2 ? -(z + 1) / 2 : z / 2;
  }
}

/**
 * Tokenizes path data with numbers as integers in 1/1000 units. Returns
 * null when that is not exact (an exponent, more than 3 decimals).
 */
export function exactTokens(
  d: string,
): {tokens: ExactToken[]; decimals: number} | null {
  const out: ExactToken[] = [];
  const n = d.length;
  const re = /^[+-]?(\d*)(?:\.(\d*))?/;
  let i = 0;
  let cmd: string | null = null;
  let maxDec = 0;
  while (i < n) {
    const ch = d[i];
    if (ch === ' ' || ch === ',' || ch === '\n' || ch === '\t' || ch === '\r') {
      i++;
      continue;
    }
    if (COMMANDS.indexOf(ch) >= 0) {
      cmd = ch;
      out.push([ch, []]);
      i++;
      continue;
    }
    if (cmd === null) {
      return null;
    }
    const nums = out[out.length - 1][1];
    if (
      (cmd === 'A' || cmd === 'a') &&
      (nums.length % 7 === 3 || nums.length % 7 === 4) &&
      (ch === '0' || ch === '1')
    ) {
      nums.push(ch === '1' ? 1000 : 0);
      i++;
      continue;
    }
    const m = re.exec(d.slice(i));
    if (!m || (!m[1] && !m[2])) {
      return null;
    }
    if (d[i + m[0].length] === 'e' || d[i + m[0].length] === 'E') {
      return null;
    }
    const frac = (m[2] || '').replace(/0+$/, '');
    if (frac.length > 3) {
      return null;
    }
    maxDec = Math.max(maxDec, frac.length);
    const v = parseInt((m[1] || '0') + (frac + '000').slice(0, 3), 10);
    nums.push(m[0][0] === '-' ? -v : v);
    i += m[0].length;
  }
  return {tokens: out, decimals: maxDec};
}

/** Turns exact tokens into segments with absolute numbers, or null when a count is wrong. */
export function segmentsOf(tokens: ExactToken[]): ExactSegment[] | null {
  const segs: ExactSegment[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  for (const [cmd, nums] of tokens) {
    const up = cmd.toUpperCase();
    if (up === 'Z') {
      segs.push({letter: cmd, U: 'Z', abs: []});
      cx = sx;
      cy = sy;
      continue;
    }
    const a = ARITY[up];
    if (nums.length % a) {
      return null;
    }
    for (let j = 0; j < nums.length; j += a) {
      let letter = cmd;
      if (up === 'M' && j > 0) {
        letter = cmd === 'm' ? 'l' : 'L';
      }
      const U = letter.toUpperCase();
      const rel = letter !== U;
      const v = nums.slice(j, j + a);
      let abs: number[];
      if (U === 'H') {
        abs = [v[0] + (rel ? cx : 0)];
      } else if (U === 'V') {
        abs = [v[0] + (rel ? cy : 0)];
      } else if (U === 'A') {
        abs = [
          v[0],
          v[1],
          v[2],
          v[3],
          v[4],
          v[5] + (rel ? cx : 0),
          v[6] + (rel ? cy : 0),
        ];
      } else {
        abs = v.map((x, k) => x + (rel ? (k % 2 ? cy : cx) : 0));
      }
      segs.push({letter, U, abs});
      if (U === 'H') {
        cx = abs[0];
      } else if (U === 'V') {
        cy = abs[0];
      } else {
        cx = abs[abs.length - 2];
        cy = abs[abs.length - 1];
      }
      if (U === 'M') {
        sx = cx;
        sy = cy;
      }
    }
  }
  return segs;
}

function fmt(v: number): string {
  const neg = v < 0;
  const a = Math.abs(v);
  const w = Math.floor(a / 1000);
  const f = ('000' + String(a % 1000)).slice(-3).replace(/0+$/, '');
  let s = f ? (w ? String(w) : '') + '.' + f : String(w);
  if (s === '') {
    s = '0';
  }
  return (neg && a ? '-' : '') + s;
}

/**
 * Writes segments in the canonical spelling: a letter is left out when it
 * repeats the previous segment's letter (an L after M and an l after m
 * too), the way SVG optimisers write path data. The encoder checks that a
 * master is spelled this way, so decoding gives the same tokens and values.
 */
export function pathText(segs: ExactSegment[]): string {
  let out = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let prev: string | null = null;
  segs.forEach(s => {
    const rel = s.letter !== s.U;
    if (s.U === 'Z') {
      out += s.letter;
      cx = sx;
      cy = sy;
      prev = s.letter;
      return;
    }
    let v: number[];
    if (s.U === 'H') {
      v = [s.abs[0] - (rel ? cx : 0)];
    } else if (s.U === 'V') {
      v = [s.abs[0] - (rel ? cy : 0)];
    } else if (s.U === 'A') {
      v = [
        s.abs[0],
        s.abs[1],
        s.abs[2],
        s.abs[3],
        s.abs[4],
        s.abs[5] - (rel ? cx : 0),
        s.abs[6] - (rel ? cy : 0),
      ];
    } else {
      v = s.abs.map((x, k) => x - (rel ? (k % 2 ? cy : cx) : 0));
    }
    const body = v
      .map((x, k) =>
        s.U === 'A' && (k === 3 || k === 4) ? (x ? '1' : '0') : fmt(x),
      )
      .join(' ');
    const implicit =
      prev !== null &&
      prev !== 'Z' &&
      prev !== 'z' &&
      (s.letter === prev
        ? s.U !== 'M'
        : (prev === 'M' && s.letter === 'L') ||
          (prev === 'm' && s.letter === 'l'));
    out += (implicit ? ' ' : s.letter) + body;
    prev = s.letter;
    if (s.U === 'H') {
      cx = s.abs[0];
    } else if (s.U === 'V') {
      cy = s.abs[0];
    } else {
      cx = s.abs[s.abs.length - 2];
      cy = s.abs[s.abs.length - 1];
    }
    if (s.U === 'M') {
      sx = cx;
      sy = cy;
    }
  });
  return out;
}

// ------------------------------------------------------ prediction

/** An on-curve point of the predicted path and the segment that ends there. */
export interface PredictedVertex {
  pt: Point;
  seg: Segment;
  contour: boolean;
}

/** The on-curve points of a predicted path. */
export function predictedVertices(d: string): PredictedVertex[] {
  const out: PredictedVertex[] = [];
  parse(d).forEach(s => {
    if (s.kind === 'Z') {
      return;
    }
    out.push({pt: s.end, seg: s, contour: s.kind === 'M'});
  });
  return out;
}

function rnd(x: number, grid: number): number {
  return Math.floor((x * 1000) / grid + 0.5) * grid;
}

function turnOf(a: Point, b: Point): number {
  return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
}

/**
 * The predicted absolute numbers (1/1000 u, on the grid) of one master
 * segment. prevPt is the decoded previous point; mv is the matched
 * predicted vertex or null; pvIdx and mvIdx are the predicted indices
 * matched to the previous and this master point.
 */
export function predictNumbers(
  U: string,
  prevPt: number[],
  mv: PredictedVertex | null,
  pvIdx: number,
  mvIdx: number,
  _verts: PredictedVertex[],
  grid: number,
): number[] {
  const end = mv ? [rnd(mv.pt[0], grid), rnd(mv.pt[1], grid)] : prevPt.slice();
  const single = mv && pvIdx >= 0 && mvIdx === pvIdx + 1 ? mv.seg : null;
  const p0: Point = [prevPt[0] / 1000, prevPt[1] / 1000];
  const p3: Point = [end[0] / 1000, end[1] / 1000];
  const lerp = (t: number): Point => [
    p0[0] + (p3[0] - p0[0]) * t,
    p0[1] + (p3[1] - p0[1]) * t,
  ];
  const cubicCtrls = (): [Point, Point] => {
    if (single && single.kind === 'C') {
      return [single.c1, single.c2];
    }
    if (single && single.kind === 'Q') {
      const q = single.c1;
      const a = single.p0;
      const b = single.end;
      return [
        [a[0] + (2 / 3) * (q[0] - a[0]), a[1] + (2 / 3) * (q[1] - a[1])],
        [b[0] + (2 / 3) * (q[0] - b[0]), b[1] + (2 / 3) * (q[1] - b[1])],
      ];
    }
    if (single && single.kind === 'A') {
      // An arc predicts a cubic through its end tangents.
      const t0 = startTangent(single);
      const t1 = endTangent(single);
      if (t0 && t1) {
        const turn = turnOf(t0, t1);
        const chord = Math.hypot(
          single.end[0] - single.p0[0],
          single.end[1] - single.p0[1],
        );
        const r =
          Math.abs(turn) > 1e-6
            ? chord / (2 * Math.sin(Math.abs(turn) / 2))
            : 0;
        const h = (4 / 3) * Math.tan(Math.abs(turn) / 4) * r;
        return [
          [single.p0[0] + t0[0] * h, single.p0[1] + t0[1] * h],
          [single.end[0] - t1[0] * h, single.end[1] - t1[1] * h],
        ];
      }
    }
    return [lerp(1 / 3), lerp(2 / 3)];
  };
  const g = (pt: Point): number[] => [rnd(pt[0], grid), rnd(pt[1], grid)];
  if (U === 'M' || U === 'L' || U === 'T') {
    return end;
  }
  if (U === 'H') {
    return [end[0]];
  }
  if (U === 'V') {
    return [end[1]];
  }
  if (U === 'C') {
    const c = cubicCtrls();
    return g(c[0]).concat(g(c[1]), end);
  }
  if (U === 'S') {
    const c2 = cubicCtrls();
    return g(c2[1]).concat(end);
  }
  if (U === 'Q') {
    const q = single && single.kind === 'Q' ? single.c1 : lerp(0.5);
    return g(q).concat(end);
  }
  if (U === 'A') {
    if (single && single.kind === 'A') {
      return [
        rnd(single.arc.rx, grid),
        rnd(single.arc.ry, grid),
        rnd(single.arc.rot, grid),
        single.arc.large * 1000,
        single.arc.sweep * 1000,
      ].concat(end);
    }
    let rx = 0;
    let sweep = 0;
    let large = 0;
    if (single) {
      const a0 = startTangent(single);
      const a1 = endTangent(single);
      if (a0 && a1) {
        const tr = turnOf(a0, a1);
        const ch = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
        rx = Math.abs(tr) > 1e-6 ? ch / (2 * Math.sin(Math.abs(tr) / 2)) : 0;
        sweep = tr > 0 ? 1 : 0;
        large = Math.abs(tr) > Math.PI ? 1 : 0;
      }
    }
    const r0 = rnd(rx, grid);
    return [r0, r0, 0, large * 1000, sweep * 1000].concat(end);
  }
  return [];
}

/** The end point of a segment, from its absolute numbers and the previous point. */
export function endPoint(U: string, abs: number[], prev: number[]): number[] {
  if (U === 'H') {
    return [abs[0], prev[1]];
  }
  if (U === 'V') {
    return [prev[0], abs[0]];
  }
  return [abs[abs.length - 2], abs[abs.length - 1]];
}

/** The letters of a predicted path, one per segment. */
export function predictedLetters(d: string): string[] {
  return parse(d).map(s => s.letter);
}

// Residual drift: neighbouring points of a drawn master usually differ from
// the prediction in the same direction. The endpoint is coded first, with
// the previous endpoint's residual added to its prediction. Then a control
// point next to the start uses the start's residual, and one next to the
// end uses the end's residual.
export const ORDER: Readonly<Record<string, readonly number[]>> = {
  M: [0, 1],
  L: [0, 1],
  T: [0, 1],
  H: [0],
  V: [0],
  C: [4, 5, 0, 1, 2, 3],
  S: [2, 3, 0, 1],
  Q: [2, 3, 0, 1],
  A: [5, 6, 0, 1, 2, 3, 4],
};

const END_AT: Readonly<Record<string, number>> = {
  M: 0,
  L: 0,
  T: 0,
  C: 4,
  S: 2,
  Q: 2,
};

/** The drift added to the prediction of number q of a segment. */
export function driftFor(
  U: string,
  q: number,
  d0: number[],
  d1: number[],
): number {
  if (U === 'H') {
    return d0[0];
  }
  if (U === 'V') {
    return d0[1];
  }
  if (U === 'A') {
    return q === 5 ? d0[0] : q === 6 ? d0[1] : 0;
  }
  if (q >= END_AT[U]) {
    return d0[q % 2];
  }
  if (U === 'C' && q < 2) {
    return d0[q % 2];
  }
  if (U === 'Q') {
    return Math.round((d0[q % 2] + d1[q % 2]) / 2);
  }
  return d1[q % 2];
}

/** The endpoint residual of a segment, carried to the next one. */
export function endDrift(
  U: string,
  abs: number[],
  raw: number[],
  d0: number[],
): number[] {
  if (U === 'H') {
    return [abs[0] - raw[0], d0[1]];
  }
  if (U === 'V') {
    return [d0[0], abs[0] - raw[0]];
  }
  const n = abs.length;
  return [abs[n - 2] - raw[n - 2], abs[n - 1] - raw[n - 1]];
}

function copyText(d: string): string {
  const ex = exactTokens(d);
  const segs = ex ? segmentsOf(ex.tokens) : null;
  if (!segs) {
    throw new Error('a copied candidate path is not exact');
  }
  return pathText(segs);
}

// ------------------------------------------------------------ decode

/**
 * Decodes point-delta bytes against the predicted paths, then the extra
 * candidates (in the order the encoder saw them). Returns the drawn master.
 */
export function decode(
  bytes: Uint8Array,
  predictedPaths: readonly ExactPath[],
  extraCandidates?: readonly ExactPath[],
): ExactPath[] {
  const cands = predictedPaths.concat(extraCandidates ?? []);
  const r = new Reader(bytes);
  const out: ExactPath[] = [];
  const n = r.u();
  for (let p = 0; p < n; p++) {
    const head = r.u();
    const ci = head >> 1;
    if (head & 1) {
      out.push({rule: cands[ci - 1].rule, d: copyText(cands[ci - 1].d)});
      continue;
    }
    const rule = r.u() ? 'evenodd' : 'nonzero';
    const decimals = r.u();
    const grid = Math.pow(10, 3 - decimals);
    const step = 2 * r.u() + 1;
    const pd = ci ? cands[ci - 1].d : '';
    const pred = pd ? predictedVertices(pd) : [];
    const plet = pd ? predictedLetters(pd) : [];
    const letters: string[] = [];
    let y = 0;
    const nops = r.u();
    for (let o = 0; o < nops; o++) {
      const type = r.u();
      if (type === 1) {
        const c = r.u();
        for (let t0 = 0; t0 < c; t0++) {
          letters.push(COMMANDS[r.u()]);
        }
      } else {
        const cnt = r.u();
        if (type === 0) {
          for (let t1 = 0; t1 < cnt; t1++) {
            letters.push(plet[y++]);
          }
        } else {
          y += cnt;
        }
      }
    }
    const segs: ExactSegment[] = [];
    let prev = [0, 0];
    let start = [0, 0];
    let last = -1;
    let prevMatch = -1;
    let drift = [0, 0];
    for (const letter of letters) {
      const U = letter.toUpperCase();
      if (U === 'Z') {
        segs.push({letter, U: 'Z', abs: []});
        prev = start.slice();
        continue;
      }
      const h = r.u();
      const code = h & 3;
      const mask = h >> 2;
      let j: number;
      if (code === 1) {
        j = -1;
      } else if (code === 0) {
        j = last + 1;
      } else {
        j = last + 1 + r.s();
      }
      const raw = predictNumbers(
        U,
        prev,
        j >= 0 ? pred[j] : null,
        prevMatch,
        j,
        pred,
        grid,
      );
      const d0 = j >= 0 ? drift : [0, 0];
      const abs = raw.slice();
      const order = ORDER[U];
      let d1 = [0, 0];
      for (let oi = 0; oi < order.length; oi++) {
        const q = order[oi];
        const isFlag = U === 'A' && (q === 3 || q === 4);
        if (oi === (U === 'A' ? 2 : U === 'H' || U === 'V' ? 1 : 2) && j >= 0) {
          d1 = endDrift(U, abs, raw, d0);
        }
        const res = mask & (1 << q) ? r.s() : 0;
        abs[q] =
          raw[q] +
          (isFlag ? res * 1000 : res * grid * step + driftFor(U, q, d0, d1));
      }
      if (j >= 0) {
        drift = endDrift(U, abs, raw, d0);
      }
      segs.push({letter, U, abs});
      prev = endPoint(U, abs, prev);
      if (U === 'M') {
        start = prev.slice();
      }
      if (j >= 0) {
        last = j;
      }
      prevMatch = j;
    }
    out.push({rule, d: pathText(segs)});
  }
  return out;
}

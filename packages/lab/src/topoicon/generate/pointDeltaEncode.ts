// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointDeltaEncode.ts
 * @input A drawn master's exact paths and the predicted paths to code against
 * @output Exports `encode`, `encodeReport`, `fullBytes`, `fullEncode`, the
 *   tolerance parameter, and re-exports the decoder and exact-path helpers
 * @position Internal to Lab; the build-time half of point deltas
 *
 * A residual smaller than the tolerance is left out, so the decoded master
 * stays within the tolerance of the drawing. A path whose outline would move
 * further (an arc near a half circle) is coded with smaller steps, down to exact.
 */

import {
  COMMANDS,
  ORDER,
  driftFor,
  endDrift,
  endPoint,
  exactTokens,
  pathText,
  predictNumbers,
  predictedLetters,
  predictedVertices,
  segmentsOf,
  type ExactSegment,
  type ExactToken,
} from './pointDelta';
import type {ParamSpec} from './modulate';
import type {ExactPath, Point} from '../format/types';

export {decode, exactTokens, pathText, segmentsOf} from './pointDelta';

/** Matching cost of a point left unmatched, in SVG units. */
const GAP_U = 0.75;

/** The encoder's declared parameters (set level; a glyph or build may override). */
export const PARAMS = {
  deltaTolerance: {
    type: 'number',
    default: 0.02,
    min: 0,
    max: 0.1,
    doc: 'Largest distance a stored point delta may move the outline from the drawing, in SVG units (0.02 = 1/50 px at 24 px). 0 = exact.',
  },
} as const satisfies Record<string, ParamSpec>;

function toleranceOf(t: number | null | undefined): number {
  const v = t === undefined || t === null ? PARAMS.deltaTolerance.default : t;
  if (typeof v !== 'number' || !isFinite(v)) {
    throw new TypeError('deltaTolerance must be a finite number');
  }
  return Math.min(
    PARAMS.deltaTolerance.max,
    Math.max(PARAMS.deltaTolerance.min, v),
  );
}

class Writer {
  b: number[] = [];
  u(n: number): void {
    if (n < 0 || !Number.isSafeInteger(n)) {
      throw new Error('uvarint out of range: ' + n);
    }
    let x = n;
    while (x >= 128) {
      this.b.push((x % 128) | 128);
      x = Math.floor(x / 128);
    }
    this.b.push(x);
  }
  s(n: number): void {
    this.u(n >= 0 ? 2 * n : -2 * n - 1);
  }
}

function sameTokens(a: ExactToken[], b: ExactToken[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i][0] !== b[i][0] || a[i][1].length !== b[i][1].length) {
      return false;
    }
    for (let j = 0; j < a[i][1].length; j++) {
      if (a[i][1][j] !== b[i][1][j]) {
        return false;
      }
    }
  }
  return true;
}

function masterVertexPoints(segs: ExactSegment[]): Point[] {
  const pts: Point[] = [];
  let cx = 0;
  let cy = 0;
  segs.forEach(s => {
    if (s.U === 'Z') {
      return;
    }
    if (s.U === 'H') {
      cx = s.abs[0];
    } else if (s.U === 'V') {
      cy = s.abs[0];
    } else {
      cx = s.abs[s.abs.length - 2];
      cy = s.abs[s.abs.length - 1];
    }
    pts.push([cx / 1000, cy / 1000]);
  });
  return pts;
}

/** Monotone matching of master points a[] to predicted points b[] (dynamic programming, gaps allowed). */
function match(a: Point[], b: Point[]): number[] {
  const n = a.length;
  const m = b.length;
  const INF = 1e18;
  const W = m + 1;
  const cost = new Float64Array((n + 1) * W);
  const from = new Int8Array((n + 1) * W);
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      if (!i && !j) {
        continue;
      }
      let best = INF;
      let f = 0;
      if (i && j) {
        const c =
          cost[(i - 1) * W + j - 1] +
          Math.hypot(a[i - 1][0] - b[j - 1][0], a[i - 1][1] - b[j - 1][1]);
        if (c < best) {
          best = c;
          f = 1;
        }
      }
      if (i) {
        const c2 = cost[(i - 1) * W + j] + GAP_U;
        if (c2 < best) {
          best = c2;
          f = 2;
        }
      }
      if (j) {
        const c3 = cost[i * W + j - 1] + GAP_U;
        if (c3 < best) {
          best = c3;
          f = 3;
        }
      }
      cost[i * W + j] = best;
      from[i * W + j] = f;
    }
  }
  const out: number[] = new Array<number>(n).fill(-1);
  for (let x = n, y = m; x || y;) {
    const g = from[x * W + y];
    if (g === 1) {
      out[x - 1] = y - 1;
      x--;
      y--;
    } else if (g === 2) {
      x--;
    } else {
      y--;
    }
  }
  return out;
}

/** `[0, n]` copy n letters, `[1, letters]` insert, `[2, n]` skip n predicted letters. */
type LetterOp = [0 | 2, number] | [1, string[]];

/** The master's letters as copies of the predicted letters plus insertions (LCS alignment). */
function letterOps(a: string[], b: string[]): LetterOp[] {
  const n = a.length;
  const m = b.length;
  const W = m + 1;
  const L = new Int32Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i * W + j] =
        a[i] === b[j]
          ? L[(i + 1) * W + j + 1] + 1
          : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    }
  }
  const ops: LetterOp[] = [];
  const pushCount = (type: 0 | 2): void => {
    const top = ops[ops.length - 1];
    if (top && top[0] !== 1 && top[0] === type) {
      top[1]++;
    } else {
      ops.push([type, 1]);
    }
  };
  const pushLetter = (letter: string): void => {
    const top = ops[ops.length - 1];
    if (top && top[0] === 1) {
      top[1].push(letter);
    } else {
      ops.push([1, [letter]]);
    }
  };
  let x = 0;
  let y = 0;
  while (x < n) {
    if (y < m && a[x] === b[y]) {
      pushCount(0);
      x++;
      y++;
    } else if (y < m && L[x * W + y + 1] >= L[(x + 1) * W + y]) {
      pushCount(2);
      y++;
    } else {
      pushLetter(a[x]);
      x++;
    }
  }
  return ops;
}

// Geometry of a segment at fixed parameters (1/1000 u), for the near-exact
// check: the distance between points at the same t on the drawn and the
// decoded segment bounds how far the decoded outline is from the drawing.
const GEO_T = 16;

type PointFn = (t: number) => number[];

function arcAt(x1: number, y1: number, a: number[]): PointFn {
  let rx = Math.abs(a[0]);
  let ry = Math.abs(a[1]);
  const phi = ((a[2] / 1000) * Math.PI) / 180;
  const fa = a[3] ? 1 : 0;
  const fs = a[4] ? 1 : 0;
  const x2 = a[5];
  const y2 = a[6];
  if (!rx || !ry) {
    return t => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  }
  const c = Math.cos(phi);
  const sn = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = c * dx + sn * dy;
  const yp = -sn * dx + c * dy;
  const L = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (L > 1) {
    rx *= Math.sqrt(L);
    ry *= Math.sqrt(L);
  }
  const num = Math.max(
    0,
    rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp,
  );
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  let k = den ? Math.sqrt(num / den) : 0;
  if (fa === fs) {
    k = -k;
  }
  const cxp = (k * rx * yp) / ry;
  const cyp = (-k * ry * xp) / rx;
  const cx = c * cxp - sn * cyp + (x1 + x2) / 2;
  const cy = sn * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number): number =>
    Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = ang(
    (xp - cxp) / rx,
    (yp - cyp) / ry,
    (-xp - cxp) / rx,
    (-yp - cyp) / ry,
  );
  if (!fs && dt > 0) {
    dt -= 2 * Math.PI;
  } else if (fs && dt < 0) {
    dt += 2 * Math.PI;
  }
  return t => {
    const th = t1 + dt * t;
    const ex = rx * Math.cos(th);
    const ey = ry * Math.sin(th);
    return [c * ex - sn * ey + cx, sn * ex + c * ey + cy];
  };
}

function bez(P: number[][]): PointFn {
  return t => {
    const u = 1 - t;
    return [
      u * u * u * P[0][0] +
        3 * u * u * t * P[1][0] +
        3 * u * t * t * P[2][0] +
        t * t * t * P[3][0],
      u * u * u * P[0][1] +
        3 * u * u * t * P[1][1] +
        3 * u * t * t * P[2][1] +
        t * t * t * P[3][1],
    ];
  };
}

interface GeoState {
  cur: number[];
  start: number[];
  c2: number[] | null;
  q: number[] | null;
}

/** Returns the point function of one segment and advances the state. */
function segGeo(U: string, n: number[], st: GeoState): PointFn {
  const cur = st.cur;
  let f: PointFn;
  let end: number[];
  let c2: number[] | null = null;
  let q: number[] | null = null;
  if (U === 'M') {
    const e = [n[0], n[1]];
    end = e;
    st.start = e;
    f = () => e;
  } else if (U === 'L' || U === 'H' || U === 'V' || U === 'Z') {
    const e =
      U === 'L'
        ? [n[0], n[1]]
        : U === 'H'
          ? [n[0], cur[1]]
          : U === 'V'
            ? [cur[0], n[0]]
            : st.start;
    end = e;
    f = t => [cur[0] + (e[0] - cur[0]) * t, cur[1] + (e[1] - cur[1]) * t];
  } else if (U === 'C' || U === 'S') {
    const p1 =
      U === 'C'
        ? [n[0], n[1]]
        : st.c2
          ? [2 * cur[0] - st.c2[0], 2 * cur[1] - st.c2[1]]
          : cur;
    c2 = U === 'C' ? [n[2], n[3]] : [n[0], n[1]];
    end = U === 'C' ? [n[4], n[5]] : [n[2], n[3]];
    f = bez([cur, p1, c2, end]);
  } else if (U === 'Q' || U === 'T') {
    const qq =
      U === 'Q'
        ? [n[0], n[1]]
        : st.q
          ? [2 * cur[0] - st.q[0], 2 * cur[1] - st.q[1]]
          : cur;
    q = qq;
    end = U === 'Q' ? [n[2], n[3]] : [n[0], n[1]];
    f = bez([
      cur,
      [
        cur[0] + (2 / 3) * (qq[0] - cur[0]),
        cur[1] + (2 / 3) * (qq[1] - cur[1]),
      ],
      [
        end[0] + (2 / 3) * (qq[0] - end[0]),
        end[1] + (2 / 3) * (qq[1] - end[1]),
      ],
      end,
    ]);
  } else {
    end = [n[5], n[6]];
    f = arcAt(cur[0], cur[1], n);
  }
  st.cur = end;
  st.c2 = c2;
  st.q = q;
  return f;
}

/** The largest distance (1/1000 u) between the drawn and the decoded outline of a path. */
function geoError(segs: ExactSegment[]): number {
  const a: GeoState = {cur: [0, 0], start: [0, 0], c2: null, q: null};
  const b: GeoState = {cur: [0, 0], start: [0, 0], c2: null, q: null};
  let worst = 0;
  for (const s of segs) {
    const fa = segGeo(s.U, s.abs, a);
    const fb = segGeo(s.U, s.dec ?? s.abs, b);
    for (let k = 0; k <= GEO_T; k++) {
      const pa = fa(k / GEO_T);
      const pb = fb(k / GEO_T);
      worst = Math.max(worst, Math.hypot(pa[0] - pb[0], pa[1] - pb[1]));
    }
  }
  return worst;
}

/** Whole steps of the drawing's own grid that fit inside the tolerance. */
function stepsFor(mp: ExactPath, toleranceU: number): number {
  const ex = exactTokens(mp.d);
  return ex
    ? Math.floor(
        ((toleranceU || 0) * 1000) / Math.pow(10, 3 - ex.decimals) + 1e-9,
      )
    : 0;
}

/**
 * Codes one master path against one predicted path ('' for none).
 * Residuals are coded in units of (2 x steps + 1) grid steps. Returns
 * 'outline' when the decoded outline leaves the tolerance.
 */
function encodePath(
  w: Writer,
  mp: ExactPath,
  pd: string,
  toleranceU: number,
  err: {max: number} | null,
  steps?: number,
): true | 'outline' | null {
  const ex = exactTokens(mp.d);
  if (!ex) {
    return null;
  }
  const tol = steps === undefined ? stepsFor(mp, toleranceU) : steps;
  const step = 2 * tol + 1;
  const segs = segmentsOf(ex.tokens);
  if (!segs) {
    return null;
  }
  const canon = exactTokens(pathText(segs));
  if (!canon || !sameTokens(canon.tokens, ex.tokens)) {
    // A spelling the decoder cannot rebuild.
    return null;
  }
  const grid = Math.pow(10, 3 - ex.decimals);
  const pred = pd ? predictedVertices(pd) : [];
  const mt = match(
    masterVertexPoints(segs),
    pred.map(v => v.pt),
  );
  w.u(mp.rule === 'evenodd' ? 1 : 0);
  w.u(ex.decimals);
  w.u((step - 1) >> 1);
  const ops = letterOps(
    segs.map(s => s.letter),
    pd ? predictedLetters(pd) : [],
  );
  w.u(ops.length);
  ops.forEach(op => {
    w.u(op[0]);
    if (op[0] === 1) {
      w.u(op[1].length);
      op[1].forEach(l => {
        w.u(COMMANDS.indexOf(l));
      });
    } else {
      w.u(op[1]);
    }
  });
  let prev = [0, 0];
  let start = [0, 0];
  let k = 0;
  let last = -1;
  let prevMatch = -1;
  let drift = [0, 0];
  for (const s of segs) {
    if (s.U === 'Z') {
      prev = start.slice();
      continue;
    }
    const j = mt[k];
    const code = j < 0 ? 1 : j === last + 1 ? 0 : 2;
    const raw = predictNumbers(
      s.U,
      prev,
      j >= 0 ? pred[j] : null,
      prevMatch,
      j,
      pred,
      grid,
    );
    const d0 = j >= 0 ? drift : [0, 0];
    let d1 = [0, 0];
    const res: number[] = [];
    let mask = 0;
    const order = ORDER[s.U];
    const dec = raw.slice();
    for (let oi = 0; oi < order.length; oi++) {
      const q = order[oi];
      const isFlag = s.U === 'A' && (q === 3 || q === 4);
      if (oi === 2 && j >= 0 && s.U !== 'H' && s.U !== 'V') {
        d1 = endDrift(s.U, dec, raw, d0);
      }
      const base = raw[q] + (isFlag ? 0 : driftFor(s.U, q, d0, d1));
      const r = s.abs[q] - base;
      if (!isFlag && r % grid !== 0) {
        return null;
      }
      const v = isFlag ? r / 1000 : Math.round(r / grid / step);
      dec[q] = base + (isFlag ? v * 1000 : v * grid * step);
      if (!isFlag && err) {
        err.max = Math.max(err.max, Math.abs(s.abs[q] - dec[q]));
      }
      if (v) {
        mask |= 1 << q;
        res.push(v);
      }
    }
    w.u(code | (mask << 2));
    if (code === 2) {
      w.s(j - (last + 1));
    }
    res.forEach(v => {
      w.s(v);
    });
    if (j >= 0) {
      drift = endDrift(s.U, dec, raw, d0);
    }
    s.dec = dec;
    prev = endPoint(s.U, dec, prev);
    if (s.U === 'M') {
      start = prev.slice();
    }
    if (j >= 0) {
      last = j;
    }
    prevMatch = j;
    k++;
  }
  if (tol) {
    // Near-exact means the OUTLINE stays within the tolerance, not only each
    // number: an arc moves its centre further than its radius or ends move.
    const geo = geoError(segs);
    if (geo > (toleranceU || 0) * 1000 + 1e-6) {
      return 'outline';
    }
    if (err) {
      err.max = Math.max(err.max, geo);
    }
  }
  return true;
}

function values(d: string): string | null {
  const ex = exactTokens(d);
  const segs = ex ? segmentsOf(ex.tokens) : null;
  return segs
    ? JSON.stringify(segs.map(s => s.letter + s.abs.join(',')))
    : null;
}

function sameValues(mp: ExactPath, cand: ExactPath): boolean {
  const v = values(mp.d);
  return v !== null && mp.rule === cand.rule && v === values(cand.d);
}

/** The bytes of a point delta, its largest outline error and the tolerance used. */
export interface EncodeReport {
  bytes: Uint8Array;
  maxErrorU: number;
  toleranceU: number;
}

/**
 * Codes the master against the predicted paths, then the extra candidates
 * (by default the unmodulated anchor paths, so a part that does not change
 * with weight costs nothing). Returns null when the master cannot be stored
 * this way; the caller then ships the drawn path.
 */
export function encodeReport(
  masterPaths: readonly ExactPath[],
  predictedPaths: readonly ExactPath[],
  extraCandidates?: readonly ExactPath[],
  toleranceU?: number | null,
): EncodeReport | null {
  const tolU = toleranceOf(toleranceU);
  const cands = predictedPaths.concat(extraCandidates ?? []);
  const w = new Writer();
  let maxErr = 0;
  w.u(masterPaths.length);
  for (const mp of masterPaths) {
    let best: number[] | null = null;
    let bestIdx = 0;
    let bestErr = 0;
    for (let c = -1; c < cands.length; c++) {
      let t = new Writer();
      let err = {max: 0};
      const pdText = c < 0 ? '' : cands[c].d;
      let steps = stepsFor(mp, tolU);
      let ok = encodePath(t, mp, pdText, tolU, err, steps);
      while (ok === 'outline' && steps > 0) {
        steps--;
        t = new Writer();
        err = {max: 0};
        ok = encodePath(t, mp, pdText, tolU, err, steps);
      }
      if (!ok || ok === 'outline') {
        return null;
      }
      if (!best || t.b.length < best.length) {
        best = t.b;
        bestIdx = c + 1;
        bestErr = err.max;
      }
    }
    const copy = bestIdx > 0 && sameValues(mp, cands[bestIdx - 1]);
    w.u(bestIdx * 2 + (copy ? 1 : 0));
    if (!copy && best) {
      for (const byte of best) {
        w.b.push(byte);
      }
      maxErr = Math.max(maxErr, bestErr);
    }
  }
  return {
    bytes: Uint8Array.from(w.b),
    maxErrorU: maxErr / 1000,
    toleranceU: tolU,
  };
}

/** `encodeReport(...).bytes`, or null when the master cannot be stored as a point delta. */
export function encode(
  masterPaths: readonly ExactPath[],
  predictedPaths: readonly ExactPath[],
  extraCandidates?: readonly ExactPath[],
  toleranceU?: number | null,
): Uint8Array | null {
  const r = encodeReport(
    masterPaths,
    predictedPaths,
    extraCandidates,
    toleranceU,
  );
  return r ? r.bytes : null;
}

/** The byte count of the master stored in full by the exact path codec. A delta must be smaller. */
export function fullBytes(masterPaths: readonly ExactPath[]): number {
  return fullEncode(masterPaths).length;
}

/** The master stored in full by the exact path codec. */
export function fullEncode(masterPaths: readonly ExactPath[]): Uint8Array {
  const w = new Writer();
  masterPaths.forEach(mp => {
    const ex = exactTokens(mp.d);
    if (!ex) {
      w.u(0);
      for (let i = 0; i < mp.d.length + 1; i++) {
        w.b.push(0);
      }
      return;
    }
    w.u(ex.tokens.length + 1);
    ex.tokens.forEach(([cmd, nums]) => {
      w.u(COMMANDS.indexOf(cmd));
      w.u(nums.length);
      nums.forEach(v => {
        // Mantissa x 8 + decimals, as the exact path codec stores it.
        let dec = 3;
        let m = v;
        while (dec > 0 && m % 10 === 0) {
          m /= 10;
          dec--;
        }
        w.s(m * 8 + dec);
      });
    });
  });
  return Uint8Array.from(w.b);
}

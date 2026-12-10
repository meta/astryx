// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file emit.test.ts
 * @input Random loops and the Lucide test model
 * @output Checks that loopsToD is byte-identical to a plain reference emitter
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {loopArea, loopsToD, offsetMaster} from './renderer';
import {lucideModel} from '../__tests__/harness';
import type {Loop, Point} from '../format/types';

// The reference: string building per number, with a regex trim.
function hundredths(n: number): number {
  const r = Math.round(n * 100);
  return r === 0 ? 0 : r;
}
function num(h: number, prev: string | null): string {
  const neg = h < 0;
  const a = Math.abs(h);
  const whole = Math.floor(a / 100);
  const frac = a % 100;
  let t = whole ? String(whole) : '';
  if (frac) {
    t += '.' + (frac < 10 ? '0' + frac : String(frac)).replace(/0$/, '');
  }
  if (!t) {
    t = '0';
  }
  if (neg) {
    return '-' + t;
  }
  if (prev === null) {
    return t;
  }
  if (t.charAt(0) === '.' && prev.indexOf('.') >= 0) {
    return t;
  }
  return ' ' + t;
}
function pair(x: number, y: number, state: {last: string | null}): string {
  const sx = num(x, state.last);
  const sy = num(y, sx);
  state.last = sy;
  return sx + sy;
}
function referenceD(loops: Loop[]): string {
  const parts: string[] = [];
  for (const pts of loops) {
    if (!pts || pts.length < 3) {
      continue;
    }
    if (loopArea(pts) < 1e-6) {
      continue;
    }
    const q: Point[] = [];
    for (const pt of pts) {
      const p: Point = [hundredths(pt[0]), hundredths(pt[1])];
      const prev = q[q.length - 1];
      if (prev && prev[0] === p[0] && prev[1] === p[1]) {
        continue;
      }
      q.push(p);
    }
    if (
      q.length > 1 &&
      q[0][0] === q[q.length - 1][0] &&
      q[0][1] === q[q.length - 1][1]
    ) {
      q.pop();
    }
    if (q.length < 3) {
      continue;
    }
    const state: {last: string | null} = {last: null};
    let d = 'M' + pair(q[0][0], q[0][1], state);
    state.last = null;
    d += 'l';
    for (let m = 1; m < q.length; m++) {
      d += pair(q[m][0] - q[m - 1][0], q[m][1] - q[m - 1][1], state);
    }
    parts.push(d + 'z');
  }
  return parts.join('');
}

describe('loopsToD', () => {
  it('matches the reference on random loops', () => {
    let seed = 3;
    const rnd = () =>
      (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 3000; t++) {
      const loops: Loop[] = [];
      for (let l = 0; l < 1 + Math.floor(rnd() * 3); l++) {
        const n = 1 + Math.floor(rnd() * 40);
        const loop: Loop = [];
        // Coarse grids make repeats, closing duplicates and zero runs likely.
        const step = [1, 0.5, 0.01, 0.003, 0.25][t % 5];
        for (let i = 0; i < n; i++) {
          loop.push([
            Math.round((rnd() * 30 - 3) / step) * step,
            Math.round((rnd() * 30 - 3) / step) * step,
          ]);
        }
        if (rnd() < 0.3) {
          loop.push([loop[0][0], loop[0][1]]);
        }
        loops.push(loop);
      }
      expect(loopsToD(loops), JSON.stringify(loops)).toBe(referenceD(loops));
    }
  });

  it('matches the reference on Lucide loops, as drawn and offset', () => {
    const m = lucideModel();
    let checked = 0;
    for (const n of Object.keys(m.icons)) {
      for (const v of Object.values(m.icons[n].variants)) {
        if (!v || !('surfaces' in v) || !v.surfaces.length) {
          continue;
        }
        for (const delta of [0, 0.25, -0.3]) {
          const master = delta ? offsetMaster(v, delta).master : v;
          if (!master) {
            continue;
          }
          const loops: Loop[] = [];
          for (const s of master.surfaces) {
            loops.push(s.outer, ...s.holes);
          }
          expect(loopsToD(loops), n).toBe(referenceD(loops));
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(400);
  });
});

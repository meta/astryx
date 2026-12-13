// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file filledWeight.test.ts
 * @input A synthetic filled slab and the Lucide test model
 * @output Checks the weight rule of filled glyphs: knockouts are the strokes
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {
  FILLED_RULE,
  type RenderMaster,
  holeRole,
  offsetMaster,
  renderIcon,
  signedArea,
} from './renderer';
import {V3, fixtureBytes} from '../__tests__/harness';
import type {Loop} from '../format/types';

const rect = (x0: number, y0: number, x1: number, y1: number): Loop => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const holeRect = (x0: number, y0: number, x1: number, y1: number): Loop => [
  [x0, y0],
  [x0, y1],
  [x1, y1],
  [x1, y0],
];
const loopArea = (l: Loop) => Math.abs(signedArea(l));
// A filled slab with a thin knockout bar, a dot knockout and a large counter.
const slab: RenderMaster = {
  surfaces: [
    {
      outer: rect(2, 2, 22, 22),
      holes: [
        holeRect(5, 5, 19, 7),
        holeRect(5, 10, 7, 12),
        holeRect(10, 10, 19, 19),
      ],
    },
  ],
  critical: null,
};

function offset(delta: number, filled: boolean) {
  const res = offsetMaster(slab, delta, true, filled ? FILLED_RULE : undefined);
  if (!res.master) {
    throw new Error(res.reason);
  }
  return res.master.surfaces[0];
}

describe('filled weight', () => {
  it('gives the holes of a filled glyph a role: knockout bar, dot knockout, counter', () => {
    const [bar, dot, counter] = slab.surfaces[0].holes;
    expect(holeRole(bar, FILLED_RULE)).toBe('knockout');
    expect(holeRole(dot, FILLED_RULE)).toBe('dot');
    expect(holeRole(counter, FILLED_RULE)).toBe('counter');
    // A hole with a part inside it is a knockout ring.
    expect(holeRole(counter, FILLED_RULE, [[14, 14]])).toBe('knockout');
  });

  it('widens knockouts, keeps dot knockouts and grows the silhouette at a heavier weight', () => {
    const heavy = offset(0.25, true);
    const base = slab.surfaces[0];
    expect(loopArea(heavy.outer), 'silhouette grows').toBeGreaterThan(
      loopArea(base.outer),
    );
    expect(loopArea(heavy.holes[0]), 'knockout bar widens').toBeGreaterThan(
      loopArea(base.holes[0]),
    );
    expect(
      Math.abs(loopArea(heavy.holes[1]) - loopArea(base.holes[1])),
      'dot knockout keeps its size',
    ).toBeLessThan(1e-9);
    expect(
      loopArea(heavy.holes[2]),
      'counter follows the silhouette',
    ).toBeLessThan(loopArea(base.holes[2]));
    const light = offset(-0.25, true);
    expect(
      loopArea(light.holes[0]),
      'a lighter weight narrows the knockout',
    ).toBeLessThan(loopArea(base.holes[0]));
  });

  it('keeps the plain offset for outline masters (no filled rule)', () => {
    expect(loopArea(offset(0.25, false).holes[0])).toBeLessThan(
      loopArea(slab.surfaces[0].holes[0]),
    );
  });

  it('makes no feature disappear across weights at 24px (every test variant)', () => {
    const M = V3.decodeModel(V3.parse(fixtureBytes('lucide-tests.bin')), {
      lazy: true,
    });
    let n = 0;
    for (const name of Object.keys(M.icons)) {
      for (const v of Object.keys(M.icons[name].variants)) {
        const m = M.icons[name].variants[v];
        if (!('surfaces' in m)) {
          continue;
        }
        const holes = m.surfaces.reduce((a, s) => a + s.holes.length, 0);
        for (const weight of [-0.25, 0.5]) {
          const r = renderIcon({
            icon: M.icons[name],
            variant: v,
            weight,
            size: 24,
          });
          n++;
          expect(r.surfaces, `${name} ${v} ${weight}: a part vanished`).toBe(
            m.surfaces.length,
          );
          expect(r.holes, `${name} ${v} ${weight}: a hole closed`).toBe(holes);
        }
      }
    }
    expect(n).toBeGreaterThan(250);
  });
});

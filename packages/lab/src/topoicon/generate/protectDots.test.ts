// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file protectDots.test.ts
 * @input A synthetic calendar-like master
 * @output Checks that weight changes keep detail dots the same size
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {
  type RenderMaster,
  isDot,
  loopArea,
  offsetMaster,
  renderIcon,
} from './renderer';
import type {Loop} from '../format/types';

function circle(cx: number, cy: number, r: number, n = 32): Loop {
  const pts: Loop = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    pts.push([cx + r * Math.cos(a), cy - r * Math.sin(a)]);
  }
  return pts;
}
function rect(x0: number, y0: number, x1: number, y1: number): Loop {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}
// A frame (ring) with three day dots inside, like a calendar.
const master: RenderMaster = {
  critical: {
    delta_max_u: 0.9,
    delta_vis_u: 0.5,
    delta_predicted_u: 0,
    delta_binding: null,
    deaths: [],
  },
  surfaces: [
    {outer: rect(2, 2, 22, 22), holes: [rect(4, 4, 20, 20).reverse()]},
    {outer: circle(8, 12, 0.9), holes: []},
    {outer: circle(12, 12, 0.9), holes: []},
    {outer: circle(16, 12, 0.9), holes: []},
  ],
};
const icon = {variants: {outline: master}};
const area = (m: RenderMaster, i: number) => loopArea(m.surfaces[i].outer);

function offset(
  m: RenderMaster,
  delta: number,
  protectDots?: boolean,
): RenderMaster {
  const res = offsetMaster(m, delta, protectDots);
  if (!res.master) {
    throw new Error(res.reason);
  }
  return res.master;
}

describe('protected dots', () => {
  it('treats a small compact hole-free surface as a dot, and the frame not', () => {
    expect(isDot(master.surfaces[1])).toBe(true);
    expect(isDot(master.surfaces[0])).toBe(false);
    expect(
      isDot({outer: rect(0, 0, 6, 1), holes: []}),
      'a long bar is a stroke, not a dot',
    ).toBe(false);
  });

  it('grows the frame with the weight and keeps the dots the same size', () => {
    const heavy = offset(master, 0.25);
    expect(loopArea(heavy.surfaces[0].outer)).toBeGreaterThan(
      loopArea(master.surfaces[0].outer),
    );
    for (const i of [1, 2, 3]) {
      expect(area(heavy, i)).toBe(area(master, i));
    }
  });

  it('offsets dots too with protectDots: false', () => {
    expect(area(offset(master, -0.25, false), 1)).toBeLessThan(area(master, 1));
  });

  it('changes the weight of an icon made only of dots', () => {
    const ellipsis: RenderMaster = {
      critical: master.critical,
      surfaces: master.surfaces.slice(1),
    };
    expect(area(offset(ellipsis, 0.25), 0)).toBeGreaterThan(area(ellipsis, 0));
  });

  it('applies the rule in renderIcon by default and honours protectDots: false', () => {
    const a = renderIcon({variant: 'outline', icon, weight: -0.25});
    const b = renderIcon({
      variant: 'outline',
      icon,
      weight: -0.25,
      protectDots: false,
    });
    expect(a.svg).not.toBe(b.svg);
    expect(a.delta).toBe(-0.25);
  });
});

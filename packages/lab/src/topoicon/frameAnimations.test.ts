// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file frameAnimations.test.ts
 * @input The Lucide test model and the filled-outline check fixture
 * @output Tests the frame-animation geometry: play/pause pairing, heart fill,
 *   menu bars, bell pivot, renamed glyphs, roundness hook and check centerline
 * @position Internal to Lab tests; covers frameAnimations.ts
 *
 * No animation frame may self-cross, and no part may fuse or split.
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

import * as A from './animator';
import {
  BASE_CSS,
  area,
  buildAnimations,
  deriveCenterline,
  distToPolyline,
  fillFrames,
  inInk,
  parseD,
  type BuildAnimationsOptions,
  type FrameAnimations,
  type FrameRenderer,
  type FrameTheme,
} from './frameAnimations';
import type {DecodedIcon} from './decoder';
import type {Loop, Point} from './types';
import {R, lucideModel} from './__tests__/harness';

const WEIGHTS = [-0.3, 0, 0.4];

type Options = BuildAnimationsOptions<DecodedIcon>;

const build = (theme: FrameTheme, extra?: Partial<Options>): FrameAnimations =>
  buildAnimations<DecodedIcon>({
    renderer: R,
    animator: A,
    model: lucideModel(),
    theme,
    ...extra,
  });

function segX(p1: Point, p2: Point, p3: Point, p4: Point): boolean {
  const o = (a: Point, b: Point, c: Point): number =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d1 = o(p3, p4, p1);
  const d2 = o(p3, p4, p2);
  const d3 = o(p1, p2, p3);
  const d4 = o(p1, p2, p4);
  return d1 * d2 < -1e-12 && d3 * d4 < -1e-12;
}

function selfCrosses(l: Loop): boolean {
  const n = l.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) {
        continue;
      }
      if (segX(l[i], l[(i + 1) % n], l[j], l[(j + 1) % n])) {
        return true;
      }
    }
  }
  return false;
}

function crosses(a: Loop, b: Loop): boolean {
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segX(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) {
        return true;
      }
    }
  }
  return false;
}

const lerp = (A0: Loop[], B0: Loop[], t: number): Loop[] =>
  A0.map((l, i) =>
    l.map((p, k): Point => [
      p[0] + (B0[i][k][0] - p[0]) * t,
      p[1] + (B0[i][k][1] - p[1]) * t,
    ]),
  );
const commands = (d: string): string => d.replace(/-?[\d.]+/g, '#');

function firstD(svg: string): string {
  const m = svg.match(/ d="([^"]+)"/);
  if (!m) {
    throw new Error('no path data');
  }
  return m[1];
}

function outlineLoops(name: string, weight?: number): Loop[] {
  const icon = lucideModel().icons[name];
  return parseD(
    firstD(R.renderIcon({variant: 'outline', icon, size: 24, weight}).svg),
  );
}

function pairedPlayPause(g: FrameAnimations) {
  const pp = g.playPause;
  if (!pp || pp.fallback !== undefined) {
    throw new Error('play/pause did not pair');
  }
  return pp;
}

const holeArea = (holes: Loop[]): number =>
  holes.reduce((s, h) => s + area(h), 0);

describe('frame animation', () => {
  it('every panel animation builds at every weight', () => {
    for (const weight of WEIGHTS) {
      const g = build({weight});
      expect(g.missing, `weight ${weight}`).toEqual([]);
      for (const k of [
        'bell',
        'check',
        'playPause',
        'menu',
        'heart',
        'progress',
      ] as const) {
        expect(g[k], `${k} @ ${weight}`).toBeTruthy();
      }
      expect(
        g.playPause?.fallback,
        `play/pause pairs @ ${weight}`,
      ).toBeUndefined();
    }
  });

  it('play and pause are point-compatible (CSS can interpolate d)', () => {
    for (const weight of WEIGHTS) {
      const pp = pairedPlayPause(build({weight}));
      expect(commands(pp.a), `ink @ ${weight}`).toBe(commands(pp.b));
      expect(commands(pp.aWash), `wash @ ${weight}`).toBe(commands(pp.bWash));
    }
  });

  it('play <-> pause has no self-crossing frame and no part fuses or splits', () => {
    for (const weight of WEIGHTS) {
      const pp = pairedPlayPause(build({weight}));
      // Loops 0..(k-1) belong to the left part, the rest to the right part.
      const half = pp.aLoops.length / 2;
      for (let i = 1; i < 20; i++) {
        const f = lerp(pp.aLoops, pp.bLoops, i / 20);
        f.forEach((l, j) =>
          expect(
            selfCrosses(l),
            `loop ${j} self-crosses @ t=${i / 20}, weight ${weight}`,
          ).toBe(false),
        );
        for (let a = 0; a < f.length; a++) {
          for (let b = a + 1; b < f.length; b++) {
            const fuse = a < half !== b < half ? ' (parts fuse)' : '';
            expect(
              crosses(f[a], f[b]),
              `loops ${a}/${b} cross @ t=${i / 20}, weight ${weight}${fuse}`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it('outline -> filled fills linearly over the whole tween (no early pop)', () => {
    for (const name of ['heart', 'bell']) {
      const frames = fillFrames(outlineLoops(name), 9);
      const hole0 = holeArea(frames[0].holes);
      for (const f of frames) {
        const hole = holeArea(f.holes);
        expect(
          Math.abs(hole / hole0 - (1 - f.u)),
          `${name} hole area at u=${f.u}`,
        ).toBeLessThan(0.01);
        f.loops.forEach((l, j) => {
          if (area(l) > 1e-6) {
            expect(selfCrosses(l), `${name} loop ${j} @ u=${f.u}`).toBe(false);
          }
        });
        for (let a = 0; a < f.loops.length; a++) {
          for (let b = a + 1; b < f.loops.length; b++) {
            expect(
              crosses(f.loops[a], f.loops[b]),
              `${name} loops ${a}/${b} cross @ u=${f.u}`,
            ).toBe(false);
          }
        }
      }
      // At u = 0.25 the fill is a quarter done, not finished (the animator's
      // default hole death is complete by u = 0.3).
      expect(Math.abs(holeArea(frames[2].holes) / hole0 - 0.75)).toBeLessThan(
        0.01,
      );
    }
  });

  it('menu -> close moves three rigid bars; the X is two bars, not one fused shape', () => {
    for (const weight of WEIGHTS) {
      const bars = build({weight}).menu;
      if (!bars) {
        throw new Error('no menu bars');
      }
      expect(bars.length).toBe(3);
      expect(bars.map(b => b.to && b.to.rot)).toEqual([45, null, -45]);
      for (const b of [bars[0], bars[2]]) {
        if (!b.to) {
          throw new Error('outer bar does not move');
        }
        expect(Math.abs(b.center[0] + b.to.dx - 12)).toBeLessThan(1e-9);
        expect(Math.abs(b.center[1] + b.to.dy - 12)).toBeLessThan(1e-9);
      }
    }
  });

  it('bell ring is a rotation about the bell top, with the clapper as its own part', () => {
    const g = build({weight: 0}).bell;
    if (!g) {
      throw new Error('no bell');
    }
    expect(g.clapper.length, 'clapper is separate').toBeGreaterThan(0);
    expect(Math.abs(g.pivot[0] - 12), `pivot ${g.pivot}`).toBeLessThan(0.05);
    expect(g.pivot[1]).toBeGreaterThan(1);
    expect(g.pivot[1]).toBeLessThan(3);
  });

  it('renamed glyph sets work through the name map and report missing glyphs', () => {
    const m = lucideModel();
    const model = {
      icons: {
        notification: m.icons.bell,
        tick: m.icons.check,
        play: m.icons.play,
      },
    };
    const g = build(
      {weight: 0},
      {model, names: {bell: 'notification', check: 'tick'}},
    );
    expect(g.bell && g.check).toBeTruthy();
    expect(
      g.check?.centerline,
      'a renamed check still gets a derived centerline',
    ).toBeTruthy();
    expect(g.missing).toEqual([
      'pause (pause)',
      'menu (menu)',
      'heart (heart)',
      'progress (circle)',
    ]);
    const wiped = build(
      {weight: 0},
      {
        model,
        names: {bell: 'notification', check: 'tick'},
        centerlines: {tick: false},
      },
    );
    expect(
      wiped.check?.centerline,
      'centerline false forces the wipe',
    ).toBeNull();
  });

  it('roundness reaches the renderer only when the theme sets it', () => {
    const seen: Array<number | undefined> = [];
    const spy: FrameRenderer<DecodedIcon> = {
      renderIcon: o => {
        seen.push(o.roundness);
        return R.renderIcon(o);
      },
    };
    buildAnimations({
      renderer: spy,
      animator: A,
      model: lucideModel(),
      theme: {weight: 0},
    });
    buildAnimations({
      renderer: spy,
      animator: A,
      model: lucideModel(),
      theme: {weight: 0, roundness: 0.5},
    });
    expect(seen.slice(0, 7).every(r => r === undefined)).toBe(true);
    expect(seen.slice(7).every(r => r === 0.5)).toBe(true);
  });

  it('reduced motion swaps every two-state tile to a cross-fade', () => {
    expect(BASE_CSS).toMatch(
      /prefers-reduced-motion: reduce\)\{\.tai-anim\{display:none\}\.tai-rm\{display:block\}/,
    );
  });
});

// Check draw-on: derived centerline

const FIXTURE = path.join(
  __dirname,
  '__fixtures__',
  'check-filled-outline.svg',
);

function checkCases(): Array<{name: string; loops: Loop[]}> {
  const cases = WEIGHTS.map(weight => ({
    name: `lucide check @ ${weight}`,
    loops: outlineLoops('check', weight),
  }));
  cases.push({
    name: 'filled-outline check fixture',
    loops: parseD(firstD(fs.readFileSync(FIXTURE, 'utf8'))),
  });
  return cases;
}

function centerlineOf(name: string, loops: Loop[]) {
  const c = deriveCenterline(loops);
  if (!c) {
    throw new Error(`${name}: no centerline`);
  }
  return c;
}

describe('check centerline', () => {
  it('the derived check centerline lies inside the ink and draws short arm first', () => {
    for (const {name, loops} of checkCases()) {
      const c = centerlineOf(name, loops);
      expect(
        c.points.length,
        `${name}: a two-arm centerline`,
      ).toBeGreaterThanOrEqual(3);
      for (let i = 0; i + 1 < c.points.length; i++) {
        const [a, b] = [c.points[i], c.points[i + 1]];
        for (let k = 0; k <= 20; k++) {
          const p: Point = [
            a[0] + ((b[0] - a[0]) * k) / 20,
            a[1] + ((b[1] - a[1]) * k) / 20,
          ];
          expect(
            inInk(p, loops),
            `${name}: centerline point ${p} outside the ink`,
          ).toBe(true);
        }
      }
      expect(c.legs[0], `${name}: short arm first`).toBeLessThan(
        c.legs[c.legs.length - 1],
      );
      expect(
        c.legs[0],
        `${name}: short arm share ${c.legs[0]}`,
      ).toBeGreaterThan(0.2);
      expect(c.legs[0], `${name}: short arm share ${c.legs[0]}`).toBeLessThan(
        0.45,
      );
      expect(
        c.width,
        `${name}: mask at least stroke + 1u`,
      ).toBeGreaterThanOrEqual(c.stroke + 1 - 1e-9);
    }
  });

  it('the reveal mask covers every ink point at t = 1', () => {
    for (const {name, loops} of checkCases()) {
      const c = centerlineOf(name, loops);
      let worst = 0;
      // Ink samples on a 0.05u grid plus every outline vertex (miter tips).
      const pts: Point[] = loops.flat();
      for (let y = 0; y <= 24; y += 0.05) {
        for (let x = 0; x <= 24; x += 0.05) {
          if (inInk([x, y], loops)) {
            pts.push([x, y]);
          }
        }
      }
      for (const p of pts) {
        worst = Math.max(worst, distToPolyline(p, c.points));
      }
      expect(
        worst,
        `${name}: ink ${worst.toFixed(3)}u from the line, mask half-width ${(c.width / 2).toFixed(3)}u`,
      ).toBeLessThanOrEqual(c.width / 2);
    }
  });

  it('the derived Lucide centerline matches the Lucide source stroke', () => {
    const src: Loop = [
      [4, 12],
      [9, 17],
      [20, 6],
    ];
    const c = centerlineOf('lucide check', checkCases()[1].loops);
    for (const p of c.points) {
      expect(
        distToPolyline(p, src),
        `point ${p} off the source stroke`,
      ).toBeLessThan(0.5);
    }
    for (const q of src) {
      expect(
        distToPolyline(q, c.points),
        `source vertex ${q} not on the derived line`,
      ).toBeLessThan(0.6);
    }
  });

  it('a branched glyph has no centerline (it wipes)', () => {
    expect(deriveCenterline(outlineLoops('x'))).toBeNull();
  });
});

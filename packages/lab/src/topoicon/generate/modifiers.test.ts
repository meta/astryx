// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file modifiers.test.ts
 * @input The Lucide test model fixture, the renderer, and synthetic glyphs
 * @output Tests modifier knockouts, margins, pixel fit, flags, level fills,
 *   slash direction, disc badges and sliver removal
 * @position Internal to Lab; colocated test for modifiers.ts and modifierRaster.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

import * as V3 from '../format/decoder';
import {lucideModel} from '../__tests__/harness';
import {slivers} from './modifierRaster';
import type {Knock, Rect} from './modifierRaster';
import {composeOnSVG, fitStrokeWidth, loopsOfD, render} from './modifiers';
import type {ModifierResult, RenderOptions} from './modifiers';
import * as R from './renderer';
import type {Loop, Point} from '../format/types';

const model = lucideModel();
const exactModel = V3.decodeModel(
  V3.parse(
    new Uint8Array(
      fs.readFileSync(
        path.join(__dirname, '..', '__fixtures__', 'exact', 'exact-v4.bin'),
      ),
    ),
  ),
);

const CASES: Array<[string, string]> = [
  ['bell', 'slash'],
  ['box', 'slash'],
  ['message-circle', 'badge'],
  ['calendar', 'plus'],
  ['calendar', 'check'],
  ['calendar', 'minus'],
  ['calendar', 'x'],
];

const run = (
  name: string,
  modifier: string,
  opts?: Partial<RenderOptions>,
): ModifierResult =>
  render({renderer: R, icon: model.icons[name], modifier, ...opts});

const boxOf = (loop: Loop): Rect => [
  Math.min(...loop.map(p => p[0])),
  Math.min(...loop.map(p => p[1])),
  Math.max(...loop.map(p => p[0])),
  Math.max(...loop.map(p => p[1])),
];

const areaOf = (loop: Loop): number =>
  Math.abs(
    loop.reduce((a, p, i) => {
      const q = loop[(i + 1) % loop.length];
      return a + p[0] * q[1] - q[0] * p[1];
    }, 0),
  ) / 2;

/** The largest drawn loop that sits inside another drawn loop: the cavity. */
function drawnCavity(loops: Loop[]): Rect {
  const boxes = loops.map(boxOf);
  const holes = loops.filter((_, i) =>
    boxes.some(
      (o, j) =>
        j !== i &&
        o[0] < boxes[i][0] &&
        o[1] < boxes[i][1] &&
        o[2] > boxes[i][2] &&
        o[3] > boxes[i][3],
    ),
  );
  holes.sort((a, b) => areaOf(b) - areaOf(a));
  if (!holes.length) {
    throw new Error('no drawn cavity');
  }
  return boxOf(holes[0]);
}

/** Distance from a point to the segment a-b. */
function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy),
    ),
  );
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
}

const sq = (x0: number, y0: number, x1: number, y1: number): Loop => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** A capsule from a to b with radius r. */
function capsuleLoop(a: Point, b: Point, r: number): Loop {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const pts: Loop = [];
  for (let i = 0; i <= 16; i++) {
    const t = ang + Math.PI / 2 + (Math.PI * i) / 16;
    pts.push([b[0] + r * Math.cos(t) * -1, b[1] + r * Math.sin(t) * -1]);
  }
  for (let i = 0; i <= 16; i++) {
    const t = ang - Math.PI / 2 + (Math.PI * i) / 16;
    pts.push([a[0] + r * Math.cos(t) * -1, a[1] + r * Math.sin(t) * -1]);
  }
  return pts;
}

// Invariant sweep: frame margin, a pixel-snapped gap of at least the base
// stroke, and no slivers.
const SWEEP_SIZES = [16, 20, 24];
const SWEEP_WEIGHTS = [-0.25, 0, 0.25];
const SWEEP_MODS = ['slash', 'badge', 'plus', 'minus', 'check', 'x', 'level'];
const SWEEP_BASE_STROKE = 2;
const EPSILON = 1e-6;
const MIN_SPECK_PX2 = 0.25;

function onGrid(v: number, size: number): boolean {
  const p = (v * size) / 24;
  return Math.abs(p - Math.round(p)) < 1e-6;
}

function sweepViolations(out: ModifierResult, size: number): string[] {
  const v: string[] = [];
  const g = out.geometry;
  if (!g) {
    return ['geometry'];
  }
  const b = out.bounds || (g.kind === 'level' ? g.rect : null);
  const mg = out.margin;
  if (
    b &&
    (b[0] < mg - EPSILON ||
      b[1] < mg - EPSILON ||
      b[2] > 24 - mg + EPSILON ||
      b[3] > 24 - mg + EPSILON)
  ) {
    v.push('frame');
  }
  if (g.kind === 'level') {
    const clamped = out.flags.some(f => f.code === 'level-gap-clamped');
    const rectOnGrid = g.rect.every(x => onGrid(x, size));
    const gapOk =
      (clamped || g.gap >= SWEEP_BASE_STROKE - EPSILON) && onGrid(g.gap, size);
    if (!rectOnGrid || !gapOk) {
      v.push('gap');
    }
    return v;
  }
  const gap =
    g.kind === 'dot'
      ? g.knockoutR - g.r
      : g.kind === 'strokes'
        ? (g.knockoutWidth - g.width) / 2
        : g.gap;
  if (gap < SWEEP_BASE_STROKE - EPSILON || !onGrid(gap, size)) {
    v.push('gap');
  }
  const knock: Knock = {...g, extra: g.extra || []};
  const speck = MIN_SPECK_PX2 * (24 / size) * (24 / size);
  if (slivers(out.loops, knock, size, speck).slivers.length) {
    v.push('sliver');
  }
  return v;
}

describe('modifiers', () => {
  it('the knockout is at least one stroke wide on every side of the mark', () => {
    for (const weight of [0, 0.5]) {
      for (const [name, mod] of CASES) {
        const out = run(name, mod, {weight});
        const g = out.geometry;
        if (g?.kind === 'dot') {
          expect(g.knockoutR - g.r >= out.baseStroke - 1e-9, name).toBe(true);
        } else if (g?.kind === 'strokes') {
          expect(
            (g.knockoutWidth - g.width) / 2 >= out.baseStroke - 1e-9,
            name,
          ).toBe(true);
        } else {
          throw new Error(`${name}: unexpected geometry`);
        }
        expect(out.svg).toMatch(/<mask id="[^"]+"/);
      }
    }
  });

  it('the visible mark keeps a 1u margin inside the 24x24 frame', () => {
    for (const size of [16, 20, 24]) {
      for (const weight of [0, 1]) {
        for (const [name, mod] of CASES) {
          const b = run(name, mod, {size, weight}).bounds;
          expect(
            !!b &&
              b[0] >= 1 - 1e-9 &&
              b[1] >= 1 - 1e-9 &&
              b[2] <= 23 + 1e-9 &&
              b[3] <= 23 + 1e-9,
            `${name}/${mod} at ${size}px w${weight}: ${String(b)}`,
          ).toBe(true);
        }
      }
    }
  });

  it('the base master and its path data are unchanged under the modifier', () => {
    for (const [name, mod] of CASES.concat([['battery', 'level']])) {
      const icon = model.icons[name];
      const before = JSON.stringify(icon);
      const plain = R.renderIcon({variant: 'outline', icon, size: 20}).svg;
      const out = run(name, mod, {size: 20, level: 0.5});
      expect(JSON.stringify(icon), `${name} master mutated`).toBe(before);
      for (const d of plain.match(/ d="[^"]+"/g) ?? []) {
        expect(out.svg.includes(d), `${name} path changed`).toBe(true);
      }
    }
  });

  it('overlay stroke edges land on whole pixels at 16, 20 and 24 px', () => {
    for (const size of [16, 20, 24]) {
      for (const mod of ['plus', 'minus']) {
        const g = run('calendar', mod, {size}).geometry;
        if (g?.kind !== 'strokes' || !g.centre) {
          throw new Error('expected an overlay');
        }
        const px = size / 24;
        const wpx = g.width * px;
        expect(Math.abs(wpx - Math.round(wpx)) < 1e-9, `width ${wpx}px`).toBe(
          true,
        );
        for (const c of g.centre) {
          const edge = c * px - wpx / 2;
          expect(
            Math.abs(edge - Math.round(edge)) < 1e-9,
            `${mod} ${size}px edge ${edge}`,
          ).toBe(true);
        }
      }
    }
  });

  it('a slash crossing small detail is flagged', () => {
    expect(
      run('circle-dot', 'slash').flags.some(
        f => f.code === 'slash-crosses-small-detail',
      ),
    ).toBe(true);
    expect(run('bell', 'slash').flags).toEqual([]);
  });

  it('a badge covering a feature is flagged', () => {
    expect(
      run('bell-dot', 'badge').flags.some(
        f => f.code === 'badge-covers-feature',
      ),
    ).toBe(true);
    expect(run('message-circle', 'badge').flags).toEqual([]);
  });

  it('level is a CSS clip driven by --icon-level, with the option value as its fallback', () => {
    const out = run('battery', 'level', {level: 0.4});
    expect(out.svg).toMatch(
      /clip-path: inset\(0 calc\(\(1 - clamp\(0, var\(--icon-level, 0\.4\), 1\)\) \* 100%\) 0 0\)/,
    );
    // No inline value on the <svg>, so a value from a theme or a wrapper wins.
    expect(out.svg.slice(0, out.svg.indexOf('>'))).not.toMatch(/icon-level/);
    expect(() => run('minus', 'level')).toThrow(/hole/);
  });

  it('mask ids continue the counter that another copy of the module shares', () => {
    const shared = (globalThis as unknown as Record<symbol, {next: number}>)[
      Symbol.for('@astryxdesign/lab/topoicon/mask-ids/v1')
    ];
    shared.next = 1000;
    const out = run('bell', 'slash');
    expect(out.svg).toContain('<mask id="topo-mod-1001"');
    expect(shared.next).toBe(1001);
  });

  it('escapes a title and an id prefix, and composeOnSVG names the icon only with a title', () => {
    const named = run('bell', 'slash', {
      title: 'R&D <alerts>',
      idPrefix: 'a"b',
    });
    expect(named.svg).toContain('<title>R&amp;D &lt;alerts&gt;</title>');
    expect(named.svg).toMatch(/<mask id="a&quot;b-\d+"/);
    const drawn = {
      modifier: 'slash',
      inner: '<path d="M4 4h16v16H4z"/>',
      loops: [sq(4, 4, 20, 20)],
    };
    const decorative = composeOnSVG(drawn).svg;
    expect(decorative).toContain('aria-hidden="true"');
    expect(decorative).not.toContain('role="img"');
    const titled = composeOnSVG({...drawn, title: 'R&D'}).svg;
    expect(titled).toContain('role="img"><title>R&amp;D</title>');
    expect(titled).not.toContain('aria-hidden');
  });

  it('a level fill with a title is named, and without one is decorative', () => {
    const named = run('battery', 'level', {level: 0.5, title: 'Battery'}).svg;
    expect(named).toContain('role="img"><title>Battery</title>');
    expect(named).not.toContain('aria-hidden');
    expect(run('battery', 'level', {level: 0.5}).svg).toContain(
      'aria-hidden="true"',
    );
  });

  it('every modifier applies to a duotone glyph, the level fill included', () => {
    for (const modifier of ['slash', 'badge', 'plus', 'level']) {
      const out = run('battery', modifier, {variant: 'duotone', level: 0.5});
      expect(out.svg).toMatch(/<path /);
    }
  });

  it('the level fill keeps its gap to the drawn cavity walls below 24 px', () => {
    // The live area and containment grow and move the drawn icon below
    // 24 px. Each fill edge is the gap from its wall, rounded inward to a
    // whole pixel. Emitted path data has two decimals.
    for (const size of [12, 16, 20]) {
      for (const weight of [0, 0.5]) {
        const out = run('battery', 'level', {size, weight});
        const g = out.geometry;
        if (g?.kind !== 'level') {
          throw new Error('expected a level fill');
        }
        const cav = drawnCavity(out.loops);
        const gaps = [
          g.rect[0] - cav[0],
          g.rect[1] - cav[1],
          cav[2] - g.rect[2],
          cav[3] - g.rect[3],
        ];
        for (const gap of gaps) {
          const at = `${size}px w${weight}: gaps ${gaps.join(', ')}`;
          expect(gap, at).toBeGreaterThanOrEqual(g.gap - 0.02);
          expect(gap, at).toBeLessThanOrEqual(g.gap + 24 / size + 0.02);
        }
      }
    }
  });

  it('modifiers read the stored exact path that an exact master draws', () => {
    const heart = exactModel.icons.heart;
    const master = heart.variants.filled;
    if (!master || !('surfaces' in master)) {
      throw new Error('expected a filled heart master');
    }
    const topology = master.surfaces.flatMap(sf => [sf.outer, ...sf.holes]);
    for (const modifier of ['slash', 'badge']) {
      const out = render({
        renderer: R,
        icon: heart,
        modifier,
        variant: 'filled',
      });
      expect(out.base && 'exact' in out.base && out.base.exact).toBe(true);
      // The curves and arcs flatten to one outline on the topology outline.
      expect(out.loops.length, modifier).toBe(1);
      const drawn = boxOf(out.loops[0]);
      const topo = boxOf(topology[0]);
      drawn.forEach((v, i) =>
        expect(Math.abs(v - topo[i]), `${modifier} box ${i}`).toBeLessThan(0.1),
      );
      const reference = composeOnSVG({
        modifier,
        inner: '',
        loops: topology,
        markStroke: out.stroke,
        baseStroke: out.baseStroke,
      });
      expect(out.flags, modifier).toEqual(reference.flags);
      const g = out.geometry;
      if (g?.kind === 'strokes') {
        // A knocked-out rectangle stays in the slash band, one pixel of
        // sliver growth included.
        const [a, b] = g.strokes[0];
        for (const r of g.extra ?? []) {
          const centre: Point = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
          expect(segmentDistance(centre, a, b)).toBeLessThanOrEqual(
            g.knockoutWidth / 2 + 1,
          );
        }
        expect(g.direction).toBe(
          reference.geometry?.kind === 'strokes'
            ? reference.geometry.direction
            : null,
        );
      }
    }
    expect(
      loopsOfD('M2 2h8a2 2 0 0 1 2 2v6H2zm2 2h4v4H4z').map(l => l.length),
    ).toEqual([1 + 1 + 8 + 1 + 1, 4]);
  });

  it('an exact master in its own units draws in the 24-unit frame of the marks', () => {
    // A 20-unit master at 20 px: its outline 2..18 and cavity 6..14 are
    // 2.4..21.6 and 7.2..16.8 in the frame.
    const icon = {
      variants: {
        outline: {
          surfaces: [{outer: sq(2, 2, 18, 18), holes: [sq(6, 6, 14, 14)]}],
          exact: [{d: 'M2 2H18V18H2ZM6 6V14H14V6Z', rule: 'evenodd'}],
          axes: {weight: null, size: 20},
        },
      },
    };
    const slash = render({renderer: R, icon, modifier: 'slash', size: 20});
    expect(slash.svg).toContain('viewBox="0 0 24 24"');
    expect(slash.svg).toContain('<g transform="scale(1.2)">');
    expect(boxOf(slash.loops[0]).map(v => +v.toFixed(6))).toEqual([
      2.4, 2.4, 21.6, 21.6,
    ]);
    const level = render({renderer: R, icon, modifier: 'level', size: 20});
    const g = level.geometry;
    if (g?.kind !== 'level') {
      throw new Error('expected a level fill');
    }
    expect(g.gap).toBeCloseTo(2.4, 9);
    expect(g.rect.map(v => +v.toFixed(6))).toEqual([9.6, 9.6, 14.4, 14.4]);
  });

  it('the level fill is at least one stroke thick; its gap is the base stroke unless clamped and flagged', () => {
    expect(run('battery', 'level', {weight: 0}).flags).toEqual([]);
    for (const size of [16, 20, 24]) {
      for (const weight of [0, 0.5, 1, 1.5]) {
        const out = run('battery', 'level', {weight, size});
        const g = out.geometry;
        if (g?.kind !== 'level') {
          throw new Error('expected a level fill');
        }
        const r = g.rect;
        const clamped = out.flags.some(f => f.code === 'level-gap-clamped');
        expect(
          Math.min(r[2] - r[0], r[3] - r[1]) >=
            fitStrokeWidth(out.stroke, size) - 1e-9,
          `${size}px w${weight}`,
        ).toBe(true);
        expect(
          clamped || g.gap >= out.baseStroke - 1e-9,
          `${size}px w${weight}`,
        ).toBe(true);
      }
    }
  });

  it(
    'every modifier x test icon x 16/20/24 px x weight -0.25/0/+0.25 keeps the frame margin, a pixel-snapped gap >= the base stroke, and no slivers',
    {timeout: 900000},
    () => {
      const names = Object.keys(model.icons);
      let cases = 0;
      const examples: Array<{
        name: string;
        modifier: string;
        size: number;
        weight: number;
        v: string[];
      }> = [];
      for (const name of names) {
        for (const size of SWEEP_SIZES) {
          for (const weight of SWEEP_WEIGHTS) {
            for (const modifier of SWEEP_MODS) {
              let out: ModifierResult;
              try {
                out = render({
                  renderer: R,
                  icon: model.icons[name],
                  modifier,
                  size,
                  weight,
                });
              } catch {
                // A level on an icon without a cavity.
                continue;
              }
              cases++;
              const v = sweepViolations(out, size);
              if (v.length) {
                examples.push({name, modifier, size, weight, v});
              }
            }
          }
        }
      }
      // Every modifier except level applies to every icon.
      expect(names.length).toBeGreaterThan(0);
      expect(cases, `cases ${cases}`).toBeGreaterThanOrEqual(
        names.length *
          SWEEP_SIZES.length *
          SWEEP_WEIGHTS.length *
          (SWEEP_MODS.length - 1),
      );
      expect(examples.length, JSON.stringify(examples.slice(0, 5))).toBe(0);
    },
  );

  it('the gap follows the base stroke, not the weighted stroke', () => {
    for (const size of [16, 20, 24]) {
      const thin = run('bell', 'slash', {size, weight: -0.25}).geometry;
      const heavy = run('bell', 'slash', {size, weight: 1}).geometry;
      if (thin?.kind !== 'strokes' || heavy?.kind !== 'strokes') {
        throw new Error('expected slashes');
      }
      expect(heavy.gap, `${size}px`).toBe(thin.gap);
      expect(
        heavy.width > thin.width,
        'the mark itself follows the weight',
      ).toBe(true);
    }
  });

  it('slivers left by a knockout are removed', () => {
    const out = run('calendar', 'plus', {size: 24, weight: 0.25});
    expect(out.flags.some(f => f.code === 'slivers-removed')).toBe(true);
    expect(out.svg).toMatch(
      /<mask [^>]*>.*<rect x="[^"]+" y="[^"]+" width="[^"]+" height="[^"]+" fill="black"\/>/,
    );
  });

  it('a slash flips to top-right/bottom-left when the default cut runs along the glyph', () => {
    const along = composeOnSVG({
      modifier: 'slash',
      inner: '',
      size: 24,
      loops: [capsuleLoop([5, 5], [19, 19], 2.5)],
    });
    expect(along.geometry?.kind === 'strokes' && along.geometry.direction).toBe(
      'tr-bl',
    );
    expect(along.flags.some(f => f.code === 'slash-flipped')).toBe(true);
    const across = composeOnSVG({
      modifier: 'slash',
      inner: '',
      size: 24,
      loops: [capsuleLoop([19, 5], [5, 19], 2.5)],
    });
    expect(
      across.geometry?.kind === 'strokes' && across.geometry.direction,
    ).toBe('tl-br');
    const bell = run('bell', 'slash').geometry;
    expect(bell?.kind === 'strokes' && bell.direction).toBe('tl-br');
  });

  it('the outline decides the slash direction for every style', () => {
    const direction = (out: ModifierResult) =>
      out.geometry?.kind === 'strokes' ? out.geometry.direction : null;
    const names = Object.keys(model.icons).filter(
      (n, i) => i % 25 === 0 && model.icons[n].variants.filled,
    );
    for (const name of names) {
      expect(direction(run(name, 'slash', {variant: 'filled'})), name).toBe(
        direction(run(name, 'slash')),
      );
    }
  });

  it('slash ends follow the library inset (Lucide 2u; production 1.5u with a 0.5u margin)', () => {
    const lucide = run('bell', 'slash').geometry;
    if (lucide?.kind !== 'strokes') {
      throw new Error('expected a slash');
    }
    expect(lucide.strokes[0]).toEqual([
      [2, 2],
      [22, 22],
    ]);
    const prod = run('bell', 'slash', {slashInset: 1.5, margin: 0.5}).geometry;
    if (prod?.kind !== 'strokes') {
      throw new Error('expected a slash');
    }
    expect(prod.strokes[0]).toEqual([
      [1.5, 1.5],
      [22.5, 22.5],
    ]);
    expect(prod.width).toBe(2);
    expect(prod.gap).toBe(2);
    expect(prod.cap).toBe('round');
  });

  it('a fragment the cut leaves is kept; a sliver is removed', () => {
    // The minus at 24 px: bar y = 18 from x 15 to 21; the knockout reaches y = 21.
    const keep = composeOnSVG({
      modifier: 'minus',
      inner: '',
      size: 24,
      loops: [sq(15, 20, 17, 22)],
    });
    expect(keep.geometry?.kind === 'strokes' && keep.geometry.extra).toEqual(
      [],
    );
    const drop = composeOnSVG({
      modifier: 'minus',
      inner: '',
      size: 24,
      loops: [sq(18, 20, 20, 21.3)],
    });
    const dropExtra =
      drop.geometry?.kind === 'strokes' ? (drop.geometry.extra ?? []) : [];
    expect(dropExtra.length).toBeGreaterThan(0);
    expect(drop.flags.some(f => f.code === 'slivers-removed')).toBe(true);
  });

  it('an unknown modifier is refused', () => {
    expect(() => run('bell', 'sparkle')).toThrow(TypeError);
  });
});

describe('disc badge', () => {
  const ring = (x0: number, y0: number, x1: number, y1: number) => ({
    outer: sq(x0, y0, x1, y1),
    holes: [
      [
        [x0 + 2, y0 + 2],
        [x0 + 2, y1 - 2],
        [x1 - 2, y1 - 2],
        [x1 - 2, y0 + 2],
      ] as Loop,
    ],
  });

  it('a 6u disc touching the bottom-right corner, knockout one base stroke around it', () => {
    const o = run('calendar', 'plus', {overlayStyle: 'disc', size: 24});
    const g = o.geometry;
    if (g?.kind !== 'disc') {
      throw new Error('expected a disc');
    }
    expect([g.cx, g.cy, g.r]).toEqual([18, 18, 6]);
    expect(g.knockoutR).toBe(6 + g.gap);
    expect(g.arm > 3.5 && g.arm < 4.2, 'mark arm about 0.65 R').toBe(true);
    expect(o.bounds).toEqual([12, 12, 24, 24]);
    expect(o.svg).toMatch(/<circle[^>]*r="6"[^>]*mask=/);
  });

  it('the badge moves to the emptiest corner only when the bottom-right is full of ink', () => {
    // Ink only in the bottom-right quadrant.
    const heavy = {
      variants: {outline: {surfaces: [ring(11, 11, 23, 23)], critical: null}},
    };
    const moved = render({
      renderer: R,
      icon: heavy,
      modifier: 'plus',
      overlayStyle: 'disc',
      size: 24,
    });
    expect(
      moved.flags.some(f => f.code === 'badge-moved'),
      'moved away from the ink',
    ).toBe(true);
    const mg = moved.geometry;
    expect(mg?.kind === 'disc' && mg.cx === 18 && mg.cy === 18).toBe(false);
    // A glyph that only touches the corner keeps the badge there.
    const light = run('calendar', 'check', {overlayStyle: 'disc', size: 24});
    expect(light.flags.some(f => f.code === 'badge-moved')).toBe(false);
    const pinned = render({
      renderer: R,
      icon: heavy,
      modifier: 'plus',
      overlayStyle: 'disc',
      discCorner: 'br',
      size: 24,
    });
    expect(pinned.geometry?.kind === 'disc' && pinned.geometry.cx).toBe(18);
  });

  it('a slash runs top-left to bottom-right unless that cut removes 2.4x the ink of the other', () => {
    let flipped = 0,
      n = 0;
    for (const name of [
      'bell',
      'camera',
      'eye',
      'mic',
      'wifi',
      'video',
      'cloud',
      'bluetooth',
      'map-pin',
      'volume-2',
    ]) {
      if (!model.icons[name]) {
        continue;
      }
      n++;
      if (
        run(name, 'slash', {size: 24}).flags.some(
          f => f.code === 'slash-flipped',
        )
      ) {
        flipped++;
      }
    }
    expect(n).toBeGreaterThanOrEqual(8);
    expect(
      flipped <= 1,
      `most slashes run top-left to bottom-right (${flipped} of ${n} flipped)`,
    ).toBe(true);
  });
});

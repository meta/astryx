// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file roundness.test.ts
 * @input Synthetic masters, the rounded-square fixtures and the Lucide test model
 * @output Checks the roundness axis: the sharp side comes from authored
 *   anchors, the round side is generated, and invariants hold over every
 *   test icon at roundness 0, 0.5 and 1 and weight -0.25, 0 and +0.25
 * @position Internal to Lab tests
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';

import {
  type RenderMaster,
  loopArea,
  renderIcon,
  roundnessFromCSS,
  sharpFeatures,
} from './renderer';
import * as H from './__tests__/harness';
import * as S from './__tests__/roundnessSweep';
import type {Loop, Surface} from './types';

function rect(x0: number, y0: number, x1: number, y1: number): Loop {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}
function circle(cx: number, cy: number, r: number, n = 48): Loop {
  const pts: Loop = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI;
    pts.push([cx + r * Math.cos(a), cy - r * Math.sin(a)]);
  }
  return pts;
}
// A square frame with sharp corners, a ring, and a dot.
function fixture(
  extra: {frame?: Partial<Surface>; ring?: Partial<Surface>} = {},
): RenderMaster {
  return {
    critical: null,
    surfaces: [
      {
        outer: rect(2, 2, 10, 10),
        holes: [rect(4, 4, 8, 8).reverse()],
        ...extra.frame,
      },
      {
        outer: circle(17, 17, 5),
        holes: [circle(17, 17, 3).reverse()],
        ...extra.ring,
      },
      {outer: circle(17, 6, 1), holes: []},
    ],
  };
}
const icon = (m: RenderMaster) => ({variants: {outline: m}});

// A hand-made rounded-square ring and its square-corner sharp master. Both
// have 9 points per corner.
function svgMaster(file: string): RenderMaster {
  const text = fs.readFileSync(
    path.join(__dirname, '__fixtures__', 'roundness', file),
    'utf8',
  );
  const d = (text.match(/ d="([^"]+)"/) as RegExpMatchArray)[1];
  const [outer, hole] = H.loopsOfD(d);
  return {critical: null, surfaces: [{outer, holes: [hole]}]};
}
function anchored(withSharp = true) {
  const drawn = svgMaster('rounded-square.svg');
  if (withSharp) {
    drawn.anchors = [
      {...svgMaster('rounded-square-sharp.svg'), axes: {roundness: 0}},
    ];
  }
  return icon(drawn);
}
const fixed = (loops: Loop[]) =>
  loops.map(l =>
    l.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]),
  );

describe('roundness', () => {
  it('renders the authored sharp master exactly at roundness 0', () => {
    const out = H.render(anchored(), {roundness: 0});
    const sharp = svgMaster('rounded-square-sharp.svg');
    expect(out.roundMode).toBe('anchor');
    expect(out.roundFlag).toBeNull();
    expect(out.svg).toBe(renderIcon({icon: icon(sharp)}).svg);
    expect(out.loops).toEqual(
      fixed([sharp.surfaces[0].outer, sharp.surfaces[0].holes[0]]),
    );
  });

  it('blends the two masters for values between the anchors', () => {
    const ink = (r: number) => {
      const loops = H.render(anchored(), {roundness: r}).loops;
      return loopArea(loops[0]) - loopArea(loops[1]);
    };
    const sharp = ink(0);
    const drawn = ink(0.5);
    let last = sharp;
    for (const r of [0.125, 0.25, 0.375]) {
      const out = H.render(anchored(), {roundness: r});
      expect(out.roundMode, `roundness ${r}`).toBe('blend');
      expect(out.surfaces).toBe(1);
      expect(out.holes).toBe(1);
      const a = ink(r);
      expect(
        a < last && a > drawn,
        `roundness ${r}: ink ${a} between ${drawn} and ${last}`,
      ).toBe(true);
      last = a;
    }
    // The blend at the midpoint sits halfway between the anchors' ink.
    expect(Math.abs(ink(0.25) - (sharp + drawn) / 2)).toBeLessThan(
      0.15 * (sharp - drawn),
    );
  });

  it('changes nothing on the sharp side without a sharp master, and flags it', () => {
    const plain = renderIcon({icon: anchored(false)});
    for (const r of [0, 0.25]) {
      const out = renderIcon({icon: anchored(false), roundness: r});
      expect(out.svg).toBe(plain.svg);
      expect(out.roundMode).toBe('none');
      expect(out.roundFlag).toBe('needs an authored sharp master');
    }
    expect(
      sharpFeatures(svgMaster('rounded-square.svg')),
      'rounded corners need a sharp master',
    ).toBeGreaterThan(0);
    expect(
      sharpFeatures(svgMaster('rounded-square-sharp.svg')),
      'square corners do not',
    ).toBe(0);
  });

  it('blends masters of the same structure with different points through the animator pairing', () => {
    const drawn = svgMaster('rounded-square.svg');
    const sharp: RenderMaster = {
      ...svgMaster('rounded-square-sharp.svg'),
      axes: {roundness: 0},
    };
    const o = sharp.surfaces[0].outer;
    // One extra point.
    o.splice(5, 0, [(o[4][0] + o[5][0]) / 2, (o[4][1] + o[5][1]) / 2]);
    drawn.anchors = [sharp];
    const out = H.render(icon(drawn), {roundness: 0.25});
    expect(out.roundMode).toBe('blend');
    expect(out.surfaces).toBe(1);
    expect(out.holes).toBe(1);
    expect(out.roundFlag).toBeNull();
  });

  it('snaps masters of different structure to the nearer anchor', () => {
    const drawn = svgMaster('rounded-square.svg');
    const solid: RenderMaster = {
      critical: null,
      axes: {roundness: 0},
      surfaces: [
        {
          outer: svgMaster('rounded-square-sharp.svg').surfaces[0].outer,
          holes: [],
        },
      ],
    };
    drawn.anchors = [solid];
    const near0 = renderIcon({icon: icon(drawn), roundness: 0.2});
    expect(near0.roundMode).toBe('snap');
    expect(near0.holes).toBe(0);
    expect(renderIcon({icon: icon(drawn), roundness: 0.3}).svg).toBe(
      renderIcon({icon: icon(drawn)}).svg,
    );
  });

  it('fillets hard corners when rounder', () => {
    const m = fixture();
    const drawn = renderIcon({icon: icon(m)});
    const round = renderIcon({icon: icon(m), roundness: 1});
    expect(round.roundMode).toBe('generated');
    expect(
      round.roundChanged,
      `round changed ${round.roundChanged}`,
    ).toBeGreaterThanOrEqual(8);
    expect(round.svg).not.toBe(drawn.svg);
  });

  it('keeps the loops of dots, round: false parts and role protected parts', () => {
    const base = H.render(icon(fixture()), {});
    const cases: Array<
      [{frame: Partial<Surface>; ring: Partial<Surface>}, string]
    > = [
      [{frame: {round: false}, ring: {round: false}}, 'round: false'],
      [
        {frame: {role: 'protected'}, ring: {role: 'protected'}},
        'role protected',
      ],
    ];
    for (const [extra, label] of cases) {
      const out = H.render(icon(fixture(extra)), {roundness: 1});
      expect(out.roundChanged, label).toBe(0);
      expect(out.loops, label).toEqual(base.loops);
    }
    // The dot (the last loop) never changes, while the frame does.
    const out = H.render(icon(fixture()), {roundness: 1});
    expect(out.loops[0]).not.toEqual(base.loops[0]);
    expect(out.loops[out.loops.length - 1]).toEqual(
      base.loops[base.loops.length - 1],
    );
    // A whole master tagged round: false is a logo: nothing changes.
    const logo: RenderMaster = {...fixture(), round: false};
    expect(renderIcon({icon: icon(logo), roundness: 0}).svg).toBe(
      renderIcon({icon: icon(logo)}).svg,
    );
  });

  it('renders a master at its authored roundness unchanged', () => {
    const squared: RenderMaster = {...fixture(), axes: {roundness: 0}};
    const plain = renderIcon({icon: icon(squared)}).svg;
    expect(renderIcon({icon: icon(squared), roundness: 0}).svg).toBe(plain);
    expect(renderIcon({icon: icon(squared), roundness: 1}).svg).not.toBe(plain);
    const res = S.once();
    expect(
      res.noop,
      'Lucide at roundness 0.5 (unmarked masters are 0.5)',
    ).toEqual([]);
    expect(
      res.sharpChanged,
      'Lucide has no sharp masters: roundness 0 renders as drawn',
    ).toEqual([]);
  });

  it('keeps every surface and hole of every test icon when it rounds', () => {
    const res = S.once();
    expect(
      res.renders === res.icons * 9 && res.icons > 70,
      `renders ${res.renders}`,
    ).toBe(true);
    expect(res.structure).toEqual([]);
    expect(
      res.crossings,
      'new crossings outside pre-existing pinch points',
    ).toEqual([]);
  });

  it('keeps every test icon inside the 24x24 frame when it rounds', () => {
    expect(S.once().overflow).toEqual([]);
  });

  it('keeps gaps and counters at least one stroke wide, or as wide as drawn', () => {
    expect(S.once().clearance).toEqual([]);
  });

  it('parses --icon-roundness values to 0..1', () => {
    expect(roundnessFromCSS(' 0.25 ')).toBe(0.25);
    expect(roundnessFromCSS('2')).toBe(1);
    expect(roundnessFromCSS(-1)).toBe(0);
    expect(roundnessFromCSS('')).toBeUndefined();
    expect(() => renderIcon({icon: icon(fixture()), roundness: NaN})).toThrow(
      TypeError,
    );
  });
});

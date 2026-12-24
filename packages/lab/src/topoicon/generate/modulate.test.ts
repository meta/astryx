// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file modulate.test.ts
 * @input Small hand-drawn paths (a ring, discs, frame-edge shapes, a sliver)
 * @output Tests the weight modulation, point deltas and variant materialization
 * @position Internal to Lab; colocated test for modulate.ts,
 *   pointDeltaEncode.ts and variantBuild.ts
 *
 * The modulation must keep the anchor's point structure, keep ink inside
 * the frame, and let a drawn master round-trip through a point delta.
 */

import {describe, expect, it} from 'vitest';

import * as M from './modulate';
import * as PD from './pointDeltaEncode';
import * as TV from './variantBuild';
import type {ExactPath} from '../format/types';

const RING: ExactPath[] = [{rule: 'nonzero', d: 'M4 4H20V20H4Z M8 8V16H16V8Z'}];
const DISC: ExactPath[] = [
  {rule: 'nonzero', d: 'M12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12z'},
];
const CUBIC_DISC: ExactPath[] = [
  {
    rule: 'nonzero',
    d: 'M12 6c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6 2.69-6 6-6z',
  },
];
const EDGE: ExactPath[] = [{rule: 'nonzero', d: 'M0 8H10V16H0Z'}];

const nums = (d: string): number[] =>
  (d.match(/-?\d*\.?\d+/g) || []).map(Number);
const tokens = (d: string) => PD.exactTokens(d)!.tokens;
const abs = (d: string): number[] =>
  PD.segmentsOf(tokens(d))!.flatMap(s => s.abs);

describe('weight modulation', () => {
  it('parameters: defaults come from the declaration; unknown names are refused; values are clamped', () => {
    const p = M.resolveParams();
    for (const k of Object.keys(M.PARAMS) as M.ModulateParamName[]) {
      expect(p[k], k).toBe(M.PARAMS[k].default);
    }
    expect(() => M.resolveParams({nope: 1})).toThrow(/unknown/);
    expect(M.resolveParams({miterCap: 99}).miterCap).toBe(
      M.PARAMS.miterCap.max,
    );
    expect(
      M.resolveParams({miterCap: 3}, {miterCap: 4}).miterCap,
      'later levels win (set < glyph < theme)',
    ).toBe(4);
    expect(M.deltaForWeight(700)).toBe(
      (((700 - 500) / 100) * M.PARAMS.strokePer100.default) / 2,
    );
  });

  it('delta 0 returns the anchor unchanged', () => {
    for (const paths of [RING, DISC, CUBIC_DISC]) {
      const out = M.weight(paths, 0);
      expect(nums(out[0].d)).toEqual(nums(paths[0].d));
      expect(M.parse(out[0].d).map(s => s.letter)).toEqual(
        M.parse(paths[0].d).map(s => s.letter),
      );
    }
  });

  it('point structure is preserved: same commands and number count at any delta', () => {
    for (const paths of [RING, DISC, CUBIC_DISC]) {
      for (const d of [-0.25, 0.125, 0.5]) {
        const out = M.weight(paths, d);
        expect(M.parse(out[0].d).map(s => s.letter)).toEqual(
          M.parse(paths[0].d).map(s => s.letter),
        );
        expect(nums(out[0].d).length).toBe(nums(paths[0].d).length);
      }
    }
  });

  it('a stroke ring widens by delta on each side (outer grows, hole shrinks)', () => {
    const out = M.weight(RING, 0.5, M.resolveParams({frameLock: 0}))[0].d;
    // Outer 16x16 -> 17x17, hole 8x8 -> 7x7.
    expect(out).toContain('M3.5 3.5');
    expect(out).toContain('M8.5 8.5');
  });

  it('arcs and cubic circles keep their shape: the radius changes by delta', () => {
    const arc = M.weight(DISC, 1)[0].d;
    expect(arc.startsWith('M12 5a7 7'), arc).toBe(true);
    const cub = M.weight(CUBIC_DISC, 1)[0].d;
    const n = nums(cub);
    expect(n.slice(0, 2)).toEqual([12, 5]);
    // The relative handle of a quarter circle of radius 7.
    expect(Math.abs(n[2] - 0.5517 * 7) < 0.05, cub).toBe(true);
  });

  it('frame lock: a point on the frame does not move outward', () => {
    const locked = M.weight(EDGE, 0.5)[0].d;
    const free = M.weight(EDGE, 0.5, M.resolveParams({frameLock: 0}))[0].d;
    expect(locked.startsWith('M0 7.5'), locked).toBe(true);
    expect(free.startsWith('M-0.5 7.5'), free).toBe(true);
  });

  it('prepare once, apply many: same result as weight()', () => {
    const prep = M.prepare(CUBIC_DISC);
    for (const d of [-0.3, 0.2]) {
      expect(M.apply(prep, d)).toEqual(M.weight(CUBIC_DISC, d));
    }
  });

  it('heavier weights never push ink past the frame', () => {
    // A disc 0.1u from the right edge, and a curve whose drawn control point sits just outside the frame.
    const nearEdge: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M18 6.1c3.26 0 5.9 2.64 5.9 5.9s-2.64 5.9-5.9 5.9-5.9-2.64-5.9-5.9 2.64-5.9 5.9-5.9z',
      },
    ];
    const ctrl: ExactPath[] = [
      {rule: 'nonzero', d: 'M2 4C-.1 8-.1 16 2 20H6V4z'},
    ];
    const arc: ExactPath[] = [
      {rule: 'nonzero', d: 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20z'},
    ];
    for (const paths of [nearEdge, ctrl, arc]) {
      for (const d of [0.125, 0.25, 0.5]) {
        for (const s of M.parse(M.weight(paths, d)[0].d)) {
          if (s.kind === 'M' || s.kind === 'Z') {
            continue;
          }
          for (let i = 0; i <= 32; i++) {
            const q = M.pointAt(s, i / 32);
            expect(
              q[0] >= -0.11 &&
                q[0] <= 24.0001 &&
                q[1] >= -0.0001 &&
                q[1] <= 24.0001,
              `${paths[0].d} at ${d}: ${q}`,
            ).toBe(true);
          }
        }
      }
    }
    // The inset is a parameter: no point moves past it (a drawn point already beyond it stays).
    const inset = M.weight(nearEdge, 0.5, M.resolveParams({frameInset: 1}))[0]
      .d;
    for (const s of M.parse(inset)) {
      if (s.kind !== 'Z' && s.kind !== 'M') {
        for (let i = 0; i <= 32; i++) {
          expect(M.pointAt(s, i / 32)[0] <= 23.9001, inset).toBe(true);
        }
      }
    }
    const wide = M.weight(
      [
        {
          rule: 'nonzero',
          d: 'M12 6.1c3.26 0 5.9 2.64 5.9 5.9s-2.64 5.9-5.9 5.9-5.9-2.64-5.9-5.9 2.64-5.9 5.9-5.9z',
        },
      ],
      2,
      M.resolveParams({frameInset: 4}),
    )[0].d;
    for (const s of M.parse(wide)) {
      if (s.kind !== 'Z') {
        expect(s.end[0] <= 20.0001 && s.end[0] >= 3.9999, wide).toBe(true);
      }
    }
  });

  it('a round part touching the frame moves inward as a whole and stays round', () => {
    // A corner badge: a disc touching x = 24 and y = 24, with a knockout bar inside it.
    const badge: ExactPath[] = [
      {
        rule: 'evenodd',
        d: 'M18 12c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6 2.69-6 6-6zM17 15h2v4h-2z',
      },
    ];
    const roundness = (segs: M.Segment[]) => {
      const pts: Array<[number, number]> = [];
      for (const s of segs) {
        if (s.kind !== 'M' && s.kind !== 'Z') {
          for (let i = 1; i <= 16; i++) {
            pts.push(M.pointAt(s, i / 16));
          }
        }
      }
      const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length;
      const cy = pts.reduce((a, q) => a + q[1], 0) / pts.length;
      const rs = pts.map(q => Math.hypot(q[0] - cx, q[1] - cy));
      const r = rs.reduce((a, b) => a + b, 0) / rs.length;
      return {
        cx,
        cy,
        r,
        dev: Math.max(...rs.map(x => Math.abs(x - r))) / r,
        max: Math.max(...pts.map(q => Math.max(q[0], q[1]))),
      };
    };
    const secondMove = (segs: M.Segment[]) =>
      segs.findIndex((s, i) => i > 0 && s.kind === 'M');
    for (const d of [0.125, 0.25]) {
      const segs = M.parse(M.weight(badge, d)[0].d);
      const r = roundness(segs.slice(0, secondMove(segs)));
      expect(r.dev < 0.005, `round within 0.5% at ${d}: ${r.dev}`).toBe(true);
      expect(
        Math.abs(r.r - (6 + d)) < 0.02,
        `radius grows by delta: ${r.r}`,
      ).toBe(true);
      expect(r.max <= 24.0001, `inside the frame: ${r.max}`).toBe(true);
      // The knockout moved with the disc: the same offset from the disc centre as drawn.
      const barStart = segs.slice(secondMove(segs))[0].end;
      expect(
        Math.abs(barStart[0] - r.cx - (17 - 18 + d)) < 0.02,
        `bar follows the disc: ${barStart} vs centre ${r.cx}`,
      ).toBe(true);
    }
    // Without round parts the flat clamp flattens the disc at the frame.
    const flat = M.parse(
      M.weight(badge, 0.25, M.resolveParams({roundTolerance: 0}))[0].d,
    );
    expect(roundness(flat.slice(0, secondMove(flat))).dev > 0.005).toBe(true);
  });

  it('a rectangle is not a round part, with sharp or barely rounded corners', () => {
    // The corners of a rectangle are all equally far from its centre.
    const rectangles = {
      sharp: 'M4 10H20V22H4Z',
      'sharp, with a point on each side of every corner':
        'M4 10L4.01 10L19.99 10L20 10L20 10.01L20 21.99L20 22L19.99 22L4.01 22L4 22L4 21.99L4 10.01Z',
      'barely rounded':
        'M4.1 10H19.9A.1 .1 0 0 1 20 10.1V21.9A.1 .1 0 0 1 19.9 22H4.1A.1 .1 0 0 1 4 21.9V10.1A.1 .1 0 0 1 4.1 10Z',
      'a square':
        'M8.1 8H15.9Q16 8 16 8.1V15.9Q16 16 15.9 16H8.1Q8 16 8 15.9V8.1Q8 8 8.1 8Z',
      'closed without Z':
        'M4 10.1A.1 .1 0 0 1 4.1 10H19.9A.1 .1 0 0 1 20 10.1V21.9A.1 .1 0 0 1 19.9 22H4.1A.1 .1 0 0 1 4 21.9',
    };
    for (const [name, d] of Object.entries(rectangles)) {
      const [contour] = M.prepare([{rule: 'nonzero', d}]).paths[0].contours;
      expect(contour.round, name).toBeUndefined();
    }
    const [out] = M.weight([{rule: 'nonzero', d: rectangles.sharp}], 0.25);
    expect(nums(out.d)).toEqual([3.75, 9.75, 20.25, 22.25, 3.75]);
  });

  it('a real circle is a round part, however coarsely it is drawn', () => {
    const polygon = Array.from({length: 24}, (_, i) => {
      const a = (i * Math.PI) / 12;
      return `${18 + 6 * Math.cos(a)} ${18 + 6 * Math.sin(a)}`;
    });
    const circles = {
      'two arcs': 'M18 12A6 6 0 0 1 18 24A6 6 0 0 1 18 12Z',
      'one long arc and its closing line': 'M18 12A6 6 0 1 1 17.9 12.001Z',
      'four curves, with short lines between them':
        'M18.1 12C21.4 12 24 14.7 24 17.9L24 18.1C24 21.4 21.4 24 18.1 24L17.9 24C14.7 24 12 21.4 12 18.1L12 17.9C12 14.7 14.7 12 17.9 12Z',
      'a dot on a grid of 0.1':
        'M7.5 11.2C7.5 10.8 7.8 10.5 8.2 10.5L8.3 10.5C8.7 10.5 9 10.8 9 11.2L9 11.3C9 11.7 8.7 12 8.3 12L8.2 12C7.8 12 7.5 11.7 7.5 11.3Z',
      '24 lines': `M${polygon.join('L')}Z`,
    };
    for (const [name, d] of Object.entries(circles)) {
      const [contour] = M.prepare([{rule: 'nonzero', d}]).paths[0].contours;
      expect(contour.round, name).toBeDefined();
    }
  });

  it('a ring at the frame moves inward with its hole and stays round', () => {
    const ring = 'M18 12A6 6 0 0 1 18 24A6 6 0 0 1 18 12Z';
    const hole = 'M18 14A4 4 0 0 0 18 22A4 4 0 0 0 18 14Z';
    const [out] = M.weight([{rule: 'evenodd', d: ring + hole}], 0.25);
    // The radii change by 0.25, and both circles move by 0.25 on each axis.
    expect(out.d).toBe(
      'M17.75 11.5A6.25 6.25 0 0 1 17.75 24A6.25 6.25 0 0 1 17.75 11.5Z' +
        'M17.75 14A3.75 3.75 0 0 0 17.75 21.5A3.75 3.75 0 0 0 17.75 14Z',
    );
  });

  it.each([
    ['outer edge', 1],
    ['hole', 0],
  ] as const)(
    'corners of the %s do not jump or fold when their radius passes the offset',
    (_, sweep) => {
      const square = (r: number): string => {
        const [a, b] = [6 + r, 18 - r];
        const arc = (x: number, y: number) =>
          `A${r} ${r} 0 0 ${sweep} ${x} ${y}`;
        return sweep
          ? `M${a} 6L${b} 6${arc(18, a)}L18 ${b}${arc(b, 18)}L${a} 18${arc(6, b)}L6 ${a}${arc(a, 6)}Z`
          : `M${a} 6${arc(6, a)}L6 ${b}${arc(a, 18)}L${b} 18${arc(18, b)}L18 ${a}${arc(b, 6)}Z`;
      };
      const frame = 'M1 1H23V23H1Z';
      for (const delta of [-0.25, 0.25]) {
        const reach = (r: number): number => {
          const d = sweep ? square(r) : frame + square(r);
          const [out] = M.weight([{rule: 'evenodd', d}], delta);
          const last = M.parse(out.d.slice(out.d.lastIndexOf('M')));
          return Math.max(
            ...last.flatMap(s =>
              Array.from({length: 9}, (__, i) => {
                const [x, y] = s.kind === 'M' ? s.end : M.pointAt(s, i / 8);
                return x + y;
              }),
            ),
          );
        };
        const side = 18 + (sweep ? delta : -delta);
        expect(reach(0.001)).toBeCloseTo(2 * side, 2);
        for (let r = 0.01; r < 0.4; r += 0.01) {
          expect(
            Math.abs(reach(r) - reach(r - 0.005)),
            `delta ${delta}, radius ${r}`,
          ).toBeLessThan(0.015);
        }
      }
    },
  );

  it('a small corner on the frame edge does not bulge past the frame', () => {
    const d = 'M19.5 9.1L23.917 6.155A.053 .053 0 0 1 24 6.199V16.5H19.5Z';
    const [out] = M.weight([{rule: 'nonzero', d}], 0.1875);
    for (const s of M.parse(out.d)) {
      for (let i = 0; i <= 16; i++) {
        expect(M.pointAt(s, i / 16)[0], out.d).toBeLessThanOrEqual(24.0001);
      }
    }
  });

  it('lighter weights move frame points inward (as drawn light masters do); heavier ones hold them', () => {
    const lighter = M.weight(EDGE, -0.25)[0].d;
    const heavier = M.weight(EDGE, 0.25)[0].d;
    expect(lighter.startsWith('M0.25 8.25'), lighter).toBe(true);
    expect(heavier.startsWith('M0 7.75'), heavier).toBe(true);
  });

  it('a sliver (a tiny loop back to its start point) moves rigidly, so a weight change cannot open it into a spike', () => {
    // A box outline whose drawing starts with a 0.44u out-and-back loop at its corner.
    const box: ExactPath[] = [
      {
        rule: 'evenodd',
        d: 'M6 4s.42.43.44 1c.01-.31-.09-.65-.44-1H18v16H6zM8 6v12h8V6z',
      },
    ];
    const prep = M.prepare(box, M.resolveParams());
    const flagged = prep.paths[0].contours[0].segs.filter(s => s.sliver).length;
    expect(flagged, 'the two loop segments are a sliver').toBe(2);
    const out = M.apply(prep, 0.25)[0].d;
    const loop = (
      out.match(
        /^M([-\d.]+)\s*([-\d.]+)s([-\d.]+)\s*([-\d.]+)\s*([-\d.]+)\s*([-\d.]+)c([-\d.]+)\s*([-\d.]+)\s*([-\d.]+)\s*([-\d.]+)\s*([-\d.]+)\s*([-\d.]+)/,
      ) || []
    )
      .slice(3)
      .map(Number);
    // The relative numbers of the loop are unchanged: it keeps its drawn shape.
    expect(loop, out).toEqual([
      0.42, 0.43, 0.44, 1, 0.01, -0.31, -0.09, -0.65, -0.44, -1,
    ]);
  });
});

describe('point deltas', () => {
  it('decodes to the drawn master exactly, and a near master costs little', () => {
    const master: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M12 4.9c3.4 0 6.1 2.75 6.1 6.1s-2.7 6.15-6.1 6.15S5.9 14.4 5.9 11 8.6 4.9 12 4.9z',
      },
    ];
    const pred = M.weight(CUBIC_DISC, 0.12);
    const bytes = PD.encode(master, pred, CUBIC_DISC, 0);
    expect(bytes).toBeTruthy();
    const back = PD.decode(bytes!, pred, CUBIC_DISC);
    expect(back[0].rule).toBe('nonzero');
    expect(tokens(back[0].d), 'same command tokens and values').toEqual(
      tokens(master[0].d),
    );
    expect(
      bytes!.length < 0.8 * PD.fullBytes(master),
      `${bytes!.length} vs ${PD.fullBytes(master)}`,
    ).toBe(true);
  });

  it('a different spelling (arc vs cubic) and a re-ordered path still decode exactly', () => {
    const a: ExactPath[] = [
      {rule: 'nonzero', d: 'M2 2H8V8H2Z'},
      {
        rule: 'evenodd',
        d: 'M12 6c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6 2.69-6 6-6z',
      },
    ];
    const m: ExactPath[] = [
      {
        rule: 'evenodd',
        d: 'M12 5.88a6.12 6.12 0 1 1 0 12.24A6.12 6.12 0 0 1 12 5.88z',
      },
      {rule: 'nonzero', d: 'M2 2h6v6H2z'},
    ];
    const pred = M.weight(a, 0.12);
    const back = PD.decode(PD.encode(m, pred, a, 0)!, pred, a);
    expect(back.map(p => p.rule)).toEqual(['evenodd', 'nonzero']);
    expect(back.map(p => nums(p.d))).toEqual(m.map(p => nums(p.d)));
    expect(back.map(p => tokens(p.d))).toEqual(m.map(p => tokens(p.d)));
  });

  it('a delta with a tolerance stays within it', () => {
    const master: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M12 4.91c3.4 0 6.11 2.75 6.11 6.1s-2.71 6.15-6.11 6.15S5.89 14.4 5.89 11 8.6 4.91 12 4.91z',
      },
    ];
    const pred = M.weight(CUBIC_DISC, 0.12);
    const exact = PD.encode(master, pred, CUBIC_DISC, 0)!;
    const lossy = PD.encode(master, pred, CUBIC_DISC, 0.02)!;
    expect(lossy.length <= exact.length).toBe(true);
    const back = nums(PD.decode(lossy, pred, CUBIC_DISC)[0].d);
    expect(back.length).toBe(nums(master[0].d).length);
    // Relative numbers accumulate, so compare absolute numbers through the exact tokenizer.
    const e = abs(PD.decode(lossy, pred, CUBIC_DISC)[0].d);
    const f = abs(master[0].d);
    e.forEach((v, i) =>
      expect(Math.abs(v - f[i]) <= 20, `${v} vs ${f[i]}`).toBe(true),
    );
  });

  it('near-exact deltas: the tolerance is a declared parameter (0.02u), in SVG units, and the report gives the largest error', () => {
    expect(PD.PARAMS.deltaTolerance.default).toBe(0.02);
    const master: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M12 4.91c3.4 0 6.11 2.75 6.11 6.1s-2.71 6.15-6.11 6.15S5.89 14.4 5.89 11 8.6 4.91 12 4.91z',
      },
    ];
    const pred = M.weight(CUBIC_DISC, 0.12);
    const dflt = PD.encodeReport(master, pred, CUBIC_DISC)!;
    expect(dflt.toleranceU).toBe(0.02);
    expect(dflt.maxErrorU <= 0.02 + 1e-9, String(dflt.maxErrorU)).toBe(true);
    const exact = PD.encodeReport(master, pred, CUBIC_DISC, 0)!;
    expect(exact.maxErrorU).toBe(0);
    expect(dflt.bytes.length <= exact.bytes.length).toBe(true);
    // A 3-decimal drawing gets the same tolerance in its own (finer) steps.
    const fine: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M12 4.913c3.404 0 6.117 2.751 6.117 6.103s-2.713 6.152-6.117 6.152S5.887 14.4 5.887 11 8.6 4.913 12 4.913z',
      },
    ];
    const r = PD.encodeReport(fine, pred, CUBIC_DISC)!;
    expect(
      r.maxErrorU <= 0.02 + 1e-9 && r.maxErrorU > 0.002,
      String(r.maxErrorU),
    ).toBe(true);
  });

  it('near-exact deltas keep the OUTLINE within the tolerance: an arc near a half circle is coded exactly', () => {
    // Radius 8.01 on a 16u chord: a radius of 7.99 (0.02u off) would move the arc's centre 0.4u.
    const master: ExactPath[] = [
      {rule: 'nonzero', d: 'M4 12a8.01 8.01 0 0 0 16 0z'},
    ];
    const pred: ExactPath[] = [
      {rule: 'nonzero', d: 'M4 12a8.04 8.04 0 0 0 16 0z'},
    ];
    const r = PD.encodeReport(master, pred, [], 0.02)!;
    expect(r.maxErrorU <= 0.02 + 1e-9, String(r.maxErrorU)).toBe(true);
    expect(PD.decode(r.bytes, pred, [])[0].d).toBe(
      'M4 12a8.01 8.01 0 0 0 16 0z',
    );
  });

  it('near-exact deltas use the largest step that keeps the outline in tolerance (quarter-circle corners keep a smaller one)', () => {
    // A rounded square: four quarter-circle corners on 2-decimal coordinates.
    const master: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M6.03 3.01h11.96a3.03 3.03 0 0 1 3.01 3.02v11.94a3.03 3.03 0 0 1-3.01 3.02H6.03a3.03 3.03 0 0 1-3.02-3.02V6.03a3.03 3.03 0 0 1 3.02-3.02z',
      },
    ];
    const pred: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z',
      },
    ];
    const nearExact = PD.encodeReport(master, pred, [], 0.02)!;
    const exact = PD.encodeReport(master, pred, [], 0)!;
    expect(
      nearExact.maxErrorU <= 0.02 + 1e-9,
      String(nearExact.maxErrorU),
    ).toBe(true);
    expect(
      nearExact.bytes.length < exact.bytes.length,
      `${nearExact.bytes.length} < ${exact.bytes.length}`,
    ).toBe(true);
  });
});

describe('materialize', () => {
  it('drawn path, set-default morph, per-variant morph, delta, and the style anchor chain', () => {
    const master600: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M12 5.8c3.4 0 6.2 2.8 6.2 6.2s-2.8 6.2-6.2 6.2-6.2-2.8-6.2-6.2 2.8-6.2 6.2-6.2z',
      },
    ];
    const pred600 = M.weight(CUBIC_DISC, 0.125);
    const icon: {variants: TV.VariantRecords} = {
      variants: {
        outline: {exact: CUBIC_DISC},
        'outline@300': {exact: RING},
        'outline@700': {morphs: [['weight', {delta: 0.2}]]},
        'outline@600': {
          morphs: [['weight', {delta: 0.125}]],
          delta: PD.encode(master600, pred600, CUBIC_DISC, 0)!,
        },
      },
    };
    expect(TV.materialize(icon, {style: 'outline', weight: 300}).source).toBe(
      'drawn',
    );
    expect(TV.materialize(icon, {style: 'outline', weight: 400}).paths).toEqual(
      M.weight(CUBIC_DISC, M.deltaForWeight(400)),
    );
    expect(TV.materialize(icon, {style: 'outline', weight: 700}).paths).toEqual(
      M.weight(CUBIC_DISC, 0.2),
    );
    const d600 = TV.materialize(icon, {style: 'outline', weight: 600});
    expect(d600.source).toBe('delta');
    expect(nums(d600.paths[0].d)).toEqual(nums(master600[0].d));
    // A filled anchor stored as a delta on the base (outline) anchor.
    const filled: ExactPath[] = [
      {
        rule: 'nonzero',
        d: 'M12 6c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6 2.69-6 6-6zm0 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4z',
      },
    ];
    expect(
      PD.encode([{rule: 'nonzero', d: 'M0 0L1 1L2 0z'}], CUBIC_DISC, []),
      'a spelling the decoder cannot rebuild ships drawn',
    ).toBeNull();
    icon.variants.filled = {delta: PD.encode(filled, CUBIC_DISC, [], 0)!};
    const f = TV.materialize(icon, {style: 'filled', weight: 500});
    expect(nums(f.paths[0].d)).toEqual(nums(filled[0].d));
    const f700 = TV.materialize(icon, {style: 'filled', weight: 700});
    expect(f700.paths).toEqual(M.weight(f.paths, M.deltaForWeight(700)));
  });
});

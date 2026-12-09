// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sharpDraft.test.ts
 * @input The Lucide test model fixture
 * @output Tests that the sharp draft squares only corner arcs
 * @position Internal to Lab; colocated test for sharpDraft.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

import {decodeModel, parse} from './decoder';
import {classify} from './roles';
import {draft} from './sharpDraft';
import type {Master, Surface} from './types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const M = decodeModel(
  parse(
    new Uint8Array(
      fs.readFileSync(path.join(HERE, '__fixtures__', 'lucide-tests.bin')),
    ),
  ),
  {lazy: true},
);
const outline = (n: string): Master => M.icons[n].variants.outline as Master;
const moved = (a: {surfaces: Surface[]}, b: {surfaces: Surface[]}): number =>
  a.surfaces.reduce(
    (m, s, i) =>
      Math.max(
        m,
        ...s.outer.map((p, j) =>
          Math.hypot(
            p[0] - b.surfaces[i].outer[j][0],
            p[1] - b.surfaces[i].outer[j][1],
          ),
        ),
      ),
    0,
  );

describe('sharp draft', () => {
  it('a rounded square gets square corners', () => {
    const kinds = classify(outline('square'), {
      stroke: 2,
    }).surfaces[0].arcs[0].map(a => a.kind);
    expect(kinds).toEqual(['corner', 'corner', 'corner', 'corner']);
    expect(moved(draft(outline('square')), outline('square'))).toBeGreaterThan(
      0.3,
    );
  });

  it('intrinsic arcs keep their curvature (a circle, a shackle)', () => {
    expect(moved(draft(outline('circle')), outline('circle'))).toBe(0);
    // The shackle (everything above the body) does not move when the body squares.
    const m = outline('lock-open'),
      d = draft(m, 1);
    const top = m.surfaces[0].outer
      .map((p, j) => [p, d.surfaces[0].outer[j]] as const)
      .filter(([p]) => p[1] < 9);
    expect(top.length).toBeGreaterThan(10);
    expect(
      Math.max(...top.map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1]))),
    ).toBe(0);
  });

  it('the draft keeps structure and the frame, and k = 0 changes nothing', () => {
    for (const n of [
      'square',
      'lock',
      'lock-open',
      'folder',
      'calendar',
      'clock',
      'message-circle',
      'credit-card',
    ]) {
      const m = outline(n),
        d = draft(m, 1);
      expect(d.surfaces.length, n).toBe(m.surfaces.length);
      d.surfaces.forEach((s, i) =>
        expect(s.holes.length, n).toBe(m.surfaces[i].holes.length),
      );
      for (const s of d.surfaces) {
        for (const p of s.outer) {
          expect(
            p[0] >= -1e-6 && p[0] <= 24 && p[1] >= -1e-6 && p[1] <= 24,
            n,
          ).toBe(true);
        }
      }
      expect(moved(draft(m, 0), m), n).toBe(0);
    }
  });
});

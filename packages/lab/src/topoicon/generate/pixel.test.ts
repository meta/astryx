// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pixel.test.ts
 * @input The Lucide test model fixture
 * @output Tests the pixel grid: frame, parts, counters, symmetry and stroke
 * @position Internal to Lab; colocated test for pixel.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

import {decodeModel, parse} from '../format/decoder';
import {cellCounters, coverage, pixelate} from './pixel';
import type {Master} from '../format/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const M = decodeModel(
  parse(
    new Uint8Array(
      fs.readFileSync(
        path.join(HERE, '..', '__fixtures__', 'lucide-tests.bin'),
      ),
    ),
  ),
  {lazy: true},
);
const master = (n: string): Master => M.icons[n].variants.outline as Master;
const GRIDS = [8, 10, 12, 16, 24];
const SAMPLE = [
  'bell',
  'eye',
  'star',
  'calendar',
  'lock-open',
  'camera',
  'heart',
  'circle-dot',
];

describe('pixel grid', () => {
  it('output is whole cells inside the frame', () => {
    for (const g of GRIDS) {
      const r = pixelate(master('bell'), {grid: g});
      const size = 24 / g;
      for (const m of r.d.matchAll(/[MHV]([-\d.]+)(?: ([-\d.]+))?/g)) {
        for (const v of [m[1], m[2]].filter(Boolean).map(Number)) {
          expect(v >= 0 && v <= 24, `inside the frame at grid ${g}`).toBe(true);
          expect(
            Math.abs(v / size - Math.round(v / size)) < 1e-6,
            `on the cell grid at grid ${g}`,
          ).toBe(true);
        }
      }
    }
  });

  it('every part keeps at least one cell, at every resolution', () => {
    for (const name of SAMPLE) {
      for (const g of GRIDS) {
        const m = master(name),
          r = pixelate(m, {grid: g});
        for (const s of m.surfaces) {
          const pc = coverage([s], g);
          expect(
            pc.some((v, k) => v > 0 && r.cells[k] === 1),
            `${name} at ${g}: a part vanished`,
          ).toBe(true);
        }
      }
    }
  });

  it('counters stay open from 10 cells up', () => {
    for (const name of [
      'eye',
      'camera',
      'circle-dot',
      'calendar',
      'lock-open',
    ]) {
      for (const g of [10, 12, 16, 24]) {
        expect(
          cellCounters(pixelate(master(name), {grid: g}).cells, g),
          `${name} at ${g}: counter closed`,
        ).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('a mirror-symmetric glyph stays symmetric', () => {
    for (const name of ['heart', 'bell', 'circle-dot']) {
      for (const g of GRIDS) {
        const r = pixelate(master(name), {grid: g});
        expect(r.symmetric, `${name} detected as symmetric`).toBe(true);
        for (let row = 0; row < g; row++) {
          for (let c = 0; c < g; c++) {
            expect(r.cells[row * g + c]).toBe(r.cells[row * g + g - 1 - c]);
          }
        }
      }
    }
  });

  it('the threshold follows the stroke, so a thinner stroke stays visible', () => {
    const count = (cells: Uint8Array): number =>
      cells.reduce((x, y) => x + y, 0);
    for (const name of SAMPLE) {
      const a = pixelate(master(name), {grid: 12, stroke: 2}),
        b = pixelate(master(name), {grid: 12, stroke: 1.2});
      expect(
        count(a.cells) <= count(b.cells) + 2,
        `${name}: a thinner stroke should not be lighter by much`,
      ).toBe(true);
    }
  });
});

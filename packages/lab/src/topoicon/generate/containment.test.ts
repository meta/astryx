// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file containment.test.ts
 * @input The Lucide test model
 * @output Checks containment and pixel precision, the last geometric stage of every render
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {applyMatrix, containBounds, masterBounds, renderIcon} from './renderer';
import {V3, fixtureBytes, masterOf} from '../__tests__/harness';

const M = V3.decodeModel(V3.parse(fixtureBytes('lucide-tests.bin')), {
  lazy: true,
});
const NAMES = Object.keys(M.icons);
const EPSILON = 1e-6;

describe('containment', () => {
  it('keeps every generated variant inside the safe area (every test icon, weights and sizes)', () => {
    let n = 0;
    for (const name of NAMES) {
      for (const weight of [-0.5, 0.5]) {
        for (const size of [12, 16, 24]) {
          const r = renderIcon({
            icon: M.icons[name],
            variant: 'outline',
            weight,
            size,
          });
          if (!r.bounds) {
            continue;
          }
          n++;
          const [x0, y0, x1, y1] = r.bounds;
          expect(
            x0 >= -EPSILON &&
              y0 >= -EPSILON &&
              x1 <= 24 + EPSILON &&
              y1 <= 24 + EPSILON,
            `${name} weight ${weight} at ${size}px: ${r.bounds.join(',')}`,
          ).toBe(true);
        }
      }
    }
    expect(n).toBeGreaterThan(400);
  });

  it('keeps a safe margin when one is asked for', () => {
    for (const name of ['bell', 'calendar', 'house', 'square', 'circle']) {
      const r = renderIcon({
        icon: M.icons[name],
        variant: 'outline',
        weight: 0.5,
        size: 24,
        safeMargin: 1.5,
      });
      for (const v of r.bounds || []) {
        expect(
          v >= 1.5 - EPSILON && v <= 22.5 + EPSILON,
          `${name}: ${(r.bounds || []).join(',')}`,
        ).toBe(true);
      }
    }
  });

  it('puts an outer edge on each axis on the pixel grid below 24px', () => {
    for (const name of NAMES) {
      for (const size of [12, 16, 20]) {
        const r = renderIcon({
          icon: M.icons[name],
          variant: 'outline',
          weight: 0.25,
          size,
        });
        if (!r.bounds) {
          continue;
        }
        const px = 24 / size;
        const [x0, y0, x1, y1] = r.bounds;
        const onGrid = (v: number) =>
          Math.abs(v / px - Math.round(v / px)) < 1e-4;
        // One outer edge per axis is on the grid: the nearer one, or either with equal margins.
        expect(
          onGrid(x0) || onGrid(x1),
          `${name} at ${size}px: x edges ${x0}, ${x1}`,
        ).toBe(true);
        expect(
          onGrid(y0) || onGrid(y1),
          `${name} at ${size}px: y edges ${y0}, ${y1}`,
        ).toBe(true);
      }
    }
  });

  it('leaves a glyph inside the frame unchanged at 24px, moves or scales one that overflows, and flags a large shrink', () => {
    const bell = masterOf(M.icons.bell);
    expect(containBounds(masterBounds(bell), 24, 0).matrix).toBeNull();
    const big = applyMatrix(bell, [1.4, 0, 0, 1.4, -4.8, -4.8]);
    const c = containBounds(masterBounds(big), 24, 0);
    expect(c.matrix && c.scale < 1).toBeTruthy();
    const placed = applyMatrix(big, c.matrix || []);
    for (const v of masterBounds(placed)) {
      expect(v >= -EPSILON && v <= 24 + EPSILON).toBe(true);
    }
    expect(c.flag && /drawn master/.test(c.flag)).toBeTruthy();
  });

  it('can be turned off for tooling', () => {
    const r = renderIcon({
      icon: M.icons.bell,
      variant: 'outline',
      weight: 0.25,
      size: 16,
      containment: false,
    });
    expect(r.containment).toBeNull();
  });
});

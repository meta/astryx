// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file liveArea.test.ts
 * @input The Lucide test model
 * @output Checks that below 24px the drawing grows as drawn small masters do
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {
  type LiveAreaMode,
  type RenderResult,
  liveAreaFactor,
  renderIcon,
} from './renderer';
import {V3, fixtureBytes} from '../__tests__/harness';

const M = V3.decodeModel(V3.parse(fixtureBytes('lucide-tests.bin')), {
  lazy: true,
});
const box = (r: RenderResult) => {
  const [x0, y0, x1, y1] = r.bounds || [0, 0, 0, 0];
  return {w: x1 - x0, h: y1 - y0};
};
const render = (name: string, size: number, liveArea?: LiveAreaMode | false) =>
  renderIcon({icon: M.icons[name], variant: 'outline', size, liveArea});

describe('small-size live area', () => {
  it('follows the measured sizes with its growth factor', () => {
    expect(liveAreaFactor(12)).toBe(1.2);
    expect(liveAreaFactor(16)).toBe(1.143);
    expect(liveAreaFactor(20)).toBe(1.111);
    expect(liveAreaFactor(24)).toBe(1);
    expect(liveAreaFactor(32)).toBe(1);
    expect(liveAreaFactor(14) < 1.2 && liveAreaFactor(14) > 1.143).toBe(true);
  });

  it('grows a small glyph by 1.2 at 12px with its aspect kept, and leaves 24px unchanged', () => {
    const small = Object.keys(M.icons).find(n => {
      const r = render(n, 24, false);
      if (!r.bounds) {
        return false;
      }
      const b = box(r);
      return b.w < 15 && b.h < 15 && b.w > 8 && b.h > 8;
    });
    expect(small, 'a small Lucide glyph').toBeTruthy();
    const name = small as string;
    const off = box(render(name, 12, false));
    const on = box(render(name, 12));
    // Within the half-pixel snap and quarter-pixel edge trim of containment (2u per px at 12px).
    expect(
      Math.abs(on.w - off.w * 1.2) <= 1.0 &&
        Math.abs(on.h - off.h * 1.2) <= 1.0,
      `${name}: ${off.w}x${off.h} -> ${on.w}x${on.h}`,
    ).toBe(true);
    expect(render('bell', 24).svg).toBe(render('bell', 24, false).svg);
  });

  it('stops a wide glyph at the frame; only short-axis grows the short axis further', () => {
    const wide = Object.keys(M.icons).find(n => {
      const r = render(n, 24, false);
      if (!r.bounds) {
        return false;
      }
      const b = box(r);
      return b.w > 21 && b.h < 14;
    });
    expect(wide, 'a wide Lucide glyph').toBeTruthy();
    const name = wide as string;
    const uni = box(render(name, 12));
    const axis = box(render(name, 12, 'short-axis'));
    const off = box(render(name, 12, false));
    expect(uni.w <= 24 + 1e-6 && axis.w <= 24 + 1e-6, 'inside the frame').toBe(
      true,
    );
    expect(
      Math.abs(uni.h / uni.w - off.h / off.w),
      'uniform keeps the aspect',
    ).toBeLessThan(0.02);
    expect(axis.h, 'short-axis grows the short axis further').toBeGreaterThan(
      uni.h,
    );
  });

  it('keeps every test glyph inside the frame at 12 and 16px', () => {
    for (const n of Object.keys(M.icons)) {
      for (const size of [12, 16]) {
        const r = render(n, size);
        for (const v of r.bounds || []) {
          expect(v >= -1e-6 && v <= 24 + 1e-6, `${n} at ${size}px`).toBe(true);
        }
      }
    }
  });
});

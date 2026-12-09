// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file renderer.test.ts
 * @input The Lucide test model
 * @output Contract tests of renderIcon and of a morph between two masters
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {frameAt, prepareMorph} from '../motion/animator';
import {inkArea, renderIcon} from './renderer';
import {lucideModel, masterOf} from '../__tests__/harness';

const lucide = lucideModel();

describe('renderIcon', () => {
  it('emits an svg sized to the request on the 24u grid', () => {
    const r = renderIcon({
      variant: 'outline',
      icon: lucide.icons.heart,
      size: 20,
    });
    expect(r.svg).toMatch(/^<svg[^>]*viewBox="0 0 24 24"/);
    expect(r.svg).toMatch(/width="20"/);
    expect(r.svg).toMatch(/height="20"/);
    expect(r.warnings).toEqual([]);
  });

  it('clamps the weight to the topology cap and reports the cap', () => {
    const icon = lucide.icons.heart;
    const cap = masterOf(icon).critical?.delta_max_u as number;
    const r = renderIcon({variant: 'outline', icon, weight: cap + 5, size: 24});
    expect(r.delta).toBeLessThanOrEqual(cap);
    expect(r.deltaCapped).toBe(true);
    expect(r.warnings.some(w => /clamped/.test(w))).toBe(true);
  });

  it('changes the geometry when the weight changes', () => {
    const icon = lucide.icons.heart;
    const a = renderIcon({variant: 'outline', icon, weight: 0, size: 24});
    const b = renderIcon({variant: 'outline', icon, weight: 0.3, size: 24});
    expect(a.svg).not.toBe(b.svg);
    expect(Math.abs(b.delta - 0.3)).toBeLessThan(1e-9);
  });

  it('renders a master without critical values unchanged and warns that weight is inert', () => {
    const icon = lucide.icons.heart;
    expect(masterOf(icon, 'filled').critical).toBeNull();
    const a = renderIcon({variant: 'filled', icon, weight: 0, size: 24});
    const b = renderIcon({variant: 'filled', icon, weight: 0.5, size: 24});
    expect(a.svg).toBe(b.svg);
    expect(b.warnings.length).toBeGreaterThan(0);
  });

  it('falls back to outline with a warning for a variant the icon does not ship', () => {
    const name = Object.keys(lucide.icons).find(
      n => !lucide.icons[n].variants.filled,
    ) as string;
    const r = renderIcon({
      variant: 'filled',
      icon: lucide.icons[name],
      size: 24,
    });
    expect(r.variant).toBe('outline');
    expect(r.requestedVariant).toBe('filled');
    expect(r.warnings.some(w => /fell back to outline/.test(w))).toBe(true);
  });

  it('rejects a degenerate transform matrix', () => {
    expect(() =>
      renderIcon({
        variant: 'outline',
        icon: lucide.icons.heart,
        transform: [1, 0, 2, 0, 0, 0],
      }),
    ).toThrow(RangeError);
  });

  it('keeps the surface and hole structure under an invertible transform', () => {
    const r = renderIcon({
      variant: 'outline',
      icon: lucide.icons.home,
      transform: [0.866, 0.5, -0.5, 0.866, 3.2, -2.8],
    });
    const plain = renderIcon({variant: 'outline', icon: lucide.icons.home});
    expect(r.surfaces).toBe(plain.surfaces);
    expect(r.holes).toBe(plain.holes);
  });
});

describe('morph', () => {
  it('reproduces both masters at the endpoints', () => {
    const a = masterOf(lucide.icons.heart);
    const b = masterOf(lucide.icons.heart, 'filled');
    const plan = prepareMorph(a, b);
    // Endpoints are resampled loops, so compare ink area, not point lists.
    const close = (x: number, y: number) => Math.abs(x - y) / y < 0.01;
    expect(close(inkArea(frameAt(plan, 0)), inkArea(a))).toBe(true);
    expect(close(inkArea(frameAt(plan, 1)), inkArea(b))).toBe(true);
  });
});

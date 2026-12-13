// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file smallSizeGate.test.ts
 * @input The Lucide test model
 * @output Checks that below 24px an icon keeps the parts of the 24px drawing
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {type RenderOptions, renderIcon} from './renderer';
import {lucideModel} from '../__tests__/harness';

const lucide = lucideModel();

/** One M per contour. */
function parts(svg: string): number {
  return (svg.match(/M/g) || []).length;
}

describe('small-size topology gate', () => {
  it('keeps the dot of alert-circle at 12px', () => {
    const icon = lucide.icons['alert-circle'];
    const at24 = renderIcon({icon, size: 24});
    const at12 = renderIcon({icon, size: 12});
    expect(parts(at12.svg), 'same contours as the 24px drawing').toBe(
      parts(at24.svg),
    );
    expect(at12.deadFeatures.length).toBe(0);
    expect(
      at12.keptParts?.length,
      'the kept dot is reported',
    ).toBeGreaterThanOrEqual(1);
    expect(
      at12.warnings.some(w => /small-size: kept/.test(w)),
      'never silent',
    ).toBe(true);
  });

  it('deletes small parts with smallSizeTopology "drop"', () => {
    const icon = lucide.icons['alert-circle'];
    const drop = renderIcon({icon, size: 12, smallSizeTopology: 'drop'});
    expect(drop.deadFeatures.length).toBeGreaterThanOrEqual(1);
    expect(parts(drop.svg)).toBeLessThan(
      parts(renderIcon({icon, size: 24}).svg),
    );
  });

  it('takes minFeaturePx as a parameter: a lower floor keeps nothing to report', () => {
    const icon = lucide.icons['alert-circle'];
    expect(
      renderIcon({icon, size: 12, minFeaturePx: 0.5}).keptParts?.length,
    ).toBe(0);
    expect(
      renderIcon({icon, size: 12, minFeaturePx: 0.5, smallSizeTopology: 'drop'})
        .deadFeatures.length,
    ).toBe(0);
    const bad = {
      icon,
      size: 12,
      smallSizeTopology: 'maybe',
    } as unknown as RenderOptions;
    expect(() => renderIcon(bad)).toThrow(/smallSizeTopology/);
  });

  it('loses no part of any test icon at 12, 16 or 20px by default', () => {
    for (const [name, icon] of Object.entries(lucide.icons)) {
      const full = parts(renderIcon({icon, size: 24}).svg);
      for (const size of [12, 16, 20]) {
        const r = renderIcon({icon, size});
        expect(r.deadFeatures.length, `${name} at ${size}px`).toBe(0);
        expect(parts(r.svg), `${name} at ${size}px`).toBe(full);
      }
    }
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file invariants.test.ts
 * @input The Lucide test model
 * @output Checks generation invariants over every test icon
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {
  frameOverflow,
  lucideModel,
  masterOf,
  render,
} from '../__tests__/harness';

const model = lucideModel();
const names = Object.keys(model.icons);

describe('generation invariants', () => {
  it('keeps every surface and hole at a capped weight', () => {
    let checked = 0;
    for (const n of names) {
      const icon = model.icons[n];
      if (!masterOf(icon).critical) {
        continue;
      }
      const plain = render(icon, {weight: 0});
      // Far above every cap.
      const heavy = render(icon, {weight: 1});
      expect(heavy.surfaces, `${n} surfaces`).toBe(plain.surfaces);
      expect(heavy.holes, `${n} holes`).toBe(plain.holes);
      checked++;
    }
    expect(checked).toBeGreaterThan(70);
  });

  it('keeps generated heavy weights inside the 24x24 frame', () => {
    const over = names.filter(
      n => frameOverflow(render(model.icons[n], {weight: 0.5}).loops) > 0.01,
    );
    expect(over).toEqual([]);
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file animator.test.ts
 * @input The Lucide test model
 * @output Tests that morph endpoints reproduce both masters
 * @position Internal to Lab; colocated test for animator.ts
 *
 * Endpoints are resampled loops, so the test compares ink area, not point lists.
 */

import {describe, expect, it} from 'vitest';

import {lucideModel} from '../__tests__/harness';
import {frameAt, prepareMorph} from './animator';
import {inkArea} from '../generate/renderer';
import type {Master} from '../format/types';

function master(name: string, variant: string): Master {
  const v = lucideModel().icons[name].variants[variant];
  if (!('surfaces' in v)) {
    throw new Error(`${name}/${variant} is not a master`);
  }
  return v;
}

describe('animator', () => {
  it('morph endpoints reproduce both masters', () => {
    const a = master('heart', 'outline');
    const b = master('heart', 'filled');
    const plan = prepareMorph(a, b);
    const close = (x: number, y: number): boolean => Math.abs(x - y) / y < 0.01;
    expect(close(inkArea(frameAt(plan, 0)), inkArea(a)), 'start ink area').toBe(
      true,
    );
    expect(close(inkArea(frameAt(plan, 1)), inkArea(b)), 'end ink area').toBe(
      true,
    );
  });
});

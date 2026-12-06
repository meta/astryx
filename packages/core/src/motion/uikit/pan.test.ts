// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pan.test.ts
 * @input Uses vitest over the constants table and pan.ts
 * @output The pan's begin travel has one source: the constants table's `pan`
 *   entry reads pan.ts
 * @position Unit tests of packages/core/src/motion/uikit/pan.ts
 */

import {describe, expect, it} from 'vitest';

import {UIKIT_GESTURES} from './gestures';
import {PAN_HYSTERESIS_PX} from './pan';

describe('pan.ts', () => {
  it('is the one source of the pan hysteresis the constants table names', () => {
    expect(PAN_HYSTERESIS_PX).toBe(10);
    expect(UIKIT_GESTURES.pan.hysteresis.value).toBe(PAN_HYSTERESIS_PX);
  });
});

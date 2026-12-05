// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pressScaleHold.test.ts
 * @input holdPressScaleAtRest
 * @output Tests that a release runs once, so a second release from one
 *   holder leaves another holder's hold in place
 * @position Testing; validates pressScaleHold.ts
 */

import {expect, it} from 'vitest';
import {holdPressScaleAtRest} from './pressScaleHold';

const SCALE = '--_astryx-press-scale';

it('runs a release once', () => {
  const control = document.createElement('button');
  const first = holdPressScaleAtRest(control);
  const second = holdPressScaleAtRest(control);
  first();
  first();
  expect(control.style.getPropertyValue(SCALE)).toBe('1');
  second();
  expect(control.style.getPropertyValue(SCALE)).toBe('');
});

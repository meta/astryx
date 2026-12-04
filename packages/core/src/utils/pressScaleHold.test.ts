// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pressScaleHold.test.ts
 * @input holdPressScaleAtRest
 * @output Tests that the hold is counted and that a release runs once
 * @position Testing; validates pressScaleHold.ts
 */

import {expect, it} from 'vitest';
import {holdPressScaleAtRest} from './pressScaleHold';

const SCALE = '--_astryx-press-scale';

it('keeps the press scale at 1 until the last holder releases', () => {
  const control = document.createElement('button');
  const first = holdPressScaleAtRest(control);
  const second = holdPressScaleAtRest(control);
  expect(control.style.getPropertyValue(SCALE)).toBe('1');
  first();
  expect(control.style.getPropertyValue(SCALE)).toBe('1');
  second();
  expect(control.style.getPropertyValue(SCALE)).toBe('');
});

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

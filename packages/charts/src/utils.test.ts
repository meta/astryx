// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file utils.test.ts
 * @input The x helpers in utils.ts and literal d3 scales
 * @output Tests for which raw x values have a position on a continuous scale
 * @position Colocated test for utils.ts
 */

import {describe, it, expect} from 'vitest';
import {scaleBand, scaleLinear} from 'd3-scale';
import {continuousXValue, isMissingX, xPixel} from './utils';

const MISSING: ReadonlyArray<[string, unknown]> = [
  ['null', null],
  ['undefined', undefined],
  ['true', true],
  ['false', false],
  ['an empty string', ''],
  ['a space', ' '],
  ['a tab and a newline', '\t\n'],
  ['a non-breaking space', '\u00a0'],
];

describe('isMissingX', () => {
  it.each(MISSING)('treats %s as missing', (_, raw) => {
    expect(isMissingX(raw)).toBe(true);
  });

  it.each([
    ['0', 0],
    ['a number', 3],
    ['NaN', Number.NaN],
    ['a Date', new Date(5)],
    ['a numeric string', '7'],
    ['a category string', 'Mon'],
  ] as const)('does not treat %s as missing', (_, raw) => {
    expect(isMissingX(raw)).toBe(false);
  });
});

describe('continuousXValue', () => {
  it.each(MISSING)('gives %s no value', (_, raw) => {
    expect(continuousXValue(raw)).toBeNaN();
  });

  it('converts numbers, Dates, numeric strings and BigInts', () => {
    expect(continuousXValue(0)).toBe(0);
    expect(continuousXValue(3.5)).toBe(3.5);
    expect(continuousXValue(new Date(5))).toBe(5);
    expect(continuousXValue('7')).toBe(7);
    expect(continuousXValue(' 9 ')).toBe(9);
    expect(continuousXValue(BigInt(4))).toBe(4);
  });

  it('gives a non-numeric string, a non-finite number or an invalid Date no value', () => {
    for (const raw of ['Mon', Number.NaN, Infinity, -Infinity, new Date(NaN)]) {
      expect(continuousXValue(raw)).toBeNaN();
    }
  });
});

describe('xPixel', () => {
  // 0..10 maps to 0..100 px.
  const linear = scaleLinear().domain([0, 10]).range([0, 100]);

  it.each(MISSING)('places no row whose x is %s on a linear scale', (_, x) => {
    expect(xPixel({x}, 'x', linear)).toBeNaN();
  });

  it('places numbers, Dates and numeric strings on a linear scale', () => {
    expect(xPixel({x: 3}, 'x', linear)).toBe(30);
    expect(xPixel({x: new Date(5)}, 'x', linear)).toBe(50);
    expect(xPixel({x: '7'}, 'x', linear)).toBe(70);
  });

  it('keeps the band branch: a missing x names a category', () => {
    // Two 50px bands: 'a' is centered at 25 and 'null' at 75.
    const band = scaleBand().domain(['a', 'null']).range([0, 100]);
    expect(xPixel({x: 'a'}, 'x', band)).toBe(25);
    expect(xPixel({x: null}, 'x', band)).toBe(75);
  });
});

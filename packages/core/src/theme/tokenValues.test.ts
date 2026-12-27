// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {evaluateColorFunctions, resolveXDSTokenValue} from './tokenValues';

describe('resolveXDSTokenValue', () => {
  it('resolves light-dark() with nested functions and case-insensitive name', () => {
    expect(
      resolveXDSTokenValue(
        'light-dark(rgba(0, 0, 0, 0.5), rgba(255, 255, 255, 0.5))',
        'light',
      ),
    ).toBe('rgba(0, 0, 0, 0.5)');
    expect(
      resolveXDSTokenValue(
        'light-dark(rgba(0, 0, 0, 0.5), rgba(255, 255, 255, 0.5))',
        'dark',
      ),
    ).toBe('rgba(255, 255, 255, 0.5)');
    expect(resolveXDSTokenValue('LIGHT-DARK(#000, #fff)', 'dark')).toBe('#fff');
  });

  it('preserves compound values that start with light-dark() and end with a paren', () => {
    const withVar = 'light-dark(#000, #fff) var(--x)';
    expect(resolveXDSTokenValue(withVar, 'light')).toBe(withVar);
    expect(resolveXDSTokenValue(withVar, 'dark')).toBe(withVar);

    const multiple = 'light-dark(#000, #fff), light-dark(#111, #222)';
    expect(resolveXDSTokenValue(multiple, 'light')).toBe(multiple);
    expect(resolveXDSTokenValue(multiple, 'dark')).toBe(multiple);
  });

  it('preserves light-dark() calls with more than two arguments', () => {
    const threeArgs = 'light-dark(#000, #fff, #f00)';
    expect(resolveXDSTokenValue(threeArgs, 'light')).toBe(threeArgs);
    expect(resolveXDSTokenValue(threeArgs, 'dark')).toBe(threeArgs);
  });
});

describe('evaluateColorFunctions', () => {
  it('preserves color-mix() with malformed percentages instead of emitting NaN', () => {
    const dotPercent = 'color-mix(in srgb, #000000 .%, #FFFFFF)';
    expect(evaluateColorFunctions(dotPercent)).toBe(dotPercent);

    const multiDotPercent = 'color-mix(in srgb, #000000 1.2.3%, #FFFFFF)';
    expect(evaluateColorFunctions(multiDotPercent)).toBe(multiDotPercent);
  });

  it('preserves color-mix() with out-of-range percentages', () => {
    const over100 = 'color-mix(in srgb, #000000 120%, #FFFFFF)';
    expect(evaluateColorFunctions(over100)).toBe(over100);

    const over100Both = 'color-mix(in srgb, #000000 120%, #FFFFFF 20%)';
    expect(evaluateColorFunctions(over100Both)).toBe(over100Both);

    const negative = 'color-mix(in srgb, #000000 -10%, #FFFFFF)';
    expect(evaluateColorFunctions(negative)).toBe(negative);
  });

  it('preserves color-mix() calls with more than two color arguments', () => {
    const threeColors = 'color-mix(in srgb, #000000, #FFFFFF, #FF0000)';
    expect(evaluateColorFunctions(threeColors)).toBe(threeColors);
  });

  it('supports CSS Color 5 leading percentages', () => {
    expect(
      evaluateColorFunctions('color-mix(in srgb, 25% #000000, #FFFFFF)'),
    ).toBe('#BFBFBF');
    expect(
      evaluateColorFunctions('color-mix(in srgb, #000000, 75% #FFFFFF)'),
    ).toBe('#BFBFBF');
  });

  it('ignores identifier-prefixed and quoted color-mix() text while matching COLOR-MIX()', () => {
    const prefixed = 'my-color-mix(in srgb, #000000, #FFFFFF)';
    expect(evaluateColorFunctions(prefixed)).toBe(prefixed);

    const quoted = '"color-mix(in srgb, #000000, #FFFFFF)"';
    expect(evaluateColorFunctions(quoted)).toBe(quoted);

    expect(evaluateColorFunctions('COLOR-MIX(IN SRGB, #000000, #FFFFFF)')).toBe(
      '#808080',
    );
  });

  it('preserves original casing when an unsupported color-mix() is kept', () => {
    const oklab = 'COLOR-MIX(in oklab, #000000, #FFFFFF)';
    expect(evaluateColorFunctions(oklab)).toBe(oklab);
  });

  it('keeps representative valid color-mix() behavior', () => {
    expect(
      evaluateColorFunctions('color-mix(in srgb, #000000 20%, transparent)'),
    ).toBe('rgba(0, 0, 0, 0.2)');
    expect(
      evaluateColorFunctions(
        'color-mix(in srgb, color-mix(in srgb, #000000, #FFFFFF), #FFFFFF)',
      ),
    ).toBe('#C0C0C0');
    expect(
      evaluateColorFunctions('color-mix(in oklab, #000000, #FFFFFF)'),
    ).toBe('color-mix(in oklab, #000000, #FFFFFF)');
  });
});

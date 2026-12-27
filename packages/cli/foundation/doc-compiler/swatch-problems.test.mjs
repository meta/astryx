// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A tag on a token the generated table could not resolve in a mode is a
 * problem tag in that mode, with the generator's reason, so the docs tests
 * and the docsite build fail on it. The table is replaced here with one that
 * holds such a token, as a theme token in relative color syntax would make.
 */

import {describe, expect, it, vi} from 'vitest';

vi.mock('./swatch-colors.generated.mjs', () => ({
  SWATCH_COLORS: {'--color-half': ['#FFFFFF', null]},
  SWATCH_COLOR_PROBLEMS: {
    '--color-relative': {
      light:
        '"oklch(from #0171E3 l c h)" uses relative color syntax, which the swatch resolver does not support',
      dark: '"oklch(from #0171E3 l c h)" uses relative color syntax, which the swatch resolver does not support',
    },
    '--color-half': {
      dark: '"rgb(from red r g b)" uses relative color syntax, which the swatch resolver does not support',
    },
  },
}));

const {renderSwatches, swatchProblemsIn} = await import('./swatch.mjs');

describe('a tag on a token the table could not resolve', () => {
  it('is a problem tag that names the reason, and reads as written', () => {
    const text = 'Fill {@swatch --color-relative light}.';
    expect(swatchProblemsIn(text)).toEqual([
      {
        written: '{@swatch --color-relative light}',
        problem:
          '--color-relative does not resolve to one color in light mode ("oklch(from #0171E3 l c h)" uses relative color syntax, which the swatch resolver does not support)',
      },
    ]);
    expect(renderSwatches(text)).toBe(text);
  });

  it('fails only in the mode that does not resolve', () => {
    expect(swatchProblemsIn('{@swatch --color-half light}')).toEqual([]);
    expect(renderSwatches('{@swatch --color-half light}')).toBe('#FFFFFF');
    expect(
      swatchProblemsIn('{@swatch --color-half dark}').map(p => p.problem),
    ).toEqual([expect.stringContaining('in dark mode')]);
  });
});

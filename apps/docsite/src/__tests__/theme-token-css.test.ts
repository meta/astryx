// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file themeTokenCss: a theme's token as CSS that holds both modes, its
 * `var()` references resolved through the same theme. The expected values
 * come from the fixture themes below, written by hand.
 *
 * Run: pnpm -F @astryxdesign/docsite test
 */

import {describe, expect, it} from 'vitest';
import {themeTokenCss} from '../components/tokens/helpers';

const theme = (tokens: Record<string, string>) => ({tokens});

describe('themeTokenCss', () => {
  it("returns the theme's own value", () => {
    expect(
      themeTokenCss(
        theme({'--color-text-secondary': 'light-dark(#474747, #9e9e9e)'}),
        '--color-text-secondary',
      ),
    ).toBe('light-dark(#474747, #9e9e9e)');
  });

  it('resolves a var() reference through the same theme', () => {
    expect(
      themeTokenCss(
        theme({
          '--text-code-size': 'calc(var(--x-base) * 2)',
          '--x-base': 'var(--x-root)',
          '--x-root': '7px',
        }),
        '--text-code-size',
      ),
    ).toBe('calc(7px * 2)');
  });

  it('keeps a reference the theme does not define, and a cycle', () => {
    expect(
      themeTokenCss(
        theme({'--x-a': 'var(--x-b) var(--x-none)', '--x-b': 'var(--x-a)'}),
        '--x-a',
      ),
    ).toBe('var(--x-a) var(--x-none)');
  });

  it("falls back to Core's default for a token the theme does not set", () => {
    expect(themeTokenCss(theme({}), '--spacing-2')).not.toBe('');
  });
});

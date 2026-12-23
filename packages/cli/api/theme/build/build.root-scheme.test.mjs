// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file build.root-scheme.test.mjs
 * @input rootColorScheme and generateFamilyCSS
 * @output A theme's page-level color-scheme rule for each kind of theme, and
 *   a family file that writes the two-mode rule once and each one-mode rule.
 * @position Unit test for the theme build's FR16 root rule.
 */

import {describe, expect, it} from 'vitest';
import {rootColorScheme} from './build.mjs';
import {generateFamilyCSS} from './family.mjs';

describe("a theme's page scheme (FR16)", () => {
  it('sets both modes for a theme whose values use light-dark()', () => {
    expect(rootColorScheme('ocean', null, true)).toBe(
      ':root { color-scheme: light dark; }',
    );
  });

  it('sets its one mode, only where html names it, for a one-mode theme', () => {
    expect(rootColorScheme('gothic', ['dark'], true)).toBe(
      ':root[data-astryx-theme="gothic"] { color-scheme: dark; }',
    );
    expect(rootColorScheme('paper', ['light'], false)).toBe(
      ':root[data-astryx-theme="paper"] { color-scheme: light; }',
    );
  });

  it('sets none for a theme with no light-dark() values and no colorModes', () => {
    expect(rootColorScheme('flat', null, false)).toBe('');
  });

  it('writes the two-mode rule once and each one-mode rule in a family file', () => {
    const member = (
      /** @type {string} */ name,
      /** @type {string} */ rootScheme,
    ) => ({
      theme: {name},
      css: {
        base: '',
        prose: [],
        component: [],
        adaptation: '',
        adaptationProse: '',
        onMedia: '',
        colorScheme: '',
        rootScheme,
      },
    });
    const css = generateFamilyCSS([
      member('ocean', ':root { color-scheme: light dark; }'),
      member('sea', ':root { color-scheme: light dark; }'),
      member(
        'night',
        ':root[data-astryx-theme="night"] { color-scheme: dark; }',
      ),
    ]);
    expect(css.split(':root { color-scheme: light dark; }')).toHaveLength(2);
    expect(css).toContain(
      '@layer astryx-theme {\n  html[data-theme="light"] { color-scheme: light; }\n  html[data-theme="dark"] { color-scheme: dark; }',
    );
    expect(css).toContain(
      '@layer reset {\n  :root { color-scheme: light dark; }\n  :root[data-astryx-theme="night"] { color-scheme: dark; }\n}',
    );
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file loweredScheme.test.ts
 * @input generateLoweredSchemeCSS and generateThemeCSS, with defined themes
 * @output The rules declare a theme's scheme-dependent root and adaptation
 *   tokens again under the probe and no-switch conditions, from the
 *   compiler's own values, so an authored comment or string stays whole;
 *   runtime Theme output ends with them
 * @position Theme compilation unit tests; the browser proof is the CLI's
 *   build.lowered-scheme.browser.test.mjs
 */

import {describe, expect, it} from 'vitest';
import {defineTheme} from './defineTheme';
import {
  SCHEME_PROBE_CONDITION,
  generateLoweredSchemeCSS,
  generateThemeCSS,
} from './generateThemeRules';

const root = (name: string) =>
  `:where(html[data-astryx-theme="${name}"]) > body > *`;

describe('generateLoweredSchemeCSS', () => {
  it('applies only on a lowered page where no switch is defined', () => {
    const css = generateLoweredSchemeCSS(
      defineTheme({
        name: 'lowered-gate',
        tokens: {'--color-accent': 'light-dark(#003366, #99ccff)'},
      }),
    );
    expect(
      css.startsWith(
        `@container ${SCHEME_PROBE_CONDITION} {\n@container not (style(--lightningcss-light) or style(--lightningcss-dark)) {\n`,
      ),
    ).toBe(true);
  });

  it('declares the scheme-dependent root tokens again, and no others', () => {
    const css = generateLoweredSchemeCSS(
      defineTheme({
        name: 'lowered-root',
        tokens: {
          '--color-accent': 'light-dark(#003366, #99ccff)',
          '--color-text-accent': 'var(--color-accent)',
          '--spacing-1': '6px',
        },
      }),
    );
    expect(css).toContain(`${root('lowered-root')} {`);
    expect(css).toContain('--color-accent: light-dark(#003366, #99ccff);');
    expect(css).toContain('--color-text-accent: var(--color-accent);');
    expect(css).not.toContain('--spacing-1');
  });

  it('declares an adaptation token again inside its own condition', () => {
    const css = generateLoweredSchemeCSS(
      defineTheme({
        name: 'lowered-adaptive',
        tokens: {'--color-accent': 'light-dark(#003366, #99ccff)'},
        adaptations: {
          rules: [
            {
              when: {pointer: 'coarse'},
              value: {
                tokens: {'--color-accent': 'light-dark(#dddddd, #444444)'},
              },
            },
          ],
        },
      }),
    );
    expect(css).toMatch(
      /@media [^{]*coarse[^{]*\{\n {2}:where\(html\[data-astryx-theme="lowered-adaptive"\]\) > body > \* \{\n {4}--color-accent: light-dark\(#dddddd, #444444\);/,
    );
  });

  it('declares the status roles an adaptation derives inside its condition', () => {
    const theme = defineTheme({
      name: 'lowered-derived',
      tokens: {'--color-error': 'light-dark(#d1242f, #ff8182)'},
      adaptations: {
        rules: [
          {
            when: {pointer: 'coarse'},
            value: {tokens: {'--color-error': 'light-dark(#7a0000, #ffb3b3)'}},
          },
        ],
      },
    });
    const derived = (css: string) =>
      css
        .slice(css.indexOf('@media'))
        .match(/--color-text-error: ([^;]+);/)?.[1];
    expect(derived(generateLoweredSchemeCSS(theme))).toBeDefined();
    expect(derived(generateLoweredSchemeCSS(theme))).toBe(
      derived(generateThemeCSS(theme).component),
    );
  });

  it('keeps an authored comment with a semicolon whole', () => {
    const css = generateLoweredSchemeCSS(
      defineTheme({
        name: 'lowered-comment',
        tokens: {
          '--color-accent': 'light-dark(#003366, #99ccff) /* brand; v2 */',
          '--color-border': 'light-dark(#cccccc, #333333)',
        },
      }),
    );
    expect(css).toContain(
      '--color-accent: light-dark(#003366, #99ccff) /* brand; v2 */;',
    );
    expect(css).toContain('--color-border: light-dark(#cccccc, #333333);');
    expect(css.split('/*').length).toBe(css.split('*/').length);
  });

  it('still writes its rules beside a string token that holds a brace', () => {
    const css = generateLoweredSchemeCSS(
      defineTheme({
        name: 'lowered-string',
        tokens: {
          '--color-accent': 'light-dark(#003366, #99ccff)',
          '--font-family-body': '"x}y", sans-serif',
        },
      }),
    );
    expect(css).toContain('--color-accent: light-dark(#003366, #99ccff);');
    expect(css).not.toContain('x}y');
  });

  it('emits nothing for a theme with no scheme-dependent token', () => {
    expect(
      generateLoweredSchemeCSS(
        defineTheme({name: 'lowered-none', tokens: {'--spacing-1': '6px'}}),
      ),
    ).toBe('');
  });
});

describe('runtime Theme output', () => {
  it('ends with the lowered-scheme rules, as the theme build writes them', () => {
    const theme = defineTheme({
      name: 'lowered-runtime',
      tokens: {'--color-accent': 'light-dark(#003366, #99ccff)'},
    });
    const {component} = generateThemeCSS(theme);
    expect(component.endsWith(`\n\n${generateLoweredSchemeCSS(theme)}`)).toBe(
      true,
    );
  });
});

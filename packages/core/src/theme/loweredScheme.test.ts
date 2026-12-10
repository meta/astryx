// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file loweredScheme.test.ts
 * @input loweredScheme.ts and generateThemeCSS
 * @output The rules declare a theme's own scheme-dependent tokens again,
 *   each adaptation in its own condition, under the probe condition; runtime
 *   Theme output carries them last
 * @position Theme compilation unit tests; the browser proof is the CLI's
 *   build.lowered-scheme.browser.test.mjs
 */

import {describe, expect, it} from 'vitest';
import {defineTheme} from './defineTheme';
import {generateThemeCSS} from './generateThemeRules';
import {
  SCHEME_PROBE_CONDITION,
  generateLoweredSchemeCSS,
} from './loweredScheme';

const scoped = (body: string, name = 'sea') =>
  `@scope ([data-astryx-theme="${name}"]) to ([data-astryx-theme]) {\n${body}\n}`;

describe('generateLoweredSchemeCSS', () => {
  it('declares only the theme’s own scheme-dependent tokens again', () => {
    const css = scoped(
      ':scope {\n  --color-accent: light-dark(#003366, #99ccff);\n  --spacing-1: 6px;\n}',
    );
    expect(generateLoweredSchemeCSS(css, 'sea')).toBe(
      `@container ${SCHEME_PROBE_CONDITION} {\n` +
        '  :where(html[data-astryx-theme="sea"]) > body > * {\n' +
        '    --color-accent: light-dark(#003366, #99ccff);\n' +
        '  }\n}',
    );
  });

  it('keeps a token that shadows a scheme-dependent Core default or reads one', () => {
    const css = scoped(
      ':scope {\n  --color-text-accent: #123456;\n  --x-local: var(--color-track);\n}',
    );
    const out = generateLoweredSchemeCSS(css, 'sea');
    expect(out).toContain(
      '    --color-text-accent: #123456;\n    --x-local: var(--color-track);\n',
    );
    expect(out).not.toContain(':where(html) > body > *');
  });

  it('wraps an adaptation block in its own condition', () => {
    const css = scoped(
      ':scope {\n  --spacing-1: 6px;\n}\n@media (pointer: coarse) {\n:scope {\n  --color-track: light-dark(#dddddd, #444444);\n}\n}',
    );
    expect(generateLoweredSchemeCSS(css, 'sea')).toContain(
      '  @media (pointer: coarse) {\n  :where(html[data-astryx-theme="sea"]) > body > * {\n    --color-track: light-dark(#dddddd, #444444);\n  }\n  }\n',
    );
  });

  it('emits nothing when no token depends on the scheme', () => {
    expect(
      generateLoweredSchemeCSS(
        scoped(':scope {\n  --spacing-1: 6px;\n}'),
        'sea',
      ),
    ).toBe('');
  });

  it('reads only the named theme’s scope', () => {
    const css = scoped(
      ':scope {\n  --color-accent: light-dark(#003366, #99ccff);\n}',
      'lake',
    );
    expect(generateLoweredSchemeCSS(css, 'sea')).toBe('');
  });
});

describe('runtime Theme output', () => {
  it('ends with the lowered-scheme rules, as the theme build writes them', () => {
    const theme = defineTheme({
      name: 'lowered-runtime',
      tokens: {'--color-accent': 'light-dark(#003366, #99ccff)'},
    });
    const {component} = generateThemeCSS(theme);
    expect(
      component.endsWith(generateLoweredSchemeCSS(component, theme.name)),
    ).toBe(true);
    expect(component).toContain(
      ':where(html[data-astryx-theme="lowered-runtime"]) > body > * {\n    --color-accent: light-dark(#003366, #99ccff);',
    );
  });
});

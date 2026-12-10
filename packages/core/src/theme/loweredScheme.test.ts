// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file loweredScheme.test.ts
 * @input loweredScheme.ts and generateThemeCSS
 * @output The rules declare a theme's own scheme-dependent tokens again, each
 *   adaptation in its own condition, under the probe and no-switch
 *   conditions; runtime Theme output carries them last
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

const ROOT = ':where(html[data-astryx-theme="sea"]) > body > *';
const scoped = (body: string, name = 'sea') =>
  `@scope ([data-astryx-theme="${name}"]) to ([data-astryx-theme]) {\n${body}\n}`;

describe('generateLoweredSchemeCSS', () => {
  it('applies only on a lowered page where no switch is defined', () => {
    const out = generateLoweredSchemeCSS(
      scoped(':scope {\n  --color-accent: light-dark(#003366, #99ccff);\n}'),
      'sea',
    );
    expect(
      out.startsWith(
        `@container ${SCHEME_PROBE_CONDITION} {\n@container not (style(--lightningcss-light) or style(--lightningcss-dark)) {\n`,
      ),
    ).toBe(true);
  });

  it('declares the theme’s own scheme-dependent tokens again, and no others', () => {
    const out = generateLoweredSchemeCSS(
      scoped(
        ':scope {\n  --color-accent: light-dark(#003366, #99ccff);\n  --x-alias: var(--color-accent);\n  --spacing-1: 6px;\n}',
      ),
      'sea',
    );
    expect(out).toContain(
      `${ROOT} { --color-accent: light-dark(#003366, #99ccff); --x-alias: var(--color-accent); }`,
    );
    expect(out).not.toContain('--spacing-1');
  });

  it('wraps an adaptation block in its own condition', () => {
    const out = generateLoweredSchemeCSS(
      scoped(
        '@media (pointer: coarse) {\n:scope {\n  --color-accent: light-dark(#dddddd, #444444);\n}\n}',
      ),
      'sea',
    );
    expect(out).toContain(
      `@media (pointer: coarse) { ${ROOT} { --color-accent: light-dark(#dddddd, #444444); } }`,
    );
  });

  it('emits nothing for a theme with no scheme-dependent token', () => {
    expect(
      generateLoweredSchemeCSS(
        scoped(':scope {\n  --spacing-1: 6px;\n}'),
        'sea',
      ),
    ).toBe('');
  });

  it('reads only the named theme’s scope', () => {
    const out = generateLoweredSchemeCSS(
      scoped(
        ':scope {\n  --color-accent: light-dark(#003366, #99ccff);\n}',
        'lake',
      ),
      'sea',
    );
    expect(out).not.toContain('--color-accent: light-dark');
  });
});

describe('runtime Theme output', () => {
  it('ends with the lowered-scheme rules, as the theme build writes them', () => {
    const theme = defineTheme({
      name: 'lowered-runtime',
      tokens: {'--color-accent': 'light-dark(#003366, #99ccff)'},
    });
    const {component} = generateThemeCSS(theme);
    const rules = generateLoweredSchemeCSS(
      component.split(`\n\n@container ${SCHEME_PROBE_CONDITION} {`)[0],
      theme.name,
    );
    expect(component.endsWith(`\n\n${rules}`)).toBe(true);
    expect(rules).toContain(
      ':where(html[data-astryx-theme="lowered-runtime"]) > body > * { --color-accent: light-dark(#003366, #99ccff); }',
    );
  });
});

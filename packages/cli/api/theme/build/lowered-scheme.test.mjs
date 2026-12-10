// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for the lowered-scheme theme block.
 * @input lowered-scheme.mjs and scripts/build-css.mjs's Core probe block
 * @output The theme block holds the theme's own scheme-dependent tokens,
 *   under the probe condition Core's block declares
 * @position Theme build unit tests; the browser proof is
 *   build.lowered-scheme.browser.test.mjs
 */

import {describe, expect, it} from 'vitest';
import {coreLoweredSchemeRules} from '../../../../../scripts/build-css.mjs';
import {
  SCHEME_PROBE_CONDITION,
  coreStylesheetDefaults,
  loweredSchemeThemeCss,
} from './lowered-scheme.mjs';

const CORE = {
  '--color-accent': 'light-dark(#111111, #eeeeee)',
  '--color-text-accent': 'var(--color-accent)',
  '--color-track': 'light-dark(#cccccc, #555555)',
  '--spacing-1': '4px',
  '--color-same': 'light-dark(#000000, #000000)',
};

/** @param {string} body */
const themeCss = body =>
  `@layer astryx-theme {\n@scope ([data-astryx-theme="sea"]) to ([data-astryx-theme]) {\n${body}\n}\n}`;

describe('loweredSchemeThemeCss', () => {
  it('re-declares only the theme’s own scheme-dependent tokens', () => {
    const css = themeCss(
      ':scope {\n  --color-accent: light-dark(#003366, #99ccff);\n  --spacing-1: 6px;\n}',
    );
    const out = loweredSchemeThemeCss({
      css,
      themeName: 'sea',
      coreDefaults: CORE,
    });
    expect(out).toBe(
      `@layer astryx-theme {\n  @container ${SCHEME_PROBE_CONDITION} {\n` +
        '    :where(html[data-astryx-theme="sea"]) > body > * {\n' +
        '      --color-accent: light-dark(#003366, #99ccff);\n' +
        '    }\n' +
        '  }\n}',
    );
  });

  it('keeps a token equal to Core and a token that reads a scheme-dependent one', () => {
    const css = themeCss(
      ':scope {\n  --color-text-accent: var(--color-accent);\n  --x-local: var(--color-track);\n}',
    );
    const out = loweredSchemeThemeCss({
      css,
      themeName: 'sea',
      coreDefaults: CORE,
    });
    expect(out).toContain(
      '      --color-text-accent: var(--color-accent);\n      --x-local: var(--color-track);\n',
    );
    expect(out).not.toContain(':where(html) > body > *');
  });

  it('wraps an adaptation block in its own condition', () => {
    const css = themeCss(
      ':scope {\n  --spacing-1: 6px;\n}\n@media (pointer: coarse) {\n:scope {\n  --color-track: light-dark(#dddddd, #444444);\n}\n}',
    );
    const out = loweredSchemeThemeCss({
      css,
      themeName: 'sea',
      coreDefaults: CORE,
    });
    expect(out).toContain(
      '    @media (pointer: coarse) {\n    :where(html[data-astryx-theme="sea"]) > body > * {\n      --color-track: light-dark(#dddddd, #444444);\n    }\n    }\n',
    );
  });

  it('emits nothing when no token depends on the scheme', () => {
    const css = themeCss(':scope {\n  --spacing-1: 6px;\n}');
    expect(
      loweredSchemeThemeCss({
        css,
        themeName: 'sea',
        coreDefaults: {'--spacing-1': '4px'},
      }),
    ).toBe('');
  });

  it('reads only the named theme’s scope', () => {
    const css = themeCss(
      ':scope {\n  --color-accent: light-dark(#003366, #99ccff);\n}',
    ).replace('"sea"', '"lake"');
    const out = loweredSchemeThemeCss({
      css,
      themeName: 'sea',
      coreDefaults: CORE,
    });
    expect(out).not.toContain('data-astryx-theme="sea"]) > body');
  });
});

describe('coreStylesheetDefaults', () => {
  it('leaves out the syntax tokens, which Core’s stylesheet does not declare', () => {
    expect(
      coreStylesheetDefaults({
        tokenDefaults: {
          '--color-accent': '#000',
          '--color-syntax-keyword': 'light-dark(#111, #eee)',
        },
        syntaxTokenDefaults: {
          '--color-syntax-keyword': 'light-dark(#111, #eee)',
        },
      }),
    ).toEqual({'--color-accent': '#000'});
  });
});

describe('Core probe block', () => {
  const coreCss =
    ':root, .x1 {--color-background-inverted: light-dark(#0A1317, #FFFFFF);--color-background-error-inverted: light-dark(#AA071E, #E3193B);--color-track: light-dark(#CCD3DB, #5A5E66);--color-data-neutral: light-dark(#8494A3, #8C939B);--color-data-gray-5: light-dark(#25363F, #333338);--color-data-gray-4: light-dark(#5D6C7B, #666A72);--color-data-gray-3: light-dark(#AFB9C4, #B2B8BE);--color-data-gray-2: light-dark(#CCD3DB, #D0D3D6);--color-data-gray-1: light-dark(#F1F4F7, #F2F4F6);--focus-outline-color: var(--color-accent);}';

  it('uses the probe condition the theme block uses', () => {
    expect(coreLoweredSchemeRules(coreCss)).toContain(
      `@container ${SCHEME_PROBE_CONDITION} {`,
    );
  });

  it('re-declares the Core defaults themes leave alone, with Core’s values', () => {
    const rules = coreLoweredSchemeRules(coreCss);
    expect(rules).toContain(
      '  :where(html) > body > * {\n    --color-background-inverted: light-dark(#0A1317, #FFFFFF);\n',
    );
    expect(rules).toContain(
      '    --focus-outline-color: var(--color-accent);\n  }\n',
    );
  });

  it('fails the build when Core has no default for one of them', () => {
    expect(() =>
      coreLoweredSchemeRules(':root, .x1 {--color-track: #ccc;}'),
    ).toThrow(/declares no default for --color-background-inverted/);
  });
});

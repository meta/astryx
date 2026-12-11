// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for Core's lowered-scheme rules.
 * @input source-stylesheet.js's lowered-scheme functions and Core's list
 * @output Core declares a listed default again only under a theme on html,
 *   where no switch is defined and the default is inherited unchanged, with
 *   Core's value; a dark-only scheme in html's style attribute, or either
 *   scheme with a dark reader, gets the dark switches; a page with no theme
 *   gets no switches; a Core with no list gets no rules
 * @position The prebuilt and source builds of Core both print these rules
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const {
  coreLoweredSchemeRules,
  coreTrailer,
  loweredSchemeCoreTokens,
} = require('./source-stylesheet.js');

const ROOT = path.resolve(import.meta.dirname, '../../..');
const CORE_SRC = path.join(ROOT, 'packages/core/src');
const CSS =
  ':root, .x1 {--color-track: light-dark(#CCD3DB, #5A5E66);--focus-outline-color: var(--color-accent);--spacing-1: 4px;}';
const TOKENS = [
  {
    name: '--color-track',
    inherited: '#ccd3db #5a5e66',
    value: 'light-dark(#ccd3db, #5a5e66)',
  },
  {
    name: '--focus-outline-color',
    inherited: '#0064e0 #0171e3',
    value: 'var(--color-accent)',
  },
];

describe('coreLoweredSchemeRules', () => {
  const rules = coreLoweredSchemeRules(CSS, TOKENS);

  it('declares a listed default again under a theme on html and on a theme root below it, where no switch is defined and the default is inherited unchanged', () => {
    const inner = rules.slice(
      rules.indexOf(
        '@container not (style(--lightningcss-light) or style(--lightningcss-dark)) {',
      ),
    );
    expect(inner).toContain(
      '    @container (style(--color-track: #ccd3db #5a5e66) or style(--color-track: #ccd3db#5a5e66)) {\n      :where(html[data-astryx-theme]) > body > * { --color-track: light-dark(#ccd3db, #5a5e66); }\n    }\n',
    );
    // A theme root below html sits under body's switches, so only the
    // probe and the inherited-value gate apply to it.
    const noSwitchEnd = rules.indexOf(
      '\n  }\n  @container (style(--color-track',
    );
    expect(noSwitchEnd).toBeGreaterThan(0);
    expect(rules.slice(noSwitchEnd)).toContain(
      '  @container (style(--color-track: #ccd3db #5a5e66) or style(--color-track: #ccd3db#5a5e66)) {\n    :where([data-astryx-theme]:not(html)) { --color-track: light-dark(#ccd3db, #5a5e66); }\n  }\n',
    );
    expect(inner).toContain('{ --focus-outline-color: var(--color-accent); }');
    expect(rules).not.toContain('--spacing-1');
  });

  it('sets the light switches on theme roots, and on the body’s children only under a theme on html', () => {
    expect(rules).toContain(
      ':where([data-astryx-theme], html[data-astryx-theme] > body > *) { --lightningcss-light: initial; --lightningcss-dark: ; }',
    );
    expect(rules).not.toContain('html > body');
  });

  it('gives the dark switches under a dark-only scheme in html’s style, and under either scheme with a dark reader', () => {
    const [forced, either] = rules
      .split('\n')
      .filter(line => line.includes('--lightningcss-dark: initial'));
    for (const form of [
      'html[style*="color-scheme: dark" i]:not([style*="color-scheme: dark light" i])',
      'html[style*="color-scheme:dark" i]',
      'html[style*="color-scheme: only dark" i]',
      'html[data-astryx-theme][style*="color-scheme:only dark" i]',
    ]) {
      expect(forced).toContain(form);
    }
    expect(forced).toContain(') [data-astryx-theme], :where(');
    expect(forced).toContain(') > body > * {');
    for (const form of ['light dark', 'dark light']) {
      expect(either).toContain(`html[style*="color-scheme: ${form}" i]`);
    }
    expect(rules.indexOf('@media (prefers-color-scheme: dark) {')).toBeLessThan(
      rules.indexOf(either),
    );
  });

  it('declares no color-scheme', () => {
    const declarations = rules
      .replace(/\[style\*="[^"]*" i\]/g, '')
      .replace(/\(prefers-color-scheme: \w+\)/g, '');
    expect(declarations).not.toMatch(/color-scheme\s*:/);
  });

  it('fails the build when the list does not match Core’s defaults', () => {
    expect(() =>
      coreLoweredSchemeRules(CSS, [
        {
          name: '--color-track',
          inherited: '#000 #fff',
          value: 'light-dark(#000, #fff)',
        },
      ]),
    ).toThrow(/does not match its stylesheet for --color-track/);
  });
});

describe('coreTrailer', () => {
  it('reads Core’s generated list', () => {
    const tokens = loweredSchemeCoreTokens(CORE_SRC);
    expect(tokens.length).toBeGreaterThan(0);
    const css = `:root, .x1 {${tokens.map(({name, value}) => `${name}: ${value};`).join('')}}`;
    expect(coreTrailer(css, CORE_SRC)).toBe(
      coreLoweredSchemeRules(css, tokens),
    );
  });

  it('prints nothing for a Core with no list', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-core-src-'));
    try {
      expect(coreTrailer(CSS, dir)).toBe('');
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });
});

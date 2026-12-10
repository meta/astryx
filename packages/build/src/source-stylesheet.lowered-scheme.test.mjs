// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for Core's lowered-scheme rules.
 * @input source-stylesheet.js's coreLoweredSchemeRules and coreTrailer, and
 *   Core's lowered-scheme list
 * @output The rules declare the listed defaults again only where no switch
 *   is defined, with Core's own values, and a Core with no list gets none
 * @position The prebuilt and source builds of Core both print these rules
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const {coreLoweredSchemeRules, coreTrailer} = require('./source-stylesheet.js');

const ROOT = path.resolve(import.meta.dirname, '../../..');
const CORE_SRC = path.join(ROOT, 'packages/core/src');
const CSS =
  ':root, .x1 {--color-track: light-dark(#CCD3DB, #5A5E66);--focus-outline-color: var(--color-accent);--spacing-1: 4px;}';

describe('coreLoweredSchemeRules', () => {
  const rules = coreLoweredSchemeRules(CSS, [
    '--color-track',
    '--focus-outline-color',
  ]);

  it('declares the listed defaults again, with Core’s values, only where no switch is defined', () => {
    const inner = rules.slice(
      rules.indexOf(
        '@container not (style(--lightningcss-light) or style(--lightningcss-dark)) {',
      ),
    );
    expect(inner).toContain(
      '    :where(html) > body > * {\n      --color-track: light-dark(#CCD3DB, #5A5E66);\n      --focus-outline-color: var(--color-accent);\n    }\n',
    );
    expect(rules).not.toContain('--spacing-1');
  });

  it('sets the light switches where none is defined', () => {
    expect(rules).toContain(
      ':where([data-astryx-theme], html > body > *) { --lightningcss-light: initial; --lightningcss-dark: ; }',
    );
  });

  it('declares no color-scheme', () => {
    expect(rules).not.toMatch(/color-scheme\s*:/);
  });

  it('fails the build when Core has no default for a listed name', () => {
    expect(() => coreLoweredSchemeRules(CSS, ['--color-data-neutral'])).toThrow(
      /declares no default for --color-data-neutral/,
    );
  });
});

describe('coreTrailer', () => {
  it('reads Core’s list', () => {
    const names = JSON.parse(
      fs.readFileSync(
        path.join(CORE_SRC, 'theme/loweredSchemeCoreTokens.json'),
        'utf8',
      ),
    );
    const css = `:root, .x1 {${names.map(n => `${n}: red;`).join('')}}`;
    expect(coreTrailer(css, CORE_SRC)).toBe(coreLoweredSchemeRules(css, names));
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

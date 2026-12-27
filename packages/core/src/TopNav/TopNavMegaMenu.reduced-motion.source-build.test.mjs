// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TopNavMegaMenu.reduced-motion.source-build.test.mjs
 * @input Uses Babel, the core StyleX build config, and the TopNavMegaMenu
 *   source
 * @output Verifies the shipped panel follows design:reduced-motion: under
 *   reduced motion it never rises (DR1) and cross-fades in 200 ms on every
 *   pointer (DR2)
 * @position Regression test for the compiled CSS of the mega-menu panel;
 *   jsdom evaluates no media queries or transitions
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformAsync} from '@babel/core';
import {describe, expect, it} from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_ROOT = path.resolve(__dirname, '../..');
const SOURCE = path.join(__dirname, 'TopNavMegaMenu.tsx');

async function compile(file) {
  const result = await transformAsync(await fs.readFile(file, 'utf8'), {
    babelrc: false,
    configFile: path.join(CORE_ROOT, 'babel.config.json'),
    filename: file,
  });
  return result?.metadata?.stylex ?? [];
}

/**
 * The panel's compiled rules, each StyleX constant replaced by its value: a
 * rule names a constant as `var(--<key>)`, and its value lives in the module
 * that defines it.
 */
async function compiledRules() {
  const constants = new Map(
    (await compile(path.join(CORE_ROOT, 'src/motion/reducedMotion.stylex.ts')))
      .filter(([, rule]) => rule.constKey != null)
      .map(([, rule]) => [`var(--${rule.constKey})`, rule.constVal]),
  );
  return (await compile(SOURCE)).map(([, rule]) => {
    let css = rule.ltr;
    for (const [reference, value] of constants) {
      css = css.split(reference).join(value);
    }
    return css;
  });
}

const REDUCED = /@media \(prefers-reduced-motion: ?reduce\)\{/;

/** The declarations the rules matching `media` set, as one string each. */
function declarationsUnder(rules, media) {
  return rules
    .filter(rule => media.test(rule))
    .map(rule => rule.replace(/\s/g, ''));
}

describe('the mega-menu panel under reduced motion', () => {
  it('never rises: no transform transition, and no offset (DR1)', async () => {
    const reduced = declarationsUnder(await compiledRules(), REDUCED);
    expect(reduced).toContainEqual(
      expect.stringContaining('transition-property:opacity,overlay,display'),
    );
    expect(reduced).toContainEqual(expect.stringContaining('transform:none'));
  });

  it('cross-fades in 200 ms on easeInOut under every pointer (DR2, DR3)', async () => {
    const reduced = declarationsUnder(await compiledRules(), REDUCED);
    expect(reduced).toContainEqual(
      expect.stringMatching(/transition-duration:(\.2s|200ms)/),
    );
    expect(reduced).toContainEqual(
      expect.stringMatching(
        /transition-timing-function:cubic-bezier\(0?\.42,0,0?\.58,1\)/,
      ),
    );
    // No rule splits reduced motion by pointer.
    for (const rule of await compiledRules()) {
      expect(rule).not.toMatch(/prefers-reduced-motion[^{]*pointer/);
    }
  });
});

describe("the mega-menu panel under a theme with reducedMotion: 'always'", () => {
  // Theme writes `--_astryx-reduced-motion: 1` where it marks its root, so
  // an offset that multiplies by `1 - var(--_astryx-reduced-motion, 0)` is
  // zero there.
  const READS_THEME_FACTOR =
    /translateY\(calc\(-4px\*\(1-var\(--_astryx-reduced-motion,0\)\)\)\)/;

  it('never rises: the closed and starting offsets read the theme factor (DR1)', async () => {
    const rules = (await compiledRules()).map(rule => rule.replace(/\s/g, ''));
    const offsets = rules.filter(rule => /transform:translateY\(/.test(rule));
    expect(offsets.length).toBeGreaterThan(0);
    for (const rule of offsets.filter(rule => !/translateY\(0\)/.test(rule))) {
      expect(rule).toMatch(READS_THEME_FACTOR);
    }
    expect(
      rules.some(
        rule =>
          rule.includes('@starting-style') && READS_THEME_FACTOR.test(rule),
      ),
    ).toBe(true);
  });
});

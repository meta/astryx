// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pressScale.reduced-motion.source-build.test.mjs
 * @input Uses Babel, the core StyleX build config, and the Button, Selector,
 *   MultiSelector and ComplexSelector sources
 * @output Verifies that every compiled press scale reads the theme's
 *   reduced-motion factor, so a press does not scale under a theme with
 *   reducedMotion: 'always' (design:reduced-motion DR1, spec:AST-108 FR6)
 * @position Regression test for the compiled CSS of the press scales; jsdom
 *   resolves no custom properties in a transform
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformAsync} from '@babel/core';
import {describe, expect, it} from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_ROOT = path.resolve(__dirname, '../..');
const SOURCES = [
  'Button/Button.tsx',
  'Selector/Selector.tsx',
  'MultiSelector/MultiSelector.tsx',
  'ComplexSelector/ComplexSelector.tsx',
];

async function compile(source) {
  const file = path.join(CORE_ROOT, 'src', source);
  const result = await transformAsync(await fs.readFile(file, 'utf8'), {
    babelrc: false,
    configFile: path.join(CORE_ROOT, 'babel.config.json'),
    filename: file,
  });
  return result?.metadata?.stylex ?? [];
}

/**
 * The compiled rules of `source`, each StyleX constant replaced by its value:
 * a rule names a constant as `var(--<key>)`, and its value lives in the
 * module that defines it.
 */
async function compiledRules(source) {
  const constants = new Map(
    (await compile('motion/reducedMotion.stylex.ts'))
      .filter(([, rule]) => rule.constKey != null)
      .map(([, rule]) => [`var(--${rule.constKey})`, rule.constVal]),
  );
  return (await compile(source)).map(([, rule]) => {
    let css = rule.ltr;
    for (const [reference, value] of constants) {
      css = css.split(reference).join(value);
    }
    return css.replace(/\s/g, '');
  });
}

describe("a press scale under a theme with reducedMotion: 'always'", () => {
  for (const source of SOURCES) {
    it(`${source}: every press scale reads the theme's reduced-motion factor`, async () => {
      const scales = (await compiledRules(source)).filter(rule =>
        // Every press scale, the old literal included: the minified literal
        // reads `.98`, so filter on the variable alone.
        rule.includes('var(--_astryx-press-scale,'),
      );
      expect(scales.length).toBeGreaterThan(0);
      for (const rule of scales) {
        expect(rule).toContain(
          'scale(calc(1-(1-var(--_astryx-press-scale,0.98))*(1-var(--_astryx-reduced-motion,0))))',
        );
      }
    });
  }
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pressScale.setting.source-build.test.mjs
 * @input Uses Babel, the core StyleX build config, and the Button, Selector,
 *   MultiSelector and ComplexSelector sources
 * @output Verifies that with the person's Reduce Motion setting on, a press
 *   scales none of these controls: each press-scale rule has a reduced-motion
 *   rule for the same press that answers scale(1)
 * @position Regression test for the compiled CSS of the press scales; jsdom
 *   evaluates no media queries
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
const REDUCED = /prefers-reduced-motion: ?reduce/;
const PRESS = /:active|data-astryx-press="on"/;

async function compiledRules(source) {
  const file = path.join(CORE_ROOT, 'src', source);
  const result = await transformAsync(await fs.readFile(file, 'utf8'), {
    babelrc: false,
    configFile: path.join(CORE_ROOT, 'babel.config.json'),
    filename: file,
  });
  return (result?.metadata?.stylex ?? []).map(([, rule]) =>
    rule.ltr.replace(/\s/g, ''),
  );
}

describe("a press scale under the person's Reduce Motion setting", () => {
  for (const source of SOURCES) {
    it(`${source}: every pressed state answers scale(1) under the setting`, async () => {
      const rules = await compiledRules(source);
      // A press scale is a pressed state's transform that is not scale(1).
      const scales = rules.filter(
        rule =>
          PRESS.test(rule) &&
          /transform:/.test(rule) &&
          !/transform:scale\(1\)/.test(rule) &&
          !/transform:none/.test(rule),
      );
      expect(scales.length).toBeGreaterThan(0);
      const still = rules.filter(
        rule =>
          PRESS.test(rule) &&
          REDUCED.test(rule) &&
          /transform:scale\(1\)/.test(rule),
      );
      // Each pressed state (the mouse press and the touch press) has its
      // reduced-motion answer.
      for (const kind of [':active', 'data-astryx-press="on"']) {
        if (scales.some(rule => rule.includes(kind))) {
          expect(
            still.some(rule => rule.includes(kind)),
            `${source} ${kind}`,
          ).toBe(true);
        }
      }
    });
  }
});

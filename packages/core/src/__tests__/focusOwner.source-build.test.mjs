// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file focusOwner.source-build.test.mjs
 * @input Uses Babel, the core StyleX build config, the StyleX rule processor,
 *   and privateAttributes/focusOwner.stylex.ts
 * @output Verifies the shared focus-owner ring compiles to a ring on the
 *   wrapper itself, keyed to its marked control's `:focus-visible` (or, for
 *   focusVisibleOrWithinOwner only, to the wrapper's own), and never to a
 *   rule that reaches every descendant (`:has(...) *`)
 * @position Regression test for the focus-owner wrapper ring
 *   (`architecture:interaction-modality` INV3)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformAsync} from '@babel/core';
import stylexBabelPlugin from '@stylexjs/babel-plugin';
import {describe, expect, it} from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(__dirname, '..');
const CORE_ROOT = path.resolve(SRC, '..');

async function compile(relative) {
  const filename = path.join(SRC, relative);
  const result = await transformAsync(await fs.readFile(filename, 'utf8'), {
    babelrc: false,
    configFile: path.join(CORE_ROOT, 'babel.config.json'),
    filename,
  });
  return {
    code: result?.code ?? '',
    css: stylexBabelPlugin.processStylexRules(
      result?.metadata?.stylex ?? [],
      false,
    ),
  };
}

// The class names one compiled style object applies.
function classesOf(code, name) {
  const body = code.match(new RegExp(`${name}: \\{([^}]*)\\}`))?.[1] ?? '';
  return new Set(
    [...body.matchAll(/"([^"]+)"/g)].flatMap(match => match[1].split(' ')),
  );
}

describe('focus-owner wrapper ring', () => {
  it('rings the wrapper for its own marked control only', async () => {
    const {code, css} = await compile('privateAttributes/focusOwner.stylex.ts');
    // A link-root row is its own focus owner (INV3), so
    // focusVisibleOrWithinOwner also rings on the wrapper's own focus.
    const withinOwner = classesOf(code, 'focusWithinOwner');
    const selfFocus = [...classesOf(code, 'focusVisibleOrWithinOwner')].filter(
      className => !withinOwner.has(className),
    );
    expect(selfFocus.length).toBeGreaterThan(0);
    const ringRules = css
      .split('}')
      .filter(rule => rule.includes('var(--focus-outline-'));
    expect(ringRules.length).toBeGreaterThan(0);
    for (const rule of ringRules) {
      // StyleX may add `:not(#\#)` to raise a rule's specificity.
      const isSelfFocus = selfFocus.some(className =>
        new RegExp(
          `\\.${className}:focus-visible(?::not\\(#\\\\#\\))*\\{`,
        ).test(rule),
      );
      if (!isSelfFocus) {
        // On the wrapper, while its marked control shows keyboard focus.
        expect(rule).toMatch(
          /:has\(> \[data-astryx-focus-owner\]:focus-visible/,
        );
      }
      // Or while a marked cell's marked control shows it.
      if (/data-astryx-focus-owner=["']?group/.test(rule)) {
        expect(rule).toMatch(
          /> \[data-astryx-focus-owner=["']?group["']?\] > \[data-astryx-focus-owner\]:focus-visible/,
        );
      }
      // Never every descendant.
      expect(rule).not.toMatch(/:has\([^{]*\)\)?\s+\*/);
    }
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file press.consumer-babel.source-build.test.mjs
 * @input Uses Babel, Next's Babel preset in an app config file, the StyleX
 *   plugin, and the press styles source
 * @output Verifies the press styles compile when an app's own Babel config
 *   runs on Core source, and give the same CSS as the package's own compile
 * @position Regression test for press styles source-build compatibility
 *
 * An app can pass Core source to `@stylexjs/postcss-plugin` with
 * `babelrc: false` but without `configFile: false`. Babel then also loads the
 * app's `babel.config.js`, here `next/babel`. That preset lowers arrow
 * functions to function expressions, which StyleX cannot evaluate.
 */

import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformAsync} from '@babel/core';
import stylexBabelPlugin from '@stylexjs/babel-plugin';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import stylexResolution from '../../../../scripts/stylex-module-resolution.cjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.join(__dirname, 'press.stylex.ts');
// Core declares the presets, so they resolve from here, not from the folder
// the tests run in.
const require = createRequire(import.meta.url);

const stylexPlugin = [
  stylexBabelPlugin,
  {
    dev: false,
    runtimeInjection: false,
    genConditionalClasses: true,
    treeshakeCompensation: true,
    unstable_moduleResolution: stylexResolution.stylexModuleResolution,
  },
];

/** @type {string} */
let appDir;

beforeAll(async () => {
  appDir = await fs.mkdtemp(path.join(os.tmpdir(), 'astryx-consumer-babel-'));
  await fs.writeFile(
    path.join(appDir, 'babel.config.js'),
    `module.exports = {presets: [${JSON.stringify(require.resolve('next/babel'))}]};\n`,
  );
});

afterAll(async () => {
  await fs.rm(appDir, {recursive: true, force: true});
});

/**
 * Compiles the source with the options `@stylexjs/postcss-plugin` gives Babel,
 * run from an app whose root `babel.config.js` uses `next/babel`.
 */
async function consumerCss() {
  const result = await transformAsync(await fs.readFile(SOURCE, 'utf8'), {
    filename: SOURCE,
    caller: {name: '@stylexjs/postcss-plugin', platform: 'web', isDev: false},
    cwd: appDir,
    babelrc: false,
    plugins: [stylexPlugin],
  });
  return stylexBabelPlugin.processStylexRules(
    result?.metadata?.stylex ?? [],
    false,
  );
}

/** Compiles the source the way the package stylesheet does. */
async function packageCss() {
  const result = await transformAsync(await fs.readFile(SOURCE, 'utf8'), {
    babelrc: false,
    configFile: false,
    filename: SOURCE,
    presets: [
      [
        require.resolve('@babel/preset-typescript'),
        {isTSX: true, allExtensions: true},
      ],
      [require.resolve('@babel/preset-react'), {runtime: 'automatic'}],
    ],
    plugins: [stylexPlugin],
  });
  return stylexBabelPlugin.processStylexRules(
    result?.metadata?.stylex ?? [],
    false,
  );
}

describe('press styles under an app Babel config', () => {
  it('compiles to the same CSS as the package compile', async () => {
    const css = await consumerCss();
    // The tint over the divider above a hovered or pressed List row.
    expect(css).toContain(
      'box-shadow:0 calc(-1 * var(--border-width)) 0 0 var(--color-overlay-hover),var(--_travelling-surface,0 0 transparent)',
    );
    expect(css).toContain(
      'box-shadow:0 calc(-1 * var(--border-width)) 0 0 var(--_press-paint),var(--_travelling-surface,0 0 transparent)',
    );
    expect(css).toBe(await packageCss());
  });
});
